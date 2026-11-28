# GramaClean – System Design

AI-Based Waste Segregation and Live Contamination Detection System for Panchayats.

This document describes the **planned full system**. Stage 1 (this repository) contains only the React frontend.
Where Stage 1 differs from the plan, it is marked **Stage 1:**.

> **Accuracy note.** A normal camera cannot see through paper or an opaque bag. The system can flag
> *suspicious-looking items* (for example a paper-wrapped bundle or something that resembles a sanitary product)
> and ask a person to verify them. It never states that concealed sanitary waste has been detected.
> Only a worker's physical check can set a flagged item to **Contaminated**.

---

## 1. Overall system architecture

```mermaid
flowchart LR
  subgraph Browser["Frontend – React + Vite (runs in worker's browser or phone)"]
    UI["Pages: Scanner, Bags, Results,<br/>Rounds, Storage, Analytics, Reports, Settings"]
    STATE["App state / API client<br/>context/AppContext.jsx + services/api.js"]
    CAM["Camera module<br/>getUserMedia video stream"]
    DETCLIENT["Detector client<br/>services/detector.js<br/>captures frames, draws boxes"]
  end

  subgraph Backend["Backend – Python FastAPI"]
    API["REST API routers<br/>auth, bags, rounds, scans,<br/>items, inspections, reports, categories"]
    SVC["Business logic<br/>status rules, traceability events,<br/>statistics, CSV export"]
    INF["AI inference service<br/>1. preprocess frame<br/>2. object-detection model<br/>3. suspicion rules"]
  end

  DB[("SQLite database<br/>via SQLAlchemy")]
  FILES[("Optional frame snapshots<br/>local file storage")]
  MODEL[["Trained object-detection model<br/>for example YOLO"]]

  UI --> STATE
  UI --> CAM
  CAM -->|"video frames"| DETCLIENT
  DETCLIENT -->|"POST frame (JPEG)"| API
  STATE -->|"JSON over HTTP"| API
  API --> SVC
  API -->|"frame"| INF
  INF --> MODEL
  INF -->|"detections: label, confidence, box, suspicious"| API
  SVC --> DB
  API --> DB
  INF -.->|"only if enabled"| FILES
  API -->|"JSON / CSV"| STATE
```

**Stage 1:** there is no backend. `AppContext.jsx` keeps all records in browser `localStorage`, and
`SimulatedDetector` (in `services/detector.js`) produces random, clearly labelled demo detections in place of the
inference service. The camera preview is real; the picture is not analysed.

### Module responsibilities

| Module | Responsibility |
| --- | --- |
| React pages | Screens and forms for workers and administrators |
| `AppContext` / `api.js` | Single place that reads and writes data. Swapped from localStorage to the REST API in Stage 2 |
| Camera module (`useCamera`) | Opens the camera, handles permission and device errors |
| Detector client (`detector.js`) | Same interface for simulated and real detection: `detect(video) -> Detection[]` |
| FastAPI routers | Validate requests, call services, return JSON |
| Business logic | Bag status derived from flagged items, traceability events, statistics |
| Inference service | Runs the object-detection model and applies suspicion rules |
| SQLite | Permanent records (see section 3) |

---

## 2. Sequence diagrams

### 2.1 Live scanning

```mermaid
sequenceDiagram
  actor W as Worker
  participant UI as Scanner page
  participant CAM as Camera (browser)
  participant DC as Detector client
  participant API as FastAPI
  participant DB as SQLite

  W->>UI: Choose bag, press Start Scan
  UI->>CAM: getUserMedia()
  CAM-->>UI: Video stream (or permission error)
  UI->>API: POST /api/scans (bag_id, mode)
  API->>DB: Insert scan_session
  API-->>UI: session_id
  loop Every scan interval while running
    UI->>DC: detect(video)
    DC->>API: POST /api/scans/{id}/frames (JPEG)
    API-->>DC: Detections (see 2.2)
    DC-->>UI: Boxes and labels
    UI->>UI: Draw boxes, update suspicious counter
  end
  W->>UI: Pause / Resume (stops or restarts the loop)
  W->>UI: Stop Scan
  UI->>API: PATCH /api/scans/{id} (ended_at)
  API->>DB: Update totals, set bag status Scanned
  API->>DB: Add bag_event Scanned
  API-->>UI: Session summary
```

### 2.2 Object detection (one frame)

