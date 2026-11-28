# GramaClean – AI-Based Waste Segregation and Live Contamination Detection System for Panchayats

**Stage 1: complete React frontend** for a college project demonstration.

Workers scan dry waste with a live camera view, suspicious-looking items are boxed in red for manual verification,
and every bag is tracked from collection to storage. The scanner has two modes: **Real detection**, which runs a pretrained
general-purpose object detector (COCO-SSD, via TensorFlow.js) on the live camera frames inside your browser, and a clearly labelled
**Simulated demo**. No waste-specific model and no backend are connected yet.

> **Scientific accuracy.** A normal camera cannot see through opaque paper or bags. The app can only flag
> *suspicious-looking* items (for example a paper-wrapped bundle) for a person to check. It never claims that
> concealed sanitary waste has been detected. Only a worker's physical check can mark an item **Contaminated**.

---

## 1. Install and run

You need **Node.js 18 or newer** (check with `node -v`).

```bash
cd panchayat-waste-ai
npm install
npm run dev
```

Open **http://localhost:5173** in Chrome or Edge.

Other commands:

```bash
npm run build      # production build into dist/
npm run preview    # serve the production build locally
```

### Using the camera
- Browsers only allow the camera on **`localhost` or HTTPS**. Use `http://localhost:5173` on your laptop.
- If you open the app from a phone using the laptop's network address (for example `http://192.168.x.x:5173`), the
  browser will block the camera because that is not HTTPS. Use the scanner's **“Use demo mode (no camera)”** button, or
  run the app behind an HTTPS tunnel.
- If permission is denied or no camera exists, the scanner shows a clear message and still lets you demonstrate the
  workflow in demo mode.

### Resetting the demo
All records are saved in your browser (`localStorage`) so they survive page reloads. To restore the original sample
data before a demonstration, log in as Administrator and go to **Settings → Reset demo data**.

### Real detection (COCO-SSD in the browser)
- `npm install` now also installs TensorFlow.js and the COCO-SSD model package. No API key, no account and no cost.
- The **first time** you use Real detection the browser downloads the model files (a few MB) from Google's public
  `storage.googleapis.com/tfjs-models` bucket, so you need an internet connection once. The browser then caches them.
- Detection runs **on your device** (GPU through WebGL when available, otherwise CPU). Camera frames are never uploaded.
- The model recognises **80 everyday classes**, listed in the table below. It was **not trained on waste**.

| Group | Classes |
|---|---|
| People and animals | person, bird, cat, dog, horse, sheep, cow, elephant, bear, zebra, giraffe, teddy bear |
| Vehicles and street | bicycle, car, motorcycle, airplane, bus, train, truck, boat, traffic light, fire hydrant, stop sign, parking meter, bench |
| Bags and sports | backpack, umbrella, handbag, tie, suitcase, frisbee, skis, snowboard, sports ball, kite, baseball bat, baseball glove, skateboard, surfboard, tennis racket |
| Kitchen and containers | bottle, wine glass, cup, fork, knife, spoon, bowl |
| Food | banana, apple, sandwich, orange, broccoli, carrot, hot dog, pizza, donut, cake |
| Home and office | chair, couch, potted plant, bed, dining table, toilet, tv, laptop, mouse, remote, keyboard, cell phone, microwave, oven, toaster, sink, refrigerator, book, clock, vase, scissors, hair drier, toothbrush |

**What it cannot do.** It has no class for sanitary products, wet waste, or plastic / metal / glass / paper types, and a camera
cannot see inside paper or opaque bags. So:
- Every box in Real detection is a genuine prediction, drawn with the model's real class name and score. Nothing is invented.
- A box turns **red** only for two plain rules: a **food** class was detected (food is not accepted in dry waste), or a
  **closed bag** class (handbag, backpack, suitcase) was detected whose contents cannot be seen. Both say "Needs Verification".
- Wrapped or opaque items are **never claimed as detected**. The worker presses **Flag item for manual check**, which records an
  item with no confidence score for a hand inspection.
- A real scan never marks a bag *Verified* on its own. The bag becomes *Scanned* and a person decides the rest.

### Trained model (Python backend)
After you train a model (see `training/GramaClean_train_waste_detector.ipynb`), copy `best.pt` into `backend/` and run the backend:

