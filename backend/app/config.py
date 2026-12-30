import os
import sys

BACKEND_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

# models, layers and utils are imported as top-level packages
if BACKEND_DIR not in sys.path:
    sys.path.insert(0, BACKEND_DIR)

CHECKPOINT_PATH = os.environ.get("TIMEXER_CHECKPOINT", os.path.join(BACKEND_DIR, "checkpoints", "pm25.pt"))
DEMO_CHECKPOINT_PATH = os.path.join(BACKEND_DIR, "checkpoints", "pm25_demo.pt")
DEMO_PATH = os.path.join(BACKEND_DIR, "data", "demo.csv")
HISTORY_PATH = os.path.join(BACKEND_DIR, "data", "history.json")

LATITUDE, LONGITUDE = 21.0219, 105.8188  # the US Embassy station the model was trained on
SEQ_LEN, PRED_LEN, SKIP = 168, 27, 3  # last input hour is 20:00; skip 21:00-24:00, keep the next 24 h
LIMIT = 50.0  # daily mean PM2.5 of a dusty day, ug/m3
LIVE_CACHE_SECONDS = 1800
