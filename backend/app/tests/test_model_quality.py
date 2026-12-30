"""Quality gate, run in CI before a deploy.

The stored history holds out-of-sample forecasts, so it measures the method. The parity test then checks that the
deployed weights and input code give the numbers the training code gave for the same inputs.
"""
import json
from pathlib import Path

import numpy as np
import pandas as pd

from app.main import forecaster, history

MAX_LATENCY_MS = 2000  # CPU budget on Render free


def test_history_beats_same_as_today():
    mae = {r["name"]: r["mae"] for r in history["table"]}
    model = np.mean([abs(d["mean"] - d["truth"]) for d in history["days"]])
    print(f"\nTimeXer MAE {model:.2f}, same as today {mae['same as today']:.2f} ug/m3")
    assert model < 12 and model < mae["same as today"]


def test_app_matches_training_code():
    ref = json.loads((Path(__file__).parent / "parity.json").read_text())
    for case in ref:
        w = case["weather"]
        weather = pd.DataFrame(w["values"], columns=w["columns"], index=pd.date_range(w["start"], periods=195, freq="h"))
        pred, ms = forecaster.predict(np.array(case["pm"]), weather)
        assert np.abs(pred[3:] - np.array(case["pred"])).max() < 0.05
        assert ms < MAX_LATENCY_MS


def test_more_dust_in_gives_more_dust_out():
    ref = json.loads((Path(__file__).parent / "parity.json").read_text())[0]
    w = ref["weather"]
    weather = pd.DataFrame(w["values"], columns=w["columns"], index=pd.date_range(w["start"], periods=195, freq="h"))
    low, _ = forecaster.predict(np.full(168, 15.0), weather)
    high, _ = forecaster.predict(np.full(168, 120.0), weather)
    assert high.mean() > low.mean() + 10
