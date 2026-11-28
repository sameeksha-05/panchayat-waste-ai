// REAL IN-BROWSER DETECTOR (Stage 2a)
//
// Runs the pretrained COCO-SSD model (lite_mobilenet_v2) with TensorFlow.js directly in the browser.
// No server and no paid API: the model files are downloaded once from Google's public tfjs-models
// bucket and then run on the user's own device (WebGL, or CPU if WebGL is missing).
//
// IMPORTANT – what this model can and cannot do:
//   * COCO-SSD recognises 80 everyday object classes (person, bottle, cup, banana, handbag, ...).
//   * It was NOT trained on waste. It has no "sanitary pad", "wet waste" or "plastic/metal/glass" classes.
//   * A camera cannot see through paper or opaque bags, so nothing hidden inside can ever be detected.
//   So every box drawn here is a genuine prediction with its real class name and score. The only RED boxes
//   come from two plain rules (see below); the worker can also flag an item by hand in the scanner.
//
// It implements the same interface as the simulator:  detect(video, viewport) -> Promise<Detection[]>

export const MODEL_NAME = 'COCO-SSD (lite_mobilenet_v2)';

// All 80 classes the model can output (for the README and help text).
export const COCO_CLASSES = [
  'person', 'bicycle', 'car', 'motorcycle', 'airplane', 'bus', 'train', 'truck', 'boat', 'traffic light',
  'fire hydrant', 'stop sign', 'parking meter', 'bench', 'bird', 'cat', 'dog', 'horse', 'sheep', 'cow',
  'elephant', 'bear', 'zebra', 'giraffe', 'backpack', 'umbrella', 'handbag', 'tie', 'suitcase', 'frisbee',
  'skis', 'snowboard', 'sports ball', 'kite', 'baseball bat', 'baseball glove', 'skateboard', 'surfboard',
  'tennis racket', 'bottle', 'wine glass', 'cup', 'fork', 'knife', 'spoon', 'bowl', 'banana', 'apple',
  'sandwich', 'orange', 'broccoli', 'carrot', 'hot dog', 'pizza', 'donut', 'cake', 'chair', 'couch',
  'potted plant', 'bed', 'dining table', 'toilet', 'tv', 'laptop', 'mouse', 'remote', 'keyboard', 'cell phone',
  'microwave', 'oven', 'toaster', 'sink', 'refrigerator', 'book', 'clock', 'vase', 'scissors', 'teddy bear',
  'hair drier', 'toothbrush',
];

// RULE 1 – food. Food is not accepted in a dry-waste bag. The model really sees a food item,
// so the flag is based on an actual detection of that class.
const FOOD_CLASSES = new Set(['banana', 'apple', 'orange', 'broccoli', 'carrot', 'sandwich', 'hot dog', 'pizza', 'donut', 'cake']);

// RULE 2 – closed bags / containers. The model can see the bag, but never what is inside it.
const CLOSED_CONTAINER_CLASSES = new Set(['handbag', 'backpack', 'suitcase']);

const MIN_SCORE = 0.5; // detections below this are never shown
const MAX_BOXES = 12;

// ---------- loading (shared by every ModelDetector, done only once) ----------
let loadPromise = null;

export function loadModel() {
  if (!loadPromise) {
    loadPromise = (async () => {
      // Loaded on demand so the rest of the app opens fast and demo mode never pays for it.
      const [tf, cocoSsd] = await Promise.all([import('@tensorflow/tfjs'), import('@tensorflow-models/coco-ssd')]);
      await tf.ready();
      const model = await cocoSsd.load({ base: 'lite_mobilenet_v2' });
      return { model, backend: tf.getBackend() };
    })().catch((err) => {
      loadPromise = null; // allow "Retry" after a failure
      throw err;
    });
  }
  return loadPromise;
}

// ---------- helpers ----------
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

// The <video> is shown with object-fit: cover, so the picture is scaled and cropped to fill the viewport.
// Convert a box in video pixels to fractions (0..1) of the viewport, clipped so it never leaves the preview.
export function toViewportBox([x, y, w, h], video, viewport) {
  const vw = video.videoWidth;
  const vh = video.videoHeight;
  const cw = viewport?.width || vw;
  const ch = viewport?.height || vh;
  const scale = Math.max(cw / vw, ch / vh);
  const offX = (cw - vw * scale) / 2;
  const offY = (ch - vh * scale) / 2;
  const x1 = clamp(x * scale + offX, 0, cw);
  const y1 = clamp(y * scale + offY, 0, ch);
  const x2 = clamp((x + w) * scale + offX, 0, cw);
  const y2 = clamp((y + h) * scale + offY, 0, ch);
  if (x2 - x1 < 8 || y2 - y1 < 8) return null; // fully (or almost fully) cropped out of view
  return { x: x1 / cw, y: y1 / ch, w: (x2 - x1) / cw, h: (y2 - y1) / ch };
}

export function describe(label) {
  if (FOOD_CLASSES.has(label)) {
    return { suspicious: true, reason: `The model detected "${label}". Food is not accepted in dry waste – check by hand.` };
  }
  if (CLOSED_CONTAINER_CLASSES.has(label)) {
    return { suspicious: true, reason: `The model detected a "${label}". Its contents cannot be seen by the camera – inspect it manually.` };
  }
  return { suspicious: false, reason: '' };
}

export class ModelDetector {
  constructor({ minScore = MIN_SCORE, maxBoxes = MAX_BOXES } = {}) {
    this.name = `${MODEL_NAME} running in your browser`;
    this.minScore = minScore;
    this.maxBoxes = maxBoxes;
  }

  load() {
    return loadModel();
  }

  // video:    the <video> element showing the camera
  // viewport: { width, height } of the element the boxes are drawn over (used to line the boxes up)
  async detect(video, viewport) {
    if (!video || video.readyState < 2 || !video.videoWidth) return []; // no picture yet
    const { model } = await loadModel();
    const predictions = await model.detect(video, this.maxBoxes, this.minScore);
    const out = [];
    predictions.forEach((p) => {
      const box = toViewportBox(p.bbox, video, viewport);
      if (!box) return;
      const { suspicious, reason } = describe(p.class);
      out.push({
        label: p.class, // the real class name from the model
        confidence: +p.score.toFixed(2), // the real score from the model
        box, suspicious, reason, source: 'model',
      });
    });
    return out;
  }
}