```mermaid
sequenceDiagram
  participant DC as Detector client
  participant API as FastAPI route
  participant INF as Inference service
  participant M as Detection model
  participant DB as SQLite

  DC->>API: POST frame (JPEG) for session
  API->>INF: frame bytes
  INF->>INF: Decode, resize, normalise
  INF->>M: Run inference
  M-->>INF: Raw boxes, classes, scores
  INF->>INF: Non-max suppression, drop low scores
  INF->>INF: Map classes to waste_categories
  INF->>INF: Suspicion rules<br/>unsuitable category, sanitary-like shape,<br/>or opaque wrapped item and score above threshold
  INF-->>API: Detections (label, confidence, box, suspicious, reason)
  API->>DB: Insert detections rows
  API->>DB: For each suspicious one insert flagged_item (status Pending)
  API->>DB: Insert alert
  API-->>DC: JSON detections
```

For wrapped items the `reason` is always worded as "wrapped, contents unknown – verify by hand", never as a claim about what is inside.

### 2.3 Suspicious-item verification

```mermaid
sequenceDiagram
  actor W as Worker
  participant UI as Results / Scanner panel
  participant API as FastAPI
  participant DB as SQLite

  W->>UI: Select a flagged item
  UI->>API: GET /api/items/{id}
  API->>DB: Read flagged_item and detection
  API-->>UI: Item details
  W->>W: Physically checks the item
  W->>UI: Choose Verified, Contaminated or Unresolved, add note
  UI->>API: PATCH /api/items/{id} (status, note)
  API->>DB: Update flagged_item, set verified_by and resolved_at
  API->>API: Recompute bag status from all its items
  API->>DB: Update bag status
  API->>DB: Add bag_event
  alt Contaminated or Unresolved
    API->>DB: Insert alert
  end
  API-->>UI: Updated item and bag status
  UI->>UI: Refresh counters and dashboard numbers
```

Bag status rule: any Contaminated item makes the bag Contaminated; otherwise any Pending item keeps it Scanned;
otherwise any Unresolved item makes it Unresolved; otherwise Verified.

### 2.4 Bag registration

```mermaid
sequenceDiagram
  actor W as Worker
  participant UI as Register Bag page
  participant API as FastAPI
  participant DB as SQLite

  W->>UI: Fill location, round, weight, notes
  UI->>UI: Validate required fields
  UI->>API: POST /api/bags
  API->>API: Validate and check round is not Completed
  API->>DB: Generate next bag_id, insert bag (status Registered)
  API->>DB: Insert bag_event Registered
  API-->>UI: New bag with ID
  UI-->>W: Show ID, offer Scan this bag
```

### 2.5 Collection management

```mermaid
sequenceDiagram
  actor A as Administrator
  actor W as Worker
  participant UI as Rounds page
  participant API as FastAPI
  participant DB as SQLite

  A->>UI: Create round (name, date, wards, worker)
  UI->>API: POST /api/rounds
  API->>DB: Insert collection_round (status Planned)
  API-->>UI: Round created
  W->>UI: Start round
  UI->>API: PATCH /api/rounds/{id} (In Progress)
  API->>DB: Update status
  W->>UI: Register bags during the round (see 2.4)
  W->>UI: Complete round
  UI->>API: PATCH /api/rounds/{id} (Completed)
  API->>DB: Update status
  UI->>API: GET /api/rounds
  API->>DB: Query rounds with bag counts and statuses
  API-->>UI: Progress per round
  A->>UI: Delete a round
  UI->>API: DELETE /api/rounds/{id}
  alt Round has bags
    API-->>UI: 409 Conflict
  else Empty round
    API->>DB: Delete round
    API-->>UI: 204 No Content
  end
```

### 2.6 Storage inspection

```mermaid
sequenceDiagram
  actor W as Worker
  participant UI as Storage page
  participant API as FastAPI
  participant DB as SQLite

  W->>UI: Open Storage Inspection
  UI->>API: GET /api/bags?storage=Not Stored&scanned=true
  API->>DB: Query bags waiting for storage
  API-->>UI: List
  W->>UI: Place a bag in a bay
  UI->>API: POST /api/bags/{id}/store (bay)
  API->>DB: Set storage In Storage, add bag_event Stored
  W->>UI: Inspect a stored bag (optionally scan it, see 2.1)
  W->>UI: Submit result Clean, Contaminated or Needs Review, with note
  UI->>API: POST /api/inspections
  API->>DB: Insert storage_inspection
  API->>DB: Set storage Inspected, update bag status if needed
  API->>DB: Add bag_event Storage Inspected
  opt Contaminated
    API->>DB: Insert alert
  end
  API-->>UI: Saved inspection
```

