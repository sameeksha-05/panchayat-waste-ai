import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useSearchParams, Link } from 'react-router-dom';
import {
  AlertTriangle, Bell, Camera, CameraOff, FlaskConical, Flag, Server, History as HistoryIcon, Pause, Play, RefreshCw, ScanLine, Square, Video,
} from 'lucide-react';
import { useApp } from '../context/AppContext.jsx';
import useCamera from '../hooks/useCamera.js';
import { createDetector } from '../services/detector.js';
import { MODEL_NAME } from '../services/modelDetector.js';
import { Badge, EmptyState, Field, Notice, PageHeader, SimBadge } from '../components/ui.jsx';
import VerifyPanel from '../components/VerifyPanel.jsx';
import { fmtConfidence, fmtDateTime, fmtTime } from '../utils/helpers.js';

const BOX_LIFETIME_MS = 6000; // demo mode: how long a simulated box stays on screen
const FRAME_INTERVAL_MS = 250; // real mode: aim for about 4 frames per second (slower devices run slower)
const SAME_OBJECT_GAP_MS = 5000; // real mode: an object type is logged again only after it was out of view this long
const MAX_INFERENCE_ERRORS = 3; // real mode: pause the scan after this many failed frames in a row

// This page has four separate parts:
//   1. CAMERA   – useCamera() only shows the live picture. It never creates detections.
//   2. SCAN     – Start / Pause / Resume / Stop Scan records a scan session.
//   3. REAL     – (mode "model") the COCO-SSD model looks at real camera frames while a scan is running.
//   4. DEMO     – (mode "demo") Start Demo / Stop Demo runs the SIMULATED detector. Stopping clears its results.
// Boxes are only ever drawn for real model predictions (real mode) or for the simulator while it runs (demo mode).

