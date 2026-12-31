import asyncio
import hashlib
import itertools
import json
import logging
import os
import time

import numpy as np
import pandas as pd
from fastapi import FastAPI, HTTPException
from fastapi.concurrency import run_in_threadpool
from fastapi.staticfiles import StaticFiles

from .config import DEMO_CHECKPOINT_PATH, HISTORY_PATH, LIMIT, LIVE_CACHE_SECONDS, SKIP
from .engine.demo import Demo
from .engine.forecaster import Forecaster
from .engine.live import fetch_inputs
from .schemas import DemoResponse, HistoryResponse, PredictRequest, PredictResponse, StatusResponse

log = logging.getLogger("uvicorn.error")
app = FastAPI(title="Hanoi PM2.5 forecast", description="Tomorrow's PM2.5 in Hanoi, by TimeXer", version="2.0.0")

forecaster = Forecaster()
demo_forecaster = Forecaster(DEMO_CHECKPOINT_PATH)
demo = Demo(demo_forecaster.ckpt["trained_before"])
with open(HISTORY_PATH) as f:
    history = json.load(f)
runs = itertools.count(1)
live: dict = {"at": 0.0, "period": None, "inputs": None}
live_lock = asyncio.Lock()


@app.get("/api/health")
async def health_check():
    return {"status": "ok", "service": "timexer-backend",
            "commit": os.environ.get("RENDER_GIT_COMMIT", "local")}  # Render sets this at runtime


@app.get("/api/status", response_model=StatusResponse)
async def get_status():
    return StatusResponse(ready=True, model_name="TimeXer", checkpoint_loaded=True, device=str(forecaster.device),
                          total_parameters=forecaster.total_parameters)


async def live_inputs(now: pd.Timestamp):
    """Upstream data is cached; the model still runs on every request."""
    async with live_lock:  # one upstream call at a time, however many visitors
        period = (now.date(), now.hour >= 21)  # before 21:00 the last input hours are themselves forecasts
        if live["period"] != period or time.monotonic() - live["at"] > LIVE_CACHE_SECONDS:
            try:
                last, cams, weather = await fetch_inputs(now)
                if not np.isfinite(cams).all() or not np.isfinite(weather.values).all():
                    raise ValueError("gaps in the live data")
                live.update(period=period, inputs=(last, forecaster.rescale_cams(cams), weather))
            except Exception:
                if live["period"] != period:
                    raise
                log.exception("live data failed, keeping the copy from this period")
            live["at"] = time.monotonic()
        return live["inputs"]


def forecast(req: PredictRequest, model: Forecaster, last: pd.Timestamp, pm: np.ndarray, weather: pd.DataFrame,
             raw: list, preliminary: bool) -> PredictResponse:
    changed = weather.copy()
    ahead = changed.index > last
    changed.loc[ahead, "wind_speed_10m"] *= req.wind
    changed.loc[ahead, "precipitation"] += req.rain
    dusty = pm * req.dust
    day = slice(SKIP, None) if last.hour == 20 else slice(0, 24)
    pred, ms = model.predict(dusty, changed)
    same = req.wind == 1 and req.rain == 0 and req.dust == 1
    plain = pred if same else model.predict(pm, weather)[0]
    mean, cut = float(pred[day].mean()), model.ckpt["cut"]
    coming = changed[ahead]
    return PredictResponse(
        source="replay" if req.at else "live", last=last.strftime("%Y-%m-%dT%H:%M"), preliminary=preliminary,
        past=[None if v is None else round(v * req.dust, 1) for v in raw], pred=[round(float(v), 1) for v in pred],
        weather=[dict(temperature=t, rain=r, wind=w) for t, r, w in
                 coming[["temperature_2m", "precipitation", "wind_speed_10m"]].round(1).values.tolist()],
        mean=round(mean, 1), unchanged=round(float(plain[day].mean()), 1), warn=mean >= cut, cut=round(cut, 1),
        run=next(runs), inputHash=hashlib.sha256(dusty.tobytes() + changed.values.tobytes()).hexdigest()[:8],
        ms=round(ms, 1), device=str(model.device), parameters=model.total_parameters)


@app.post("/api/predict", response_model=PredictResponse)
async def predict(req: PredictRequest):
    if req.at:
        last = pd.Timestamp(req.at)
        if last.tzinfo is not None or last not in demo.hours:
            raise HTTPException(status_code=404, detail="Not enough readings to forecast at that hour")
        pm, weather, raw = demo.inputs(last)
        return await run_in_threadpool(forecast, req, demo_forecaster, last, pm, weather, raw, False)
    now = pd.Timestamp.now(tz="Asia/Bangkok").tz_localize(None)
    try:
        last, pm, weather = await live_inputs(now)
    except Exception:
        log.exception("live data failed")
        raise HTTPException(status_code=503, detail="Live data is unavailable right now")
    return await run_in_threadpool(forecast, req, forecaster, last, pm, weather, pm[-72:].tolist(), now.hour < 21)


@app.get("/api/demo", response_model=DemoResponse)
async def get_demo():
    return DemoResponse(trainedBefore=str(demo.first.date()), hours=[t.strftime("%Y-%m-%dT%H:%M") for t in demo.hours])


@app.get("/api/history", response_model=HistoryResponse)
async def get_history():
    return {**history, "limit": LIMIT}


# Mount the built frontend if present (unified production serving)
FRONTEND_DIST = os.environ.get(
    "FRONTEND_DIST",
    os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))), "frontend", "dist"),
)
if os.path.isdir(FRONTEND_DIST):
    app.mount("/", StaticFiles(directory=FRONTEND_DIST, html=True), name="frontend")
