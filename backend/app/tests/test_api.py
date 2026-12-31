import asyncio

import httpx
import numpy as np
import pandas as pd
import pytest
from fastapi.testclient import TestClient

from app import main
from app.config import PRED_LEN, SEQ_LEN
from app.engine.live import WEATHER, _hourly

client = TestClient(main.app)
AT = "2024-11-25T20:00"


def predict(**body):
    r = client.post("/api/predict", json=body)
    assert r.status_code == 200, r.text
    return r.json()


def fake_live(calls, gap=False):
    async def fetch(now):
        calls.append(now)
        last = now.normalize() + pd.Timedelta(hours=20)
        hours = pd.date_range(last - pd.Timedelta(hours=SEQ_LEN - 1), periods=SEQ_LEN + PRED_LEN, freq="h")
        pm = np.full(SEQ_LEN, 60.0)
        if gap:
            pm[5] = np.nan
        return last, pm, pd.DataFrame(dict(zip(WEATHER, (18.0, 80.0, 0.0, 1015.0, 8.0, 45.0))), index=hours)
    return fetch


@pytest.fixture(autouse=True)
def empty_cache():
    main.live.update(at=0.0, period=None, inputs=None)


def test_status():
    data = client.get("/api/status").json()
    assert data["ready"] and data["checkpoint_loaded"] and data["total_parameters"] > 100_000


def test_every_request_runs_the_model():
    a, b, wet = predict(at=AT), predict(at=AT), predict(at=AT, rain=3)
    assert a["run"] < b["run"] < wet["run"]
    assert a["inputHash"] == b["inputHash"] != wet["inputHash"]
    assert a["pred"] == b["pred"] and a["mean"] == a["unchanged"] == wet["unchanged"]
    assert wet["mean"] < a["mean"]
    assert predict(at=AT, dust=2)["mean"] > a["mean"]


def test_replay_does_not_use_the_future(monkeypatch):
    before = predict(at=AT)
    df = main.demo.df.copy()
    later = df.index > pd.Timestamp(AT)
    df.loc[later, ["pm25", *WEATHER]] = 999.0  # readings and observed weather after `at`
    monkeypatch.setattr(main.demo, "df", df)
    assert predict(at=AT)["pred"] == before["pred"]


def test_demo_hours_come_after_the_training_data():
    demo = client.get("/api/demo").json()
    assert len(demo["hours"]) > 1000 and demo["hours"][0] >= demo["trainedBefore"]
    for body in ({"at": "2024-10-25T20:00"}, {"at": "2024-12-25T20:00"}, {"at": AT + "+07:00"}):
        assert client.post("/api/predict", json=body).status_code == 404
    assert client.post("/api/predict", json={"at": AT, "wind": 9}).status_code == 422


def test_live_is_for_tomorrow_and_fetches_once(monkeypatch):
    calls = []
    monkeypatch.setattr(main, "fetch_inputs", fake_live(calls))
    a, b = predict(), predict(wind=2)
    assert a["source"] == "live" and a["last"][:10] == str(calls[0].date()) and a["last"].endswith("20:00")
    assert len(calls) == 1 and b["run"] > a["run"]

    day = pd.Timestamp("2026-01-05")
    for hour, fetches in ((20.9, 2), (21.1, 3), (21.2, 3)):  # data fetched before 21:00 is not reused after it
        asyncio.run(main.live_inputs(day + pd.Timedelta(hours=hour)))
        assert len(calls) == fetches


def test_live_refuses_bad_data(monkeypatch):
    async def broken(now):
        raise RuntimeError("secret upstream detail")

    for fetch in (broken, fake_live([], gap=True)):
        monkeypatch.setattr(main, "fetch_inputs", fetch)
        r = client.post("/api/predict", json={})
        assert r.status_code == 503 and "secret" not in r.text

    now = pd.Timestamp("2026-01-05 21:30")
    monkeypatch.setattr(main, "fetch_inputs", fake_live([]))
    good = asyncio.run(main.live_inputs(now))
    main.live["at"] = -1e9  # expired, and the source is down: keep the good copy
    monkeypatch.setattr(main, "fetch_inputs", broken)
    assert asyncio.run(main.live_inputs(now)) is good


def test_live_retries_a_refused_call(monkeypatch):
    seen = []

    def answer(request):
        seen.append(request)
        return httpx.Response(429 if len(seen) == 1 else 200, json={"hourly": {"time": ["2026-01-05T00:00"], "pm2_5": [40]}})

    async def go():
        async with httpx.AsyncClient(transport=httpx.MockTransport(answer)) as client:
            return await _hourly(client, "https://example.org", ["pm2_5"])

    async def no_wait(seconds):
        pass

    monkeypatch.setattr("app.engine.live.asyncio.sleep", no_wait)
    assert asyncio.run(go())["pm2_5"].tolist() == [40.0] and len(seen) == 2


def test_history():
    h = client.get("/api/history").json()
    assert len(h["days"]) > 300 and h["badDays"] == sum(d["truth"] > h["limit"] for d in h["days"])