export default function Scanner() {
  const { bags, settings, categories, alerts, sessions, finishScan, toast } = useApp();
  const [params] = useSearchParams();
  const camera = useCamera();
  const registeredId = useLocation().state?.registeredId; // set only when arriving straight from Register Bag

  const [mode, setMode] = useState(() => {
  return settings?.detectionMode === 'api' ? 'api' : 'model';
}); // 'model' = generic browser model | 'api' = your trained model on the backend | 'demo' = simulated
  const isLive = mode !== 'demo'; // both 'model' and 'api' run on real camera frames
  const [modelStatus, setModelStatus] = useState('idle'); // idle | loading | ready | error
  const [modelError, setModelError] = useState('');
  const [backend, setBackend] = useState('');
  const [apiClasses, setApiClasses] = useState([]);
  const [inferError, setInferError] = useState('');

  const [scanState, setScanState] = useState('stopped'); // stopped | running | paused
  const [noCamera, setNoCamera] = useState(false); // true = practice screen instead of the camera (demo mode only)
  const [demoActive, setDemoActive] = useState(false); // true only after the user presses Start Demo
  const [bagId, setBagId] = useState(params.get('bag') || '');
  const [detections, setDetections] = useState([]); // items recorded during this scan
  const [liveBoxes, setLiveBoxes] = useState([]); // real mode: what the model sees in the current frame
  const [selectedId, setSelectedId] = useState(null);
  const [sessionAlerts, setSessionAlerts] = useState([]);
  const [now, setNow] = useState(Date.now());
  const [lastSaved, setLastSaved] = useState(null);

  const viewportRef = useRef(null);
  const startedAtRef = useRef(null);
  const busyRef = useRef(false);
  const demoRunRef = useRef(0); // bumped on every demo stop so a late simulated result is thrown away
  const lastSeenRef = useRef({}); // real mode: when each object type was last in view
  const recordCounterRef = useRef(0);
  const aliveRef = useRef(true);
  const detector = useMemo(() => createDetector(settings, categories, mode), [settings, categories, mode]);

  const scannableBags = bags.filter((b) => b.status !== 'Contaminated' || b.id === bagId);

  useEffect(() => {
    aliveRef.current = true;
    return () => { aliveRef.current = false; };
  }, []);

  // ----- camera: open it once when the page opens (the browser only asks if it has not been allowed yet) -----
  useEffect(() => { camera.start(); }, [camera.start]); // eslint-disable-line react-hooks/exhaustive-deps

  // ----- real model: download + prepare it once (cached for the rest of the session) -----
  const prepareModel = useCallback(() => {
    setModelStatus('loading');
    setModelError('');
    detector.load()
      .then((info) => {
        if (!aliveRef.current) return;
        setBackend(info.backend);
        setApiClasses(info.classes || []);
        setModelStatus('ready');
      })
      .catch((err) => {
        if (!aliveRef.current) return;
        setModelStatus('error');
        if (mode === 'api') {
          setModelError(`${err?.message || 'Could not reach the backend.'} Then press Retry.`);
        } else {
          setModelError(
            navigator.onLine === false
              ? 'You appear to be offline. The model is downloaded once from Google’s public model storage, so connect to the internet and press Retry.'
              : `Could not load the detection model (${err?.message || 'unknown error'}). The model files are downloaded from storage.googleapis.com the first time – check your internet connection or firewall, then press Retry.`,
          );
        }
      });
  }, [detector, mode]);

  useEffect(() => {
    if (isLive && modelStatus === 'idle') prepareModel();
  }, [isLive, modelStatus, prepareModel]);

  // ----- clear everything that is "active" (boxes, list, counters). Saved records are never touched. -----
  const clearResults = useCallback(() => {
    demoRunRef.current += 1;
    lastSeenRef.current = {};
    setDemoActive(false);
    setDetections([]);
    setLiveBoxes([]);
    setSessionAlerts([]);
    setSelectedId(null);
    setInferError('');
  }, []);

  const showVideo = camera.state === 'live' && !noCamera;

  // ===== REAL DETECTION LOOP =====
  // Runs only while: real mode + a scan is running + the model is ready + the camera picture is showing.
  useEffect(() => {
    if (!isLive || scanState !== 'running' || modelStatus !== 'ready' || !showVideo) return undefined;
    let cancelled = false;
    let timer = null;
    let errors = 0;

    const tick = async () => {
      const started = performance.now();
      try {
        const rect = viewportRef.current?.getBoundingClientRect();
        const found = await detector.detect(camera.videoRef.current, rect ? { width: rect.width, height: rect.height } : undefined);
        if (cancelled) return;
        errors = 0;
        setLiveBoxes(found.map((d, i) => ({ ...d, key: `${i}-${d.label}` })));

        // Record each kind of object once while it stays in view (so the list is readable, not one row per frame).
        const t = Date.now();
        const fresh = [];
        found.forEach((d) => {
          const gap = t - (lastSeenRef.current[d.label] || 0);
          lastSeenRef.current[d.label] = t;
          if (gap > SAME_OBJECT_GAP_MS && !fresh.some((f) => f.label === d.label)) fresh.push(d);
        });
        if (fresh.length) {
          const records = fresh.map((d) => ({
            ...d, id: `mdl-${t.toString(36)}-${recordCounterRef.current++}`, seenAt: t, status: d.suspicious ? 'Pending' : 'Recognised', note: '',
          }));
          setDetections((list) => [...list, ...records]);
          const flaggedNow = records.filter((r) => r.suspicious);
          if (flaggedNow.length) {
            setSessionAlerts((a) => [
              ...flaggedNow.map((r) => ({ id: r.id, at: new Date().toISOString(), message: `Suspicious – Needs Verification: ${r.label}` })),
              ...a,
            ].slice(0, 8));
          }
        }
      } catch (err) {
        if (cancelled) return;
        errors += 1;
        if (errors >= MAX_INFERENCE_ERRORS) {
          setInferError(`Detection stopped after ${MAX_INFERENCE_ERRORS} failed frames in a row (${err?.message || 'unknown error'}). Press Resume Scan to try again.`);
          toast('Detection error – scan paused', 'error');
          setScanState('paused');
          return;
        }
      }
      if (!cancelled) timer = setTimeout(tick, Math.max(50, FRAME_INTERVAL_MS - (performance.now() - started)));
    };

    tick();
    return () => {
      cancelled = true;
      clearTimeout(timer);
      setLiveBoxes([]); // paused, stopped or left the page: never leave stale boxes on a moving camera
    };
  }, [isLive, scanState, modelStatus, showVideo, detector, camera.videoRef, toast]);

  // ===== SIMULATED DEMO (demo mode only) =====
  const runDemoStep = useCallback(async () => {
    if (busyRef.current) return;
    busyRef.current = true;
    const run = demoRunRef.current;
    try {
      const found = await detector.detect(camera.videoRef.current);
      if (run !== demoRunRef.current) return; // the demo was stopped while this step was running
      if (found.length) {
        const stamped = found.map((d) => ({ ...d, seenAt: Date.now(), status: d.suspicious ? 'Pending' : 'Recognised', note: '' }));
        setDetections((list) => [...list, ...stamped]);
        const flagged = stamped.filter((d) => d.suspicious);
        if (flagged.length) {
          setSessionAlerts((a) => [
            ...flagged.map((d) => ({ id: d.id, at: new Date().toISOString(), message: `Suspicious – Needs Verification (simulated): ${d.label}` })),
            ...a,
          ].slice(0, 8));
          if (settings.soundAlerts) { try { new Audio('data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=').play(); } catch { /* ignore */ } }
        }
      }
    } catch (err) {
      toast(`Detector error: ${err.message}`, 'error');
      setDemoActive(false);
    } finally {
      busyRef.current = false;
    }
  }, [detector, camera.videoRef, settings.soundAlerts, toast]);

  // keep the newest runDemoStep in a ref so the timer below is not restarted by unrelated re-renders
  const demoStepRef = useRef(runDemoStep);
  demoStepRef.current = runDemoStep;

  // The ONLY place simulated detections are generated: demo mode, demo running, and the scan is not paused.
  useEffect(() => {
    if (mode !== 'demo' || !demoActive || scanState === 'paused') return undefined;
    demoStepRef.current();
    const t = setInterval(() => demoStepRef.current(), settings.scanIntervalMs || 1800);
    return () => clearInterval(t);
  }, [mode, demoActive, scanState, settings.scanIntervalMs]);

  // clock tick so old simulated boxes fade out
  useEffect(() => {
    if (!demoActive) return undefined;
    const t = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(t);
  }, [demoActive]);

  const startDemo = () => {
    clearResults();
    setLastSaved(null);
    setDemoActive(true);
  };

  const stopDemo = () => {
    const unsavedFlags = detections.filter((d) => d.suspicious).length;
    if (scanState !== 'stopped' && bagId && unsavedFlags > 0
      && !window.confirm(`Stop the demo and discard ${unsavedFlags} simulated flagged item(s)?\n\nPress Cancel, then use Stop Scan to save them to ${bagId} instead.`)) {
      return;
    }
    clearResults();
    toast('Demo stopped – simulated results cleared');
  };

  // ----- mode switch -----
  const switchMode = (next) => {
    if (next === mode || scanState !== 'stopped') return;
    clearResults();
    setLastSaved(null);
    if (next !== 'demo') {
      setNoCamera(false);
      camera.start();
      setModelStatus('idle'); // check/load the chosen model again
    }
    setMode(next);
  };

  // ----- scan controls -----
  const startScan = async () => {
    setLastSaved(null);
    setInferError('');
    if (!noCamera && camera.state !== 'live') {
      const ok = await camera.start();
      if (!ok) return; // the camera panel explains why
    }
    startedAtRef.current = new Date().toISOString();
    setScanState('running');
  };

  const resumeScan = () => { setInferError(''); setScanState('running'); };

  const stopScan = () => {
    const flagged = detections.filter((d) => d.suspicious);
    const live = isLive;
    const hadResults = detections.length > 0;
    // Demo: a scan with no simulated detections has nothing to attach to a bag, so it is kept as a practice record only.
    // Real: the scan is attached to the bag, but a generic model can never prove a bag is clean (verifyIfClean: false).
    const attach = live ? true : hadResults;
    const session = finishScan({
      bagId: attach ? (bagId || null) : null, startedAt: startedAtRef.current, detections, flagged, verifyIfClean: !live,
      mode: live ? (mode === 'api' ? 'live trained model (backend)' : `live model (${MODEL_NAME})`) : hadResults ? `simulated demo (${noCamera ? 'no camera' : 'camera preview'})` : 'camera preview only (nothing detected)',
    });
    setScanState('stopped');
    clearResults(); // the camera stays on, so the live preview keeps working
    setLastSaved({ session, flagged: flagged.length, bagId: attach ? bagId : '', live, hadResults });
    toast(attach && bagId ? `Scan saved to ${bagId}` : 'Scan saved to history');
  };

  // A worker can flag anything the camera cannot judge (wrapped, opaque or hidden items) for a hand check.
  const flagManually = () => {
    const rec = {
      id: `man-${Date.now().toString(36)}-${recordCounterRef.current++}`,
      label: 'Wrapped / opaque item (flagged by worker)',
      confidence: null, box: null, suspicious: true, source: 'manual',
      reason: 'Flagged by the worker: the contents cannot be seen by the camera. Open it and inspect it by hand.',
      seenAt: Date.now(), status: 'Pending', note: '',
    };
    setDetections((list) => [...list, rec]);
    setSessionAlerts((a) => [{ id: rec.id, at: new Date().toISOString(), message: 'Worker flagged an item for manual inspection' }, ...a].slice(0, 8));
    setSelectedId(rec.id);
  };

  // ----- camera controls -----
  const toggleCamera = async () => {
    if (camera.state === 'live') {
      clearResults();
      camera.stop();
    } else {
      await camera.start();
    }
  };
  const usePracticeScreen = () => { clearResults(); setMode('demo'); setNoCamera(true); camera.stop(); };
  const useCameraAgain = () => { clearResults(); setNoCamera(false); camera.start(); };

  // ----- verification inside the scanner -----
  const decide = (item, status, note) => {
    setDetections((list) => list.map((d) => (d.id === item.id ? { ...d, status, note } : d)));
    if (status === 'Contaminated') {
      setSessionAlerts((a) => [{ id: `c-${item.id}`, at: new Date().toISOString(), message: `Contamination confirmed: ${item.label}` }, ...a].slice(0, 8));
    }
  };

  const flagged = detections.filter((d) => d.suspicious);
  const pending = flagged.filter((d) => d.status === 'Pending').length;
  // Boxes to draw: real mode = the model's current frame; demo mode = simulated boxes while the demo runs.
  const boxes = isLive
    ? liveBoxes
    : (demoActive ? detections.filter((d) => d.box && (now - d.seenAt < BOX_LIFETIME_MS || d.id === selectedId)) : []);
  const activeCount = isLive ? liveBoxes.length : detections.filter((d) => d.box).length;
  const selected = detections.find((d) => d.id === selectedId);
  const recentAlerts = [...sessionAlerts, ...alerts.slice(0, 4)].slice(0, 6);
  const camProblem = ['denied', 'notfound', 'busy', 'insecure', 'unsupported', 'error'].includes(camera.state);
  const viewportReady = showVideo || noCamera;
  const modelReady = modelStatus === 'ready';
  const sourceText = (d) => (d.source === 'simulated' ? 'simulated' : d.source === 'manual' ? 'worker flag' : d.source === 'api' ? 'trained model' : 'live model');

  return (
    <>
      <PageHeader title="Live Waste Scanner" subtitle="The camera shows the real picture. Boxes are drawn only for real model predictions, or for the labelled simulated demo.">
        {mode === 'model' && <Badge tone="teal">Real detection · {MODEL_NAME} · generic objects</Badge>}
        {mode === 'api' && <Badge tone="green">Your trained model · running on the backend</Badge>}
        {mode === 'demo' && <SimBadge label="Simulated demo – not real detection" />}
      </PageHeader>

      {registeredId && registeredId === bagId && scanState === 'stopped' && !lastSaved && (
        <div style={{ marginBottom: 14 }}>
          <Notice type="success"><b>{registeredId} registered.</b> Write this ID on the bag, then press <b>Start Scan</b>.</Notice>
        </div>
      )}

      {mode === 'model' && (
        <Notice type="info">
          <b>Generic detection (runs in your browser, no data leaves your device).</b> This model is a general object detector trained on 80 everyday classes
          such as bottle, cup, banana or handbag. It was <b>not trained on waste</b>, so it is poor at waste items, and a camera cannot see inside paper or opaque bags.
          Red boxes mean a rule fired (food item, or a closed bag whose contents are hidden) or a worker flagged an item – <b>always check these by hand</b>.
          For waste, use <b>Trained model (server)</b>.
        </Notice>
      )}
      {mode === 'api' && (
        <Notice type="info">
          <b>Your trained model (runs on the Python backend on this computer).</b> It can only recognise the classes it was trained on
          {apiClasses.length > 0 && <> (<b>{apiClasses.join(', ')}</b>)</>}, and its accuracy depends on your training photos. A camera cannot see inside paper or opaque bags,
          so red boxes are always <b>“please check by hand”</b>, never proof. Keep the backend window open while scanning.
        </Notice>
      )}
      {mode === 'demo' && (
        <Notice type="warn">
          <b>Simulated demo mode.</b> Boxes appear only after you press <b>Start Demo</b>, and they are random, clearly labelled <b>simulated</b> examples – nothing in the
          camera picture is analysed. Switch to a real mode to analyse the camera.
        </Notice>
      )}

      <div className="scanner-layout" style={{ marginTop: 18 }}>
        {/* ---------- left: viewport + controls ---------- */}
        <div>
          <div className="mode-switch">
            <span className="label">Detection mode</span>
            <button className={`btn sm ${mode === 'model' ? '' : 'secondary'}`} onClick={() => switchMode('model')} disabled={scanState !== 'stopped'} aria-pressed={mode === 'model'}>
              <ScanLine size={14} /> Generic (browser)
            </button>
            <button className={`btn sm ${mode === 'api' ? '' : 'secondary'}`} onClick={() => switchMode('api')} disabled={scanState !== 'stopped'} aria-pressed={mode === 'api'}>
              <Server size={14} /> Trained model (server)
            </button>
            <button className={`btn sm ${mode === 'demo' ? '' : 'secondary'}`} onClick={() => switchMode('demo')} disabled={scanState !== 'stopped'} aria-pressed={mode === 'demo'}>
              <FlaskConical size={14} /> Simulated demo
            </button>
            {isLive && modelStatus === 'loading' && <Badge tone="teal">{mode === 'api' ? 'Connecting to backend…' : 'Loading model… (first time only)'}</Badge>}
            {isLive && modelReady && (
              <Badge tone="green">
                {mode === 'api' ? `Backend ready · ${apiClasses.length} classes` : `Model ready · ${backend === 'webgl' ? 'GPU (WebGL)' : backend === 'cpu' ? 'CPU (slower)' : backend}`}
              </Badge>
            )}
            {isLive && modelStatus === 'error' && (
              <>
                <Badge tone="amber">{mode === 'api' ? 'Backend not reachable' : 'Model not loaded'}</Badge>
                <button className="btn secondary sm" onClick={prepareModel}><RefreshCw size={13} /> Retry</button>
              </>
            )}
          </div>

          <div className="viewport" aria-label="Camera viewport" ref={viewportRef}>
            <video ref={camera.videoRef} playsInline muted style={{ display: showVideo ? 'block' : 'none' }} />

            {!showVideo && (
              <div className="placeholder">
                {camProblem && !noCamera ? <CameraOff size={44} /> : <Camera size={44} />}
                {noCamera ? (
                  <>
                    <h3>Practice screen (no camera)</h3>
                    <p>Press <b>Start Demo</b> to see simulated detections on this screen.</p>
                  </>
                ) : camera.state === 'requesting' ? (
                  <><h3>Waiting for camera permission…</h3><p>Choose “Allow” in your browser.</p></>
                ) : camProblem ? (
                  <>
                    <h3>Camera unavailable</h3>
                    <p>{camera.message}</p>
                    <button className="btn secondary sm" onClick={() => camera.start()}><RefreshCw size={14} /> Try camera again</button>
                  </>
                ) : (
                  <><h3>Camera is off</h3><p>Press <b>Turn camera on</b> to see the live feed.</p></>
                )}
              </div>
            )}

            {(scanState !== 'stopped' || demoActive) && (
              <div className="hud">
                {scanState !== 'stopped' && (
                  <span className="pill"><span className={`dot ${scanState === 'paused' ? 'paused' : 'rec'}`} /> {scanState === 'running' ? 'SCANNING' : 'PAUSED'}</span>
                )}
                {isLive ? (
                  <>
                    <span className="pill" style={{ background: 'rgba(63, 138, 130, 0.92)' }}>{mode === 'api' ? 'LIVE · TRAINED MODEL' : `LIVE MODEL · ${MODEL_NAME.split(' ')[0]}`}</span>
                    <span className="pill red"><AlertTriangle size={13} /> {flagged.length} flagged for checking</span>
                  </>
                ) : demoActive ? (
                  <>
                    <span className="pill" style={{ background: 'rgba(183, 121, 31, 0.9)' }}>SIMULATED DEMO</span>
                    <span className="pill red"><AlertTriangle size={13} /> {flagged.length} suspicious (simulated)</span>
                  </>
                ) : (
                  <span className="pill">DEMO MODE · simulation is off</span>
                )}
              </div>
            )}
            {scanState === 'running' && ((isLive && modelReady) || (mode === 'demo' && demoActive)) && <div className="scanline" />}

            <div className="overlay">
              {boxes.map((d) => (
                <div
                  key={d.key || d.id}
                  className={`det-box ${d.source === 'model' || d.source === 'api' ? 'live' : ''} ${d.suspicious ? 'suspicious' : ''} ${d.box.x > 0.45 ? 'flip' : ''} ${d.box.y < 0.07 ? 'tagin' : ''} ${d.id === selectedId ? 'selected' : ''}`}
                  style={{ left: `${d.box.x * 100}%`, top: `${d.box.y * 100}%`, width: `${d.box.w * 100}%`, height: `${d.box.h * 100}%` }}
                >
                  <span className="tag">
                    {d.suspicious ? 'Suspicious — Needs Verification' : `${d.label} ${Math.round(d.confidence * 100)}%${d.source === 'simulated' ? ' · SIMULATED' : ''}`}
                  </span>
                  {d.suspicious && <span className="sub">{d.label} {Math.round(d.confidence * 100)}%{d.source === 'simulated' ? ' · SIMULATED' : ''}</span>}
                </div>
              ))}
            </div>
          </div>

          <div className="controls">
            {/* scan session */}
            {scanState === 'stopped' && (
              <button className="btn lg" onClick={startScan} disabled={camera.state === 'requesting' || (isLive && !modelReady)}>
                <Play size={18} /> Start Scan
              </button>
            )}
            {scanState === 'running' && <button className="btn amber lg" onClick={() => setScanState('paused')}><Pause size={18} /> Pause</button>}
            {scanState === 'paused' && <button className="btn teal lg" onClick={resumeScan}><Play size={18} /> Resume Scan</button>}
            {scanState !== 'stopped' && <button className="btn secondary lg" onClick={stopScan}><Square size={18} /> Stop Scan</button>}

            {/* worker flag: for anything the camera cannot judge */}
            {scanState !== 'stopped' && (
              <button className="btn secondary lg" onClick={flagManually}><Flag size={18} /> Flag item for manual check</button>
            )}

            {/* simulated demo (demo mode only) */}
            {mode === 'demo' && (!demoActive ? (
              <button className="btn teal lg" onClick={startDemo} disabled={!viewportReady}>
                <FlaskConical size={18} /> Start Demo
              </button>
            ) : (
              <button className="btn secondary lg" onClick={stopDemo}><Square size={18} /> Stop Demo</button>
            ))}

            {/* camera source */}
            {scanState === 'stopped' && !noCamera && (
              <button className="btn secondary lg" onClick={toggleCamera} disabled={camera.state === 'requesting'}>
                {camera.state === 'live' ? <><CameraOff size={18} /> Turn camera off</> : <><Camera size={18} /> Turn camera on</>}
              </button>
            )}
            {scanState === 'stopped' && mode === 'demo' && !noCamera && (
              <button className="btn ghost lg" onClick={usePracticeScreen}><Video size={18} /> Use practice screen (no camera)</button>
            )}
            {scanState === 'stopped' && noCamera && (
              <button className="btn secondary lg" onClick={useCameraAgain}><Camera size={18} /> Use real camera</button>
            )}
          </div>
          <p className="small muted" style={{ marginTop: 10 }}>
            {isLive
              ? <>Press <b>Start Scan</b> and move the camera slowly across the waste. Boxes follow what the model really sees; <b>Pause</b> clears them.
                Use <b>Flag item for manual check</b> for wrapped or opaque items. <b>Stop Scan</b> saves the scan and any flagged items to the selected bag.</>
              : <><b>Start Demo</b> shows simulated detections only while it runs. <b>Stop Demo</b> clears them from the screen.
                Press <b>Stop Scan</b> to save the scan, and any flagged items, to the selected bag.</>}
          </p>

          {isLive && modelStatus === 'error' && (
            <div style={{ marginTop: 14 }}>
              <Notice type="error"><b>Model problem:</b> {modelError} You can still try the workflow with <b>Simulated demo</b>.</Notice>
            </div>
          )}

          {inferError && (
            <div style={{ marginTop: 14 }}>
              <Notice type="error"><b>Detection error:</b> {inferError}</Notice>
            </div>
          )}

          {camProblem && !noCamera && (
            <div style={{ marginTop: 14 }}>
              <Notice type="error">
                <b>Camera problem:</b> {camera.message} {mode === 'demo' ? <>You can still try the workflow with <b>Use practice screen (no camera)</b>.</> : <>Real detection needs a working camera.</>}
              </Notice>
            </div>
          )}

          {lastSaved && (
            <div style={{ marginTop: 14 }}>
              <Notice type="success">
                Scan finished: {lastSaved.session.detections} {lastSaved.live ? 'objects logged' : 'simulated detections'}, {lastSaved.flagged} flagged.{' '}
                {lastSaved.bagId
                  ? <>Saved to <Link to={`/app/bags/${lastSaved.bagId}`}><b>{lastSaved.bagId}</b></Link>. Review flagged items on the <Link to="/app/results"><b>Scan Results</b></Link> page.
                    {lastSaved.live && ' The bag is marked Scanned, not Verified: a generic model cannot prove what is inside a bag.'}</>
                  : lastSaved.live
                    ? 'No bag was selected, so this was saved as a practice scan only.'
                    : lastSaved.hadResults
                      ? 'No bag was selected, so this was saved as a practice scan only.'
                      : 'Nothing was detected (no demo was run), so the scan was saved as a practice record and no bag was changed.'}
              </Notice>
            </div>
          )}
        </div>

        {/* ---------- right: counters, bag, panels ---------- */}
        <div className="stack">
          <div className="card">
            <div className="counter">
              <div className="big" aria-live="polite">{flagged.length}</div>
              <div>
                <div style={{ fontWeight: 700 }}>Suspicious items{mode === 'demo' && demoActive ? ' (simulated)' : ''}</div>
                <div className="small muted">
                  {pending} awaiting verification · {activeCount} {isLive ? 'in view now' : 'active detections'}
                  {isLive && <> · {detections.length} logged this scan</>}
                </div>
              </div>
            </div>
            <div style={{ marginTop: 16 }}>
              <Field label="Scanning which bag?">
                <select className="select" value={bagId} onChange={(e) => setBagId(e.target.value)} disabled={scanState !== 'stopped'}>
                  <option value="">No bag (practice scan)</option>
                  {scannableBags.map((b) => <option key={b.id} value={b.id}>{b.id} – {b.location}</option>)}
                </select>
              </Field>
              <p className="small muted">Link the scan to a bag so flagged items appear in its history. <Link to="/app/bags/new"><b>Register a new bag</b></Link></p>
            </div>
          </div>

          <div className="card">
            <div className="card-head"><h3>Detected objects</h3><span className="small muted">{detections.length}</span></div>
            {detections.length === 0 ? (
              <EmptyState
                icon={ScanLine}
                title="No active detections"
                text={isLive
                  ? (scanState === 'running' ? 'Looking… move the camera across the waste. Only objects the model really recognises will appear.' : 'Press Start Scan to begin real detection.')
                  : (demoActive ? 'The demo is running… simulated detections will appear here.' : 'Nothing is detected in demo mode until you press Start Demo.')}
              />
            ) : (
              <div className="det-list">
                {[...detections].reverse().map((d) => (
                  <button key={d.id} className={`det-row ${d.suspicious ? 'suspicious' : ''} ${d.id === selectedId ? 'selected' : ''}`} onClick={() => d.suspicious && setSelectedId(d.id)} style={{ cursor: d.suspicious ? 'pointer' : 'default' }}>
                    <span className={`swatch ${d.suspicious ? 'red' : 'teal'}`} />
                    <span style={{ flex: 1 }}>
                      <div style={{ fontWeight: 600, fontSize: 14 }}>{d.label}</div>
                      <div className="small muted">{fmtTime(new Date(d.seenAt).toISOString())} · {fmtConfidence(d.confidence)} · {sourceText(d)}</div>
                    </span>
                    <Badge tone={d.status === 'Pending' ? 'danger' : d.status === 'Recognised' ? 'teal' : undefined} status={d.status}>
                      {d.status === 'Pending' ? 'Needs verification' : d.status}
                    </Badge>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="grid cols-3" style={{ marginTop: 18 }}>
        <div className="card">
          <div className="card-head"><h3>Inspect flagged item</h3></div>
          <VerifyPanel item={selected && selected.suspicious ? selected : null} onDecide={decide} onClose={() => setSelectedId(null)} />
        </div>

        <div className="card">
          <div className="card-head"><h3><Bell size={15} style={{ verticalAlign: -2 }} /> Recent alerts</h3></div>
          {recentAlerts.length === 0 ? <p className="muted small">No alerts yet.</p> : (
            <div className="stack" style={{ gap: 10 }}>
              {recentAlerts.map((a) => (
                <div key={a.id} className="small">
                  <div>{a.message}</div>
                  <div className="muted">{fmtDateTime(a.at)}</div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="card">
          <div className="card-head"><h3><HistoryIcon size={15} style={{ verticalAlign: -2 }} /> Scan history</h3></div>
          {sessions.length === 0 ? <p className="muted small">No scans recorded yet.</p> : (
            <div className="stack" style={{ gap: 10 }}>
              {sessions.slice(0, 5).map((s) => (
                <div key={s.id} className="small">
                  <div className="row" style={{ justifyContent: 'space-between' }}>
                    <b>{s.bagId || 'Practice scan'}</b>
                    <Badge tone={s.suspicious ? 'danger' : 'green'}>{s.suspicious} flagged</Badge>
                  </div>
                  <div className="muted">{fmtDateTime(s.startedAt)} · {s.detections} detections</div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </>
  );
}
