# GramaClean backend (your trained model)

This small service loads `best.pt` (the model you trained in Colab) and returns detections for the camera frames
that the web app sends it.

## Folder
```
backend/
  app.py            the service
  best.pt           YOUR trained model (copy it here; it is not in the zip)
  requirements.txt
```

## Run it (Windows PowerShell, inside VS Code)
```powershell
cd backend
python -m venv .venv
.venv\Scripts\Activate.ps1
pip install -r requirements.txt
python app.py
```
The first install downloads PyTorch and takes several minutes. Use **Python 3.10, 3.11 or 3.12** if the install fails.
VS Code: press `Ctrl+Shift+P`, choose **Python: Select Interpreter**, and pick the one inside `.venv`
(this removes the yellow/red "import could not be resolved" marks in `app.py`).

## Check that it works
1. Open http://localhost:8000/health. You should see `"status": "ok"` and the list of your classes.
2. Open http://localhost:8000/docs, open `POST /detect`, press **Try it out**, upload a photo and press **Execute**.
3. Start the web app (`npm run dev` in the main folder), open **Live Scanner**, choose **Trained model (server)**.
   Keep the backend window open while you scan.

## Settings you may want to change in `app.py`
- `SUSPICIOUS_KEYWORDS`: a class whose name contains one of these words is drawn red. Match it to your class names.
- `DEFAULT_CONF`: raise it for fewer false boxes, lower it for fewer misses.

## Troubleshooting
| Problem | Fix |
|---|---|
| `ModuleNotFoundError` | The virtual environment is not active or `pip install -r requirements.txt` did not finish |
| `/health` says it could not load `best.pt` | `best.pt` must be in this folder, next to `app.py`, and come from the Ultralytics YOLO training in the notebook |
| Port 8000 already in use | Close the other window running the backend |
| Web app says it cannot reach the backend | Start `python app.py` first, then press **Retry** in the scanner |