### 2.7 Report generation

```mermaid
sequenceDiagram
  actor A as Administrator
  participant UI as Reports page
  participant API as FastAPI
  participant SVC as Report service
  participant DB as SQLite

  A->>UI: Choose report type, dates, status
  UI->>API: GET /api/reports/summary (filters)
  API->>SVC: Build summary
  SVC->>DB: Aggregate bags, flagged_items, inspections
  DB-->>SVC: Rows
  SVC-->>API: Totals and table rows
  API-->>UI: JSON for preview and charts
  A->>UI: Press Export CSV
  UI->>API: GET /api/reports/export.csv (same filters)
  API->>SVC: Generate CSV
  SVC->>DB: Query filtered rows
  SVC-->>API: CSV text
  API-->>UI: File download (text/csv)
```

---

### 2.2a Real in-browser detection (implemented in Stage 2a)
The same `detect()` call is served by a browser model today, so no backend is needed for this part.

```mermaid
sequenceDiagram
  actor W as Worker
  participant UI as Scanner page
  participant CAM as useCamera (getUserMedia)
  participant DET as ModelDetector
  participant TF as TensorFlow.js + COCO-SSD

  W->>UI: Open scanner
  UI->>CAM: start()  (asks permission once)
  UI->>DET: load()  (first time downloads model, then cached)
  DET->>TF: coco-ssd.load(lite_mobilenet_v2)
  W->>UI: Start Scan
  loop about every 250 ms while scanning
    UI->>DET: detect(video, viewport)
    DET->>TF: model.detect(video frame)
    TF-->>DET: class, score, box (video pixels)
    DET->>DET: map box to the cropped viewport, apply flag rules
    DET-->>UI: detections (real class + score)
    UI->>UI: draw boxes, log new object types
  end
  W->>UI: Pause / Stop Scan (boxes cleared, loop cancelled)
```

**Trained model path (implemented).** `ApiDetector` replaces `ModelDetector`: it draws the current video frame to a canvas, sends it as a JPEG
to `POST /detect` on the Python backend (`backend/app.py`, FastAPI + Ultralytics YOLO loading `best.pt`), receives `{ width, height, detections }`,
maps the pixel boxes onto the cropped preview and hands them to the same scanner loop. `GET /health` checks that the model is loaded.

Flag rules (generic model): food class, or closed bag class whose contents are hidden. Wrapped or opaque items are flagged only by the worker.
With the trained model, red flags come from the `SUSPICIOUS_KEYWORDS` list in `backend/app.py`. The scanner page itself did not need to change its drawing, verification or saving logic.

## 3. Proposed database schema (SQLite)

```mermaid
erDiagram
  USERS ||--o{ COLLECTION_ROUNDS : "is assigned"
  USERS ||--o{ BAGS : registers
  USERS ||--o{ SCAN_SESSIONS : runs
  USERS ||--o{ FLAGGED_ITEMS : verifies
  USERS ||--o{ STORAGE_INSPECTIONS : performs
  USERS ||--o{ BAG_EVENTS : performs
  LOCATIONS ||--o{ BAGS : "collected at"
  COLLECTION_ROUNDS ||--o{ BAGS : contains
  BAGS ||--o{ SCAN_SESSIONS : "scanned in"
  BAGS ||--o{ FLAGGED_ITEMS : has
  BAGS ||--o{ STORAGE_INSPECTIONS : "inspected in"
  BAGS ||--o{ BAG_EVENTS : "history of"
  BAGS ||--o{ ALERTS : triggers
  SCAN_SESSIONS ||--o{ DETECTIONS : produces
  WASTE_CATEGORIES ||--o{ DETECTIONS : "labels"
  DETECTIONS ||--o| FLAGGED_ITEMS : "may create"
  STORAGE_BAYS ||--o{ STORAGE_INSPECTIONS : "location of"

  USERS {
    int id PK
    string name
    string role "worker or admin"
    datetime created_at
  }
  LOCATIONS {
    int id PK
    string ward
    string name
  }
  COLLECTION_ROUNDS {
    string id PK "for example R-2026-10-A"
    string name
    date round_date
    string wards
    string status "Planned, In Progress, Completed"
    int assigned_user_id FK
  }
  BAGS {
    string id PK "for example BAG-0001"
    string round_id FK
    int location_id FK
    int registered_by FK
    float weight_kg
    string status "Registered, Scanned, Verified, Contaminated, Unresolved"
    string storage_status "Not Stored, In Storage, Inspected"
    string notes
    datetime registered_at
  }
  WASTE_CATEGORIES {
    int id PK
    string name UK
    boolean is_accepted
    string color
    string description
  }
  SCAN_SESSIONS {
    int id PK
    string bag_id FK "nullable for practice scans"
    int user_id FK
    datetime started_at
    datetime ended_at
    string detector_mode "simulated or model"
    string model_version
    int total_detections
    int suspicious_count
  }
  DETECTIONS {
    int id PK
    int session_id FK
    int category_id FK
    float confidence
    float box_x
    float box_y
    float box_w
    float box_h
    boolean is_suspicious
    string reason
    datetime detected_at
  }
  FLAGGED_ITEMS {
    int id PK
    int detection_id FK "unique"
    string bag_id FK
    string status "Pending, Verified, Contaminated, Unresolved"
    string note
    int verified_by FK "nullable"
    datetime created_at
    datetime resolved_at
  }
  STORAGE_BAYS {
    int id PK
    string name UK
    boolean is_quarantine
  }
  STORAGE_INSPECTIONS {
    int id PK
    string bag_id FK
    int bay_id FK
    int inspector_id FK
    string result "Clean, Contaminated, Needs Review"
    string note
    datetime inspected_at
  }
  BAG_EVENTS {
    int id PK
    string bag_id FK
    int user_id FK
    string event_type "Registered, Scanned, Verified, Stored ..."
    string note
    datetime created_at
  }
  ALERTS {
    int id PK
    string bag_id FK "nullable"
    string level "info, warning, danger"
    string message
    boolean acknowledged
    datetime created_at
  }
  APP_SETTINGS {
    string key PK
    string value
  }
```

