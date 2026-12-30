from datetime import datetime
from typing import List, Literal, Optional

from pydantic import BaseModel, Field


class StatusResponse(BaseModel):
    ready: bool
    model_name: str
    checkpoint_loaded: bool
    device: str
    total_parameters: int


class PredictRequest(BaseModel):
    at: Optional[datetime] = None  # replay: the last hour already measured, Hanoi time. None: live
    wind: float = Field(1, ge=0, le=3)  # times the forecast wind
    rain: float = Field(0, ge=0, le=10)  # mm added to every coming hour
    dust: float = Field(1, ge=0.2, le=3)  # times the past week's PM2.5


class WeatherHour(BaseModel):
    temperature: float
    rain: float
    wind: float


class PredictResponse(BaseModel):
    source: Literal["live", "replay"]
    last: str  # last input hour
    preliminary: bool  # live, asked before 21:00: the last input hours are themselves forecasts
    past: List[Optional[float]]  # 72 hours up to `last`
    pred: List[float]  # 27 hours after `last`
    weather: List[WeatherHour]  # the same 27 hours
    mean: float  # tomorrow when `last` is 20:00, else the next 24 hours
    unchanged: float  # the same mean without the what-if changes
    warn: bool
    cut: float
    run: int
    inputHash: str
    ms: float
    device: str
    parameters: int


class DemoResponse(BaseModel):
    trainedBefore: str
    hours: List[str]


class DaySummary(BaseModel):
    date: str
    mean: float
    truth: float
    warn: bool


class Accuracy(BaseModel):
    name: str
    mae: float
    missed: int
    falseAlarm: int


class HistoryResponse(BaseModel):
    limit: float
    cut: float
    badDays: int
    days: List[DaySummary]
    table: List[Accuracy]
