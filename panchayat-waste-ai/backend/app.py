"""
GramaClean detection backend (FastAPI + your trained YOLO model).

Run it from this folder:      python app.py
Then check it in a browser:   http://localhost:8000/health   (should list your classes)
Try it by hand:               http://localhost:8000/docs      (upload a photo to /detect)

The web app (Live Scanner -> "Trained model (server)") sends camera frames to POST /detect and draws
the boxes this service returns. Frames are only sent to THIS computer (localhost); they are not stored.

Honest limits: the model only knows the classes it was trained on, and a camera cannot see inside
opaque paper or bags. Red "suspicious" flags come from the keyword list below, never from guessing.
"""
import io
import os

import uvicorn
from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from PIL import Image, UnidentifiedImageError
from ultralytics import YOLO

HERE = os.path.dirname(os.path.abspath(__file__))
MODEL_PATH = os.environ.get("GRAMACLEAN_MODEL", os.path.join(HERE, "best.pt"))
DEFAULT_CONF = 0.35  # detections below this score are never returned

# A detected class is drawn RED ("Suspicious - Needs Verification") when its name contains one of these
# words. EDIT THIS LIST to match the class names in YOUR dataset (see /health for the names).
SUSPICIOUS_KEYWORDS = ("sanitary", "pad", "diaper", "wrap", "wet", "food", "organic", "tissue", "hazard")


def is_suspicious(label: str) -> bool:
    name = label.lower()
    return any(word in name for word in SUSPICIOUS_KEYWORDS)


def build_detections(xyxy_list, cls_list, conf_list, names):
    """Turn raw model output into the JSON the web app expects. bbox is [x, y, width, height] in image pixels."""
    out = []
    for (x1, y1, x2, y2), cls, score in zip(xyxy_list, cls_list, conf_list):
        label = str(names[int(cls)])
        suspicious = is_suspicious(label)
        out.append({
            "label": label,
            "confidence": round(float(score), 3),
            "bbox": [round(float(x1), 1), round(float(y1), 1), round(float(x2 - x1), 1), round(float(y2 - y1), 1)],
            "suspicious": suspicious,
            "reason": (
                f'The trained model detected "{label}". Check it by hand before recording anything.'
                if suspicious else ""
            ),
        })
    return out


app = FastAPI(title="GramaClean detection service")
app.add_middleware(
    CORSMiddleware,
    allow_origin_regex=r"http://(localhost|127\.0\.0\.1)(:\d+)?",  # the Vite dev server and preview server
    allow_methods=["*"],
    allow_headers=["*"],
        allow_origins=["https://panchayat-waste-ai.vercel.app/"],
)

try:
    model = YOLO(MODEL_PATH)
    load_error = None
    print(f"Loaded {MODEL_PATH} with classes: {list(model.names.values())}")
except Exception as err:  # keep the server alive so /health can explain what is wrong
    model = None
    load_error = f"Could not load {MODEL_PATH}: {err}"
    print(load_error)


@app.get("/health")
def health():
    if model is None:
        raise HTTPException(status_code=503, detail=load_error)
    return {"status": "ok", "model": os.path.basename(MODEL_PATH), "classes": list(model.names.values())}


@app.post("/detect")
def detect(file: UploadFile = File(...), conf: float = DEFAULT_CONF):
    if model is None:
        raise HTTPException(status_code=503, detail=load_error)
    conf = min(max(conf, 0.05), 0.95)
    try:
        image = Image.open(io.BytesIO(file.file.read())).convert("RGB")
    except (UnidentifiedImageError, OSError):
        raise HTTPException(status_code=400, detail="The uploaded file is not a valid image.")

    result = model.predict(image, conf=conf, verbose=False)[0]
    boxes = result.boxes
    detections = build_detections(
        boxes.xyxy.tolist(), boxes.cls.tolist(), boxes.conf.tolist(), model.names,
    )
    return {"width": image.width, "height": image.height, "detections": detections}


if __name__ == "__main__":
    uvicorn.run(app, host="127.0.0.1", port=8000)
