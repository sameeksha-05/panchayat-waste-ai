// DETECTOR SERVICE
//
// The scanner page talks ONLY to this interface:
//
//     detector.detect(videoElement) -> Promise<Detection[]>
//
// A Detection looks like:
//   {
//     id: string,
//     label: string,            // waste category name, e.g. "Plastic"
//     confidence: number,       // 0..1
//     box: { x, y, w, h },      // relative to the video frame, each value 0..1
//     suspicious: boolean,      // true -> drawn as a red box
//     reason?: string,          // why it was flagged
//     source: 'simulated' | 'model'
//   }
//
// Three detectors share this interface:
//   SimulatedDetector – random demo events, clearly labelled as simulated (demo mode only).
//   ModelDetector     – REAL COCO-SSD model running in the browser (src/services/modelDetector.js).
//   ApiDetector       – sends frames to the Python backend that runs your trained model (backend/app.py).
// The scanner UI does not need to change when the detector is swapped.
// `source` is 'simulated' | 'model' | 'api' (| 'manual' for items a worker flags by hand).

import { ModelDetector, toViewportBox } from './modelDetector.js';

let counter = 0;
const nextId = () => `det-${Date.now().toString(36)}-${counter++}`;

const rand = (min, max) => Math.random() * (max - min) + min;
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

// Normal (accepted) waste labels that the simulator can show.
const NORMAL = ['Paper & Cardboard', 'Plastic', 'Metal', 'Glass', 'Cloth & Textile'];

// Suspicious cases. The reasons are deliberately honest: for wrapped items the camera
// cannot see inside, so the app only says the item needs manual verification.
const SUSPICIOUS = [
  { label: 'Possible Sanitary Item', reason: 'Visible shape/colour resembles a sanitary product (simulated)' },
  { label: 'Possible Sanitary Item', reason: 'Partially visible item resembles a pad (simulated)' },
  { label: 'Wrapped / Opaque Item', reason: 'Item wrapped in paper – contents cannot be seen, verify by hand (simulated)' },
  { label: 'Wrapped / Opaque Item', reason: 'Tightly wrapped bundle, contents unknown (simulated)' },
  { label: 'Wet / Food Waste', reason: 'Wet-looking material in dry waste (simulated)' },
];

export class SimulatedDetector {
  constructor({ suspicionThreshold = 0.55, acceptedLabels = [] } = {}) {
    this.name = 'Simulated detector (demo only – no AI model connected)';
    this.suspicionThreshold = suspicionThreshold;
    // Labels for ordinary (accepted) waste come from the categories set up on the Settings page.
    this.normalLabels = acceptedLabels.length ? acceptedLabels : NORMAL;
  }

  // Returns 0-2 new detections per call. `video` is accepted so the signature matches
  // the future real detector, but it is not analysed here.
  async detect(/* video */) {
    await new Promise((r) => setTimeout(r, 120)); // pretend inference takes a moment
    const out = [];
    const n = Math.random() < 0.25 ? 0 : Math.random() < 0.7 ? 1 : 2;
    for (let i = 0; i < n; i++) {
      const suspicious = Math.random() < 0.38;
      const w = rand(0.14, 0.26);
      const h = rand(0.16, 0.3);
      const box = { x: rand(0.04, 0.96 - w), y: rand(0.14, 0.94 - h), w, h };
      if (suspicious) {
        const s = pick(SUSPICIOUS);
        out.push({
          id: nextId(), label: s.label, reason: s.reason, box, suspicious: true,
          confidence: +rand(this.suspicionThreshold, 0.9).toFixed(2), source: 'simulated',
        });
      } else {
        out.push({
          id: nextId(), label: pick(this.normalLabels), box, suspicious: false,
          confidence: +rand(0.6, 0.97).toFixed(2), source: 'simulated',
        });
      }
    }
    return out;
  }
}

// Sends camera frames to the Python backend (backend/app.py) that runs YOUR trained model (best.pt).
// The backend returns { width, height, detections: [{ label, confidence, bbox: [x, y, w, h], suspicious, reason }] }
// with bbox in pixels of the frame we sent. Frames only go to the address in Settings (localhost by default).
const FRAME_MAX_WIDTH = 640; // smaller frames = faster; the model resizes anyway
const REQUEST_TIMEOUT_MS = 8000;

export class ApiDetector {
  constructor({ baseUrl = 'http://localhost:8000', minScore = 0.35 } = {}) {
    this.name = 'Your trained model (Python backend)';
    this.baseUrl = String(baseUrl).replace(/\/+$/, '');
    this.minScore = minScore;
    this.canvas = null;
  }

  // Checks that the backend is running and the model is loaded. Resolves with the class names.
  async load() {
    let res;
    try {
      res = await fetch(`${this.baseUrl}/health`);
    } catch {
      throw new Error(`Cannot reach the backend at ${this.baseUrl}. Start it with "python app.py" in the backend folder.`);
    }
    if (!res.ok) {
      let detail = '';
      try { detail = (await res.json()).detail || ''; } catch { /* ignore */ }
      throw new Error(detail || `The backend answered with status ${res.status}.`);
    }
    const info = await res.json();
    return { backend: 'server', classes: info.classes || [] };
  }

  async detect(video, viewport) {
    if (!video || video.readyState < 2 || !video.videoWidth) return []; // no picture yet
    const scale = Math.min(1, FRAME_MAX_WIDTH / video.videoWidth);
    const w = Math.round(video.videoWidth * scale);
    const h = Math.round(video.videoHeight * scale);
    if (!this.canvas) this.canvas = document.createElement('canvas');
    this.canvas.width = w;
    this.canvas.height = h;
    this.canvas.getContext('2d').drawImage(video, 0, 0, w, h);
    const blob = await new Promise((resolve) => this.canvas.toBlob(resolve, 'image/jpeg', 0.7));
    if (!blob) throw new Error('Could not capture a frame from the camera.');

    const form = new FormData();
    form.append('file', blob, 'frame.jpg');
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), REQUEST_TIMEOUT_MS);
    let res;
    try {
      res = await fetch(`${this.baseUrl}/detect?conf=${this.minScore}`, { method: 'POST', body: form, signal: ctrl.signal });
    } catch (err) {
      throw new Error(err?.name === 'AbortError' ? 'The backend took too long to answer.' : 'Lost connection to the backend.');
    } finally {
      clearTimeout(timer);
    }
    if (!res.ok) throw new Error(`The backend answered with status ${res.status}.`);
    const data = await res.json();

    // boxes come back in pixels of the frame we sent; line them up with the cropped video preview
    const frame = { videoWidth: data.width, videoHeight: data.height };
    const out = [];
    (data.detections || []).forEach((d) => {
      const box = toViewportBox(d.bbox, frame, viewport);
      if (!box) return;
      out.push({
        label: d.label, confidence: +Number(d.confidence).toFixed(2), box,
        suspicious: !!d.suspicious, reason: d.reason || '', source: 'api',
      });
    });
    return out;
  }
}

// mode 'model' -> real in-browser model (src/services/modelDetector.js)
// mode 'api'   -> YOUR trained model, served by backend/app.py
// mode 'demo'  -> the clearly labelled simulator (SimulatedDetector above)
export function createDetector(settings, categories = [], mode = 'demo') {
  if (mode === 'model') return new ModelDetector();
  if (mode === 'api') return new ApiDetector({ baseUrl: settings?.apiUrl || 'http://localhost:8000' });
  return new SimulatedDetector({
    suspicionThreshold: settings?.suspicionThreshold,
    acceptedLabels: categories.filter((c) => c.accepted).map((c) => c.name),
  });
}