```powershell
cd backend
python -m venv .venv
.venv\Scripts\Activate.ps1
pip install -r requirements.txt
python app.py
```
Check http://localhost:8000/health (it lists your classes), then open **Live Scanner** and choose **Trained model (server)**.
The scanner sends camera frames to `backend/app.py` on your own computer and draws the boxes it returns. Edit `SUSPICIOUS_KEYWORDS`
in `backend/app.py` so the right classes (for example `wrapped_item`) are drawn red. Full steps and troubleshooting: `backend/README.md`.

### How to test Real detection
1. `npm install`, then `npm run dev`, and open http://localhost:5173 (Chrome or Edge). Open **Live Scanner** and allow the camera.
2. Wait for the green **Model ready** badge. Point the camera at an empty wall: **no boxes appear**.
3. Press **Start Scan** and show the camera a bottle, cup, phone, book or your own face. Green boxes appear with the real class and score.
4. Show a banana or an apple, or a handbag or backpack. A red **Suspicious — Needs Verification** box appears and the counter rises.
5. Press **Pause**: the boxes clear. **Resume Scan** continues. Press **Flag item for manual check** to add a worker flag.
6. Click a red item in the list, mark it Verified, Contaminated or Unresolved, then **Stop Scan** and open the bag's history.
7. Switch to **Simulated demo** (only while no scan is running) to confirm the old demo still works and is labelled SIMULATED.
8. Test errors: block the camera (error plus **Try camera again**), or go offline before the first model load (error plus **Retry**).

---

## 2. Demo walkthrough (about 5 minutes)

1. **Landing page** – explain the problem and solution, then click **Open the demo**.
2. **Log in as Administrator** – the **Dashboard** shows the five headline numbers.
3. **Register Bag** – create a bag (note the generated `BAG-00xx` ID) and press **Scan this bag**.
4. **Live Scanner** – the real camera feed opens (allow the camera when asked) and shows **no boxes**. In **Real detection**
   wait for *Model ready*, choose a bag and press **Start Scan**; boxes appear only for what the model genuinely sees.
   Red boxes (food, closed bags, or a worker flag) are marked *Suspicious — Needs Verification*. Try **Pause**, **Resume**, then click a
   red item in the list and mark it **Verified**, **Contaminated** or **Unresolved**. Press **Stop Scan** to save. To show the
   **Simulated demo**, switch mode, press **Start Demo**, and **Stop Demo** clears every simulated box and result.
5. **Scan Results** – verify any remaining items. Watch the bag status change.
6. **Dashboard** – the numbers have updated.
7. **Storage Inspection** – store the bag and record an inspection.
8. **Bag History → open the bag** – show the full traceability timeline.
9. **Analytics** and **Reports** – use the filters and download a CSV.
10. **Settings** – edit waste categories and show the detection source set to *Simulated*.

Log in as **Worker** to see the reduced menu (no dashboard, analytics, reports or settings).

---

## 3. Pages

| # | Page | Route (after `#`) |
|---|------|-------------------|
| 1 | Landing | `/` |
| 2 | Demo login (Worker / Administrator) | `/login` |
| 3 | Administrator dashboard | `/app/dashboard` |
| 4 | Live waste scanner | `/app/scanner` |
| 5 | Bag registration | `/app/bags/new` |
| 6 | Scan results and verification | `/app/results` |
| 7 | Collection-round management | `/app/rounds` |
| 8 | Storage facility inspection | `/app/storage` |
| 9 | Bag history and traceability | `/app/bags`, `/app/bags/BAG-0001` |
| 10 | Contamination analytics | `/app/analytics` |
| 11 | Reports with CSV export | `/app/reports` |
| 12 | Settings and waste categories | `/app/settings` |

---

## 4. What is real, what is simulated, what needs Stage 2

