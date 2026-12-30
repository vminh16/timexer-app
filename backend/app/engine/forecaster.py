"""TimeXer for tomorrow's PM2.5 in Hanoi. The input recipe mirrors pm25_hanoi/train.py in the research repo."""
import time
from types import SimpleNamespace

import numpy as np
import pandas as pd
import torch

from ..config import CHECKPOINT_PATH, PRED_LEN, SEQ_LEN
from models.TimeXer import Model
from utils.timefeatures import time_features

if not torch.cuda.is_available():
    torch.set_num_threads(1)  # the nets are small: more threads cost 9x the CPU time, seconds on Render's 0.1 CPU


def weather_matrix(w: pd.DataFrame) -> np.ndarray:
    rad = np.deg2rad(w["wind_direction_10m"])
    speed = w["wind_speed_10m"]
    return np.stack([w["temperature_2m"], w["relative_humidity_2m"], np.log1p(w["precipitation"]),
                     w["surface_pressure"], speed * np.sin(rad), speed * np.cos(rad)], 1)


class Forecaster:
    def __init__(self, path: str = CHECKPOINT_PATH):
        self.device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
        self.ckpt = torch.load(path, map_location=self.device, weights_only=True)
        cfg = SimpleNamespace(task_name="long_term_forecast", features="MS", seq_len=SEQ_LEN, pred_len=PRED_LEN,
                              enc_in=1, factor=1, activation="gelu", embed="timeF", freq="h", **self.ckpt["model"])
        self.nets = []
        for state in self.ckpt["nets"]:
            net = Model(cfg).to(self.device)
            net.load_state_dict(state)
            self.nets.append(net.eval())
        self.total_parameters = sum(p.numel() for net in self.nets for p in net.parameters())

    def rescale_cams(self, cams: np.ndarray) -> np.ndarray:
        """CAMS grid values on the scale of the embassy sensor."""
        return np.exp(self.ckpt["cams_a"] * np.log(np.maximum(cams, 1)) + self.ckpt["cams_b"])

    def predict(self, pm: np.ndarray, weather: pd.DataFrame) -> tuple[np.ndarray, float]:
        """pm: the last 168 hours. weather: those hours plus the next 27, hourly index in Hanoi time.

        Returns the next 27 hours, in ug/m3, and the time taken in ms.
        """
        if len(pm) != SEQ_LEN or len(weather) != SEQ_LEN + PRED_LEN:
            raise ValueError(f"expected {SEQ_LEN} readings and {SEQ_LEN + PRED_LEN} weather hours")
        if not np.isfinite(pm).all() or not np.isfinite(weather.values).all():
            raise ValueError("inputs contain gaps")
        start = time.perf_counter()
        c = self.ckpt
        ahead = weather_matrix(weather)[PRED_LEN:]  # row tau carries the weather of tau + 27
        x = np.concatenate([(ahead - np.array(c["w_mu"])) / np.array(c["w_sd"]),
                            ((np.log(np.maximum(pm, 0.1)) - c["mu"]) / c["sd"])[:, None]], 1)
        mark = time_features(weather.index[:SEQ_LEN], freq="h").T
        x, mark = (torch.tensor(a, dtype=torch.float32, device=self.device)[None] for a in (x, mark))
        with torch.no_grad():
            runs = [np.exp(net(x, mark, None, None)[0, :, 0].cpu().numpy() * c["sd"] + c["mu"]) for net in self.nets]
        return np.mean(runs, 0), (time.perf_counter() - start) * 1000
