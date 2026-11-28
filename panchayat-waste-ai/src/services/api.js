// API LAYER (placeholder for Stage 2)
//
// In Stage 1 the app keeps everything in localStorage through context/AppContext.jsx.
// In Stage 2 a Python FastAPI backend will expose the endpoints listed below, and the
// functions here will call them with fetch(). The rest of the UI will not need to change
// because pages only talk to the AppContext, and AppContext can call these functions.
//
// Planned endpoints (see docs/ARCHITECTURE.md):
//   GET    /api/bags                 POST /api/bags
//   GET    /api/bags/{id}            PATCH /api/bags/{id}
//   GET    /api/rounds               POST /api/rounds        PATCH /api/rounds/{id}
//   POST   /api/scans                (start a scan session)
//   POST   /api/scans/{id}/frames    (send a camera frame, returns detections)
//   PATCH  /api/items/{id}           (verify / mark contaminated / unresolved)
//   POST   /api/inspections          GET /api/inspections
//   GET    /api/reports/summary      GET /api/reports/export.csv
//   GET    /api/categories           PUT /api/categories/{id}

export const API_ENABLED = false;

export async function apiRequest(baseUrl, path, options = {}) {
  if (!API_ENABLED) {
    throw new Error('Backend not connected yet (Stage 1 demo uses browser storage).');
  }
  const res = await fetch(`${baseUrl}${path}`, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });
  if (!res.ok) throw new Error(`API error ${res.status}`);
  return res.json();
}
