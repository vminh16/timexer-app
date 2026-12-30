"""Real hours of Nov 2024 - Jan 2025, replayed as if they were happening now."""
import numpy as np
import pandas as pd

from ..config import DEMO_PATH, PRED_LEN, SEQ_LEN
from .live import WEATHER

FILL_FROM = 240  # look back a little further than the model does, so a gap at the window's start can be bridged


class Demo:
    def __init__(self, trained_before: str, path: str = DEMO_PATH):
        self.df = pd.read_csv(path, index_col="date", parse_dates=True)
        self.first = pd.Timestamp(trained_before)  # the weights never saw anything from here on
        # same rule as in training: 60% of the past week measured, and a reading in the last six hours
        real = self.df["pm25"].notna().astype(float)
        ok = (real.rolling(SEQ_LEN).mean() >= 0.6) & (real.rolling(6).sum() > 0)
        ok &= (self.df.index >= self.first) & (self.df.index <= self.df.index[-1] - pd.Timedelta(hours=PRED_LEN))
        self.hours = self.df.index[ok]

    def inputs(self, last: pd.Timestamp) -> tuple[np.ndarray, pd.DataFrame, list]:
        """What was known when `last` ended: 168 readings, 195 weather hours, and the last 72 raw readings."""
        i = self.df.index.get_loc(last)
        seen = self.df["pm25"].iloc[max(0, i + 1 - FILL_FROM):i + 1]
        pm = seen.interpolate(limit_area="inside").ffill().bfill().values[-SEQ_LEN:]
        before = self.df[WEATHER].iloc[i + 1 - SEQ_LEN:i + 1]
        after = self.df[[f"{c}_fc" for c in WEATHER]].iloc[i + 1:i + 1 + PRED_LEN].set_axis(WEATHER, axis=1)
        raw = [None if np.isnan(v) else round(float(v), 1) for v in seen.values[-72:]]
        return pm, pd.concat([before, after]), raw