### Keys and relationships in words

| Table | Primary key | Foreign keys |
| --- | --- | --- |
| `users` | `id` | – |
| `locations` | `id` | – |
| `collection_rounds` | `id` | `assigned_user_id` → `users.id` |
| `bags` | `id` (bag ID) | `round_id` → `collection_rounds.id`, `location_id` → `locations.id`, `registered_by` → `users.id` |
| `waste_categories` | `id` | – |
| `scan_sessions` | `id` | `bag_id` → `bags.id` (nullable), `user_id` → `users.id` |
| `detections` | `id` | `session_id` → `scan_sessions.id`, `category_id` → `waste_categories.id` |
| `flagged_items` | `id` | `detection_id` → `detections.id` (unique), `bag_id` → `bags.id`, `verified_by` → `users.id` |
| `storage_bays` | `id` | – |
| `storage_inspections` | `id` | `bag_id` → `bags.id`, `bay_id` → `storage_bays.id`, `inspector_id` → `users.id` |
| `bag_events` | `id` | `bag_id` → `bags.id`, `user_id` → `users.id` |
| `alerts` | `id` | `bag_id` → `bags.id` (nullable) |
| `app_settings` | `key` | – |

One bag has many scan sessions, flagged items, inspections and events. One scan session has many detections.
Only suspicious detections create a `flagged_items` row, which carries the verification workflow.

---

## 4. What data is stored and how modules communicate

### Data stored

- **Bags:** unique ID, collection location, round, weight, notes, who registered it and when, plus its current status and storage state.
- **Rounds:** name, date, wards covered, assigned worker, status.
- **Scan sessions and detections:** when a scan ran, which bag, which detector (simulated or a named model version), and each detection's category, confidence and box. Camera frames are **not** stored by default. Saving snapshots would be an opt-in setting because images of household waste can be sensitive.
- **Flagged items and decisions:** which items were flagged, who checked them, the outcome and the worker's note.
- **Storage inspections:** bag, bay, inspector, result, note, time.
- **Bag events:** an append-only history that powers the traceability timeline.
- **Alerts, waste categories and settings:** configuration and notifications.

### How the modules communicate

1. The React pages never call the database or model directly. They call functions in the app state layer (`AppContext` / `api.js`).
2. In Stage 2 that layer sends JSON requests to the FastAPI REST API. FastAPI validates input, applies the business rules (for example deriving bag status), and reads or writes SQLite through SQLAlchemy.
3. For live scanning, the browser grabs a frame from the camera `<video>` every scan interval and sends it as a JPEG to the API. The API passes it to the inference service, which returns detections as JSON. The browser draws the boxes from that JSON.
4. The detector client exposes one function, `detect(video)`. The simulator and the future API-based detector return the same data shape, so the scanner page needs no changes when the real model is connected.
5. Reports and CSV exports are produced by the backend from database queries, using the same filters as the screen.