| Feature | Stage 1 status |
|---|---|
| Camera preview, permission and error handling | **Real** (browser `getUserMedia`) |
| Start / Pause / Resume / Stop scan controls | **Real** |
| Detection boxes, class labels and scores in **Real detection** | **Real** – COCO-SSD runs on the camera frames in your browser. Generic objects only, not waste types |
| Red “Suspicious” flags in Real detection | **Rule-based** (food class, closed bag) or **worker-flagged**; never a claim that hidden waste was found |
| Detection boxes, counter and list in **Simulated demo** | **Simulated** – generated only while **Start Demo** is running, labelled “Simulated”. The camera picture is not analysed |
| Inspect flagged item and mark Verified / Contaminated / Unresolved | **Real** workflow, saved in the browser |
| Bag registration, rounds, storage, inspections, history timeline | **Real** workflow, saved in the browser |
| Dashboard numbers, analytics charts, filters, search | **Real** – computed from the saved records |
| CSV export | **Real** – downloads a file generated in the browser |
| Sample data (bags, items, rounds, inspections) | **Sample data** – invented for the demo |
| Login | **Demo only** – role picker, no password |
| Detections from **Trained model (server)** | **Real**, from your own `best.pt` through `backend/app.py`. Accuracy depends on your training data |
| Detecting sanitary items, wet waste and waste materials | **Only as good as the training photos.** COCO-SSD (Generic mode) cannot do this at all |
| Data shared between devices / users, permanent database | **Needs the FastAPI backend + SQLite** (Stage 2) |
| Real authentication and permissions | **Needs the backend** (Stage 2) |

---

## 5. Project structure

```
panchayat-waste-ai/
├─ index.html
├─ package.json, vite.config.js
├─ backend/                  FastAPI service that runs your trained best.pt (app.py, requirements.txt)
├─ training/                 Colab notebook to train the waste detector
├─ docs/
│  ├─ ARCHITECTURE.md        system architecture, 7 sequence diagrams, database schema, data + communication notes
│  └─ diagrams/              each diagram as .mmd (source), .svg and .png
└─ src/
   ├─ main.jsx, App.jsx      entry point and routes
   ├─ context/AppContext.jsx all app data + actions (saved to localStorage)
   ├─ services/
   │  ├─ detector.js         detector interface: SimulatedDetector (demo), ModelDetector (real), ApiDetector (later)
   │  ├─ modelDetector.js    COCO-SSD loader, box mapping and flag rules
   │  ├─ api.js              placeholder for FastAPI calls
   │  └─ storage.js          localStorage wrapper
   ├─ hooks/                 useCamera, useLoading
   ├─ components/            AppLayout (sidebar), ui.jsx (badges, cards, modal…), VerifyPanel, Timeline
   ├─ pages/                 one file per page
   ├─ data/seed.js           sample data
   ├─ utils/                 formatting, CSV, chart data helpers
   └─ styles/global.css      design tokens and all styles
```

Libraries: React 18, Vite, React Router (hash routing), Recharts (charts), lucide-react (icons), TensorFlow.js + COCO-SSD (in-browser detection).

---

## 6. How Stage 2 plugs in

1. **Detector.** The scanner calls only `detector.detect(videoElement, viewport)`, which returns
   `{ label, confidence, box: {x,y,w,h}, suspicious, reason }[]`. Implement `ApiDetector` in
   `src/services/detector.js` to send a frame to the FastAPI inference service and return the same shape. Nothing in
   `Scanner.jsx` has to change.
2. **Data.** Pages use only the functions exposed by `AppContext` (`registerBag`, `finishScan`, `resolveItem`, …).
   Replace their bodies with calls in `src/services/api.js`. The planned endpoints are listed at the top of that file.
3. **Backend and database.** See `docs/ARCHITECTURE.md` for the module diagram, sequence diagrams and the proposed
   SQLite schema (tables, primary keys, foreign keys).

---

## 7. Troubleshooting

| Problem | Fix |
|---|---|
| `npm install` fails | Check `node -v` is 18+, and that you have internet access |
| “Model not loaded” in the scanner | The first load downloads the model from storage.googleapis.com. Check your internet or firewall and press **Retry** |
| Real detection is slow | The browser is using the CPU. Use Chrome or Edge with hardware acceleration on; the badge shows GPU (WebGL) or CPU |
| Camera does not start | Use `http://localhost:5173`, allow the camera in the address bar, close other apps using it, or use demo mode |
| Blank page after changes | Stop the server (Ctrl+C), run `npm run dev` again |
| Data looks odd after experimenting | Settings → Reset demo data (Administrator) |
