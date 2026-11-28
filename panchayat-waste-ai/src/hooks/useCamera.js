import { useCallback, useEffect, useRef, useState } from 'react';

// Handles the browser camera (getUserMedia) and every error case we can reasonably show.
// state: 'idle' | 'requesting' | 'live' | 'denied' | 'notfound' | 'busy' | 'insecure' | 'unsupported' | 'error'
export default function useCamera() {
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const [state, setState] = useState('idle');
  const [message, setMessage] = useState('');
  const pendingRef = useRef(null); // a permission request that is still in flight
  const mountedRef = useRef(true);

  const stop = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) videoRef.current.srcObject = null;
    setState('idle');
  }, []);

  const start = useCallback(() => {
    // Never ask twice: reuse a live stream or a request that is already waiting for the user.
    if (streamRef.current) return Promise.resolve(true);
    if (pendingRef.current) return pendingRef.current;
    pendingRef.current = openCamera().finally(() => { pendingRef.current = null; });
    return pendingRef.current;
  }, []);

  const openCamera = useCallback(async () => {
    if (!window.isSecureContext) {
      setState('insecure');
      setMessage('Camera access needs HTTPS or localhost. Open the app at http://localhost:5173.');
      return false;
    }
    if (!navigator.mediaDevices?.getUserMedia) {
      setState('unsupported');
      setMessage('This browser does not support camera access.');
      return false;
    }
    setState('requesting');
    setMessage('');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false,
      });
      if (!mountedRef.current) { // the page was closed while the browser prompt was open
        stream.getTracks().forEach((t) => t.stop());
        return false;
      }
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => {});
      }
      setState('live');
      return true;
    } catch (err) {
      switch (err?.name) {
        case 'NotAllowedError':
        case 'SecurityError':
          setState('denied');
          setMessage('Camera permission was denied. Allow camera access in the browser address bar, then try again.');
          break;
        case 'NotFoundError':
        case 'OverconstrainedError':
          setState('notfound');
          setMessage('No camera was found on this device.');
          break;
        case 'NotReadableError':
        case 'AbortError':
          setState('busy');
          setMessage('The camera is in use by another app or tab. Close it and try again.');
          break;
        default:
          setState('error');
          setMessage(err?.message || 'Could not start the camera.');
      }
      return false;
    }
  }, []);

  // Always release the camera when leaving the page.
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (streamRef.current) streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    };
  }, []);

  return { videoRef, state, message, start, stop };
}
