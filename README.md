# Hanoi Fine Dust

Forecasts tomorrow's hourly PM2.5 in Hanoi with TimeXer (THUML, NeurIPS 2024) and warns when the daily average is likely to pass 50 µg/m³.

- **Replay real days:** Nov 2024 to Jan 2025, US Embassy station. Every replayed hour is a fresh model run. It uses separate weights (`pm25_demo.pt`) trained only on data before 1 Nov 2024.
- **What if…?** Change the coming rain or wind, or the past week's dust, and the model runs again.
- **Run log:** each run shows its number, input hash, result and time.
- **Tomorrow (experimental):** input is CAMS and the Open-Meteo weather forecast. So far no better than assuming tomorrow equals today.

## Accuracy

Walk-forward test, Feb 2024 to Apr 2025, 358 days, 115 of them dusty. Daily mean absolute error in µg/m³: same as today 13.7, TimeXer 10.2, boosted trees 9.5.

## Run

```bash
./run.sh          # app: http://localhost:3000, API: http://localhost:8001/docs
```

```bash
cd backend && PYTHONPATH=. .venv/bin/python -m pytest app/tests
cd frontend && npm run lint && npm run build
```

## Layout

- `backend/app/engine/forecaster.py`: loads weights, prepares inputs, predicts.
- `backend/app/engine/demo.py`: replay data; returns only what was known at that hour.
- `backend/app/engine/live.py`: fetches live inputs.
- `backend/checkpoints/`, `backend/data/`, `backend/app/tests/parity.json`: produced by the research repo.
- `frontend/src/`: React, Tailwind, Recharts.

## Update the model

In the TimeXer repo, branch `pm25-hanoi`:

```bash
.venv/bin/python pm25_hanoi/fetch.py
.venv/bin/python pm25_hanoi/train.py export ../timexer-app/backend
.venv/bin/python pm25_hanoi/train.py demo ../timexer-app/backend
```

The earlier solar app is at commit `852e0ff`.
