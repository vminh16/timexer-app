"""Live inputs from Open-Meteo: CAMS PM2.5 and the weather forecast. No key needed."""
import asyncio

import httpx
import numpy as np
import pandas as pd

from ..config import LATITUDE, LONGITUDE, PRED_LEN, SEQ_LEN

WEATHER = ["temperature_2m", "relative_humidity_2m", "precipitation", "surface_pressure",
           "wind_speed_10m", "wind_direction_10m"]


async def _hourly(client: httpx.AsyncClient, url: str, names: list[str]) -> pd.DataFrame:
    params = dict(latitude=LATITUDE, longitude=LONGITUDE, hourly=",".join(names), past_days=9, forecast_days=3,
                  timezone="Asia/Bangkok")
    for wait in (1, 3, None):  # the free API sometimes refuses a call or times out
        try:
            r = await client.get(url, params=params)
            r.raise_for_status()
            break
        except httpx.HTTPError:
            if wait is None:
                raise
            await asyncio.sleep(wait)
    h = r.json()["hourly"]
    return pd.DataFrame(h, index=pd.to_datetime(h.pop("time"))).astype(float)


async def fetch_inputs(now: pd.Timestamp) -> tuple[pd.Timestamp, np.ndarray, pd.DataFrame]:
    """Inputs for tomorrow's forecast: (last input hour, 168 CAMS hours, 195 weather hours)."""
    async with httpx.AsyncClient(timeout=10) as client:
        cams, weather = await asyncio.gather(
            _hourly(client, "https://air-quality-api.open-meteo.com/v1/air-quality", ["pm2_5"]),
            _hourly(client, "https://api.open-meteo.com/v1/forecast", WEATHER),
        )
    last = now.normalize() + pd.Timedelta(hours=20)
    hours = pd.date_range(last - pd.Timedelta(hours=SEQ_LEN - 1), periods=SEQ_LEN + PRED_LEN, freq="h")
    return last, cams["pm2_5"].reindex(hours[:SEQ_LEN]).values, weather.reindex(hours)
