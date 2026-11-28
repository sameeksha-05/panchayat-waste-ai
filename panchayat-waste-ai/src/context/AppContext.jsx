import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { load, save, clearAll } from '../services/storage.js';
import {
  DEFAULT_CATEGORIES, DEFAULT_SETTINGS, SEED_ALERTS, SEED_BAGS, SEED_INSPECTIONS,
  SEED_ITEMS, SEED_ROUNDS, SEED_SCAN_SESSIONS,
} from '../data/seed.js';

// One central store for the whole demo. Every page reads from here and calls the
// action functions below. Each collection is saved to localStorage whenever it changes.
// In Stage 2 these actions will call the FastAPI backend instead.

const AppContext = createContext(null);
export const useApp = () => useContext(AppContext);

const nowIso = () => new Date().toISOString();

function usePersisted(key, seed) {
  const [value, setValue] = useState(() => load(key, seed));
  useEffect(() => { save(key, value); }, [key, value]);
  return [value, setValue];
}

// Work out a bag's overall status from its flagged items.
function deriveBagStatus(bag, items) {
  const mine = items.filter((i) => i.bagId === bag.id);
  if (mine.length === 0) return bag.status;
  if (mine.some((i) => i.status === 'Contaminated')) return 'Contaminated';
  if (mine.some((i) => i.status === 'Pending')) return 'Scanned';
  if (mine.some((i) => i.status === 'Unresolved')) return 'Unresolved';
  return 'Verified';
}

export function AppProvider({ children }) {
  const [user, setUser] = usePersisted('user', null);
  const [bags, setBags] = usePersisted('bags', SEED_BAGS);
  const [items, setItems] = usePersisted('items', SEED_ITEMS);
  const [rounds, setRounds] = usePersisted('rounds', SEED_ROUNDS);
  const [inspections, setInspections] = usePersisted('inspections', SEED_INSPECTIONS);
  const [alerts, setAlerts] = usePersisted('alerts', SEED_ALERTS);
  const [sessions, setSessions] = usePersisted('sessions', SEED_SCAN_SESSIONS);
  const [categories, setCategories] = usePersisted('categories', DEFAULT_CATEGORIES);
  const [settings, setSettings] = usePersisted('settings', DEFAULT_SETTINGS);
  const [toasts, setToasts] = useState([]);

  // ---------- toasts ----------
  const toast = useCallback((message, type = 'success') => {
    const id = Math.random().toString(36).slice(2);
    setToasts((t) => [...t, { id, message, type }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3500);
  }, []);
  const dismissToast = useCallback((id) => setToasts((t) => t.filter((x) => x.id !== id)), []);

  // ---------- auth ----------
  const login = useCallback((role, name) => {
    setUser({ role, name: name || (role === 'admin' ? 'Admin Officer' : settings.workerName) });
  }, [setUser, settings.workerName]);
  const logout = useCallback(() => setUser(null), [setUser]);

  // ---------- alerts ----------
  const addAlert = useCallback((message, level = 'info', bagId = null) => {
    setAlerts((a) => [{ id: `ALT-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`, at: nowIso(), level, message, bagId }, ...a].slice(0, 100));
  }, [setAlerts]);

  // ---------- bags ----------
  const nextBagId = useCallback(() => {
    const max = bags.reduce((m, b) => Math.max(m, parseInt(b.id.replace('BAG-', ''), 10) || 0), 0);
    return `BAG-${String(max + 1).padStart(4, '0')}`;
  }, [bags]);

  const registerBag = useCallback(({ location, round, weightKg, notes }) => {
    const id = nextBagId();
    const at = nowIso();
    const bag = {
      id, round, location, status: 'Registered', storage: 'Not Stored', suspiciousCount: 0,
      weightKg: Number(weightKg) || 0, notes: notes || '', registeredAt: at, registeredBy: user?.name || 'Worker',
      events: [{ at, type: 'Registered', by: user?.name || 'Worker', note: `Collected at ${location}` }],
    };
    setBags((b) => [bag, ...b]);
    return bag;
  }, [nextBagId, setBags, user]);

  const updateBagEvents = useCallback((bagId, patch, event) => {
    setBags((list) => list.map((b) => (b.id === bagId
      ? { ...b, ...patch, events: event ? [...b.events, { at: nowIso(), by: user?.name || 'Worker', ...event }] : b.events }
      : b)));
  }, [setBags, user]);

  // ---------- scanning ----------
  // Called when a scan session ends. `flagged` = suspicious detections the worker kept.
  // `verifyIfClean`: the simulator may mark a bag Verified when nothing was flagged (demo only). A real model
  // that saw no flagged items proves nothing about what is inside bags, so those scans leave the bag as 'Scanned'.
  const finishScan = useCallback(({ bagId, startedAt, detections, flagged, mode, verifyIfClean = true }) => {
    const endedAt = nowIso();
    const simulated = String(mode || '').startsWith('simulated');
    const session = {
      id: `SCN-${Date.now().toString(36).toUpperCase()}`, bagId: bagId || null, startedAt, endedAt,
      detections: detections.length, suspicious: flagged.length, mode,
    };
    setSessions((s) => [session, ...s].slice(0, 100));

    if (bagId) {
      // Flagged detections keep whatever decision the worker already made during the scan.
      const newItems = flagged.map((d, i) => ({
        id: `ITM-${Date.now().toString(36).toUpperCase()}${i}`, bagId, label: d.label, reason: d.reason,
        confidence: d.confidence, status: d.status || 'Pending', source: d.source, createdAt: nowIso(),
        resolvedAt: d.status && d.status !== 'Pending' ? nowIso() : null, note: d.note || '',
      }));
      const nextItems = [...newItems, ...items];
      setItems(nextItems);
      setBags((list) => list.map((b) => {
        if (b.id !== bagId) return b;
        const withCount = { ...b, suspiciousCount: b.suspiciousCount + newItems.length };
        const hasItems = nextItems.some((i) => i.bagId === bagId);
        return {
          ...withCount,
          status: hasItems ? deriveBagStatus(withCount, nextItems) : (['Registered', 'Scanned'].includes(b.status) ? (verifyIfClean ? 'Verified' : 'Scanned') : b.status),
          events: [...b.events, {
            at: nowIso(), type: 'Scanned', by: user?.name || 'Worker',
            note: simulated
              ? `Demo scan – ${detections.length} detections, ${newItems.length} flagged (simulated)`
              : `Live scan (${mode}) – ${detections.length} objects logged, ${newItems.length} flagged for manual inspection`,
          }],
        };
      }));
      const pending = newItems.filter((i) => i.status === 'Pending').length;
      if (newItems.length) addAlert(`${newItems.length} suspicious item(s) flagged in ${bagId}${pending ? `, ${pending} awaiting verification` : ''}${simulated ? ' (simulated detection)' : ''}`, pending ? 'warning' : 'info', bagId);
      if (newItems.some((i) => i.status === 'Contaminated')) addAlert(`Contamination confirmed in ${bagId} during scan`, 'danger', bagId);
    }
    return session;
  }, [items, setSessions, setItems, setBags, addAlert, user]);

  // ---------- verification ----------
  const resolveItem = useCallback((itemId, status, note = '') => {
    const target = items.find((i) => i.id === itemId);
    if (!target) return;
    // Build the new items list from the current state (no side effects inside setState updaters).
    const nextItems = items.map((i) => (i.id === itemId
      ? { ...i, status, note, resolvedAt: status === 'Pending' ? null : nowIso() }
      : i));
    setItems(nextItems);
    // Recompute the bag status from the updated items and log the event in its history.
    setBags((bagList) => bagList.map((b) => (b.id === target.bagId
      ? {
        ...b,
        status: deriveBagStatus(b, nextItems),
        events: [...b.events, { at: nowIso(), type: status === 'Pending' ? 'Reopened' : status, by: user?.name || 'Worker', note: note || `Item ${itemId} marked ${status}` }],
      }
      : b)));
    if (status === 'Contaminated') addAlert(`Contamination confirmed in ${target.bagId} (${itemId})`, 'danger', target.bagId);
    if (status === 'Unresolved') addAlert(`Item ${itemId} in ${target.bagId} left unresolved – supervisor review needed`, 'info', target.bagId);
  }, [items, setItems, setBags, addAlert, user]);

  // ---------- rounds ----------
  const addRound = useCallback((r) => {
    const id = `R-${r.date.slice(0, 7)}-${Math.random().toString(36).slice(2, 5).toUpperCase()}`;
    setRounds((list) => [{ id, status: 'Planned', ...r }, ...list]);
    return id;
  }, [setRounds]);
  const updateRound = useCallback((id, patch) => setRounds((l) => l.map((r) => (r.id === id ? { ...r, ...patch } : r))), [setRounds]);
  const deleteRound = useCallback((id) => setRounds((l) => l.filter((r) => r.id !== id)), [setRounds]);

  // ---------- storage ----------
  const storeBag = useCallback((bagId, bay) => {
    updateBagEvents(bagId, { storage: 'In Storage' }, { type: 'Stored', note: `Placed in ${bay}` });
  }, [updateBagEvents]);

  const addInspection = useCallback(({ bagId, bay, inspector, result, note }) => {
    const insp = { id: `INS-${Date.now().toString(36).toUpperCase()}`, bagId, bay, inspector, result, note, at: nowIso() };
    setInspections((l) => [insp, ...l]);
    setBags((list) => list.map((b) => {
      if (b.id !== bagId) return b;
      const status = result === 'Contaminated' ? 'Contaminated' : result === 'Needs Review' && b.status !== 'Contaminated' ? 'Unresolved' : b.status;
      return {
        ...b, storage: 'Inspected', status,
        events: [...b.events, { at: nowIso(), type: 'Storage Inspected', by: inspector, note: `${result}${note ? ' – ' + note : ''}` }],
      };
    }));
    if (result === 'Contaminated') addAlert(`Storage inspection found contamination in ${bagId}`, 'danger', bagId);
    return insp;
  }, [setInspections, setBags, addAlert]);

  // ---------- categories ----------
  const addCategory = useCallback((c) => setCategories((l) => [...l, { id: `cat-${Date.now().toString(36)}`, ...c }]), [setCategories]);
  const updateCategory = useCallback((id, patch) => setCategories((l) => l.map((c) => (c.id === id ? { ...c, ...patch } : c))), [setCategories]);
  const deleteCategory = useCallback((id) => setCategories((l) => l.filter((c) => c.id !== id)), [setCategories]);

  // ---------- demo data ----------
  const resetDemo = useCallback(() => {
    clearAll();
    setBags(SEED_BAGS); setItems(SEED_ITEMS); setRounds(SEED_ROUNDS); setInspections(SEED_INSPECTIONS);
    setAlerts(SEED_ALERTS); setSessions(SEED_SCAN_SESSIONS); setCategories(DEFAULT_CATEGORIES); setSettings(DEFAULT_SETTINGS);
  }, [setBags, setItems, setRounds, setInspections, setAlerts, setSessions, setCategories, setSettings]);

  // ---------- derived statistics (recomputed whenever records change) ----------
  const stats = useMemo(() => {
    const scanned = bags.filter((b) => b.status !== 'Registered');
    return {
      totalBags: bags.length,
      scannedBags: scanned.length,
      verifiedBags: bags.filter((b) => b.status === 'Verified').length,
      contaminatedBags: bags.filter((b) => b.status === 'Contaminated').length,
      contaminationIncidents: items.filter((i) => i.status === 'Contaminated').length,
      suspiciousCases: items.length,
      pendingCases: items.filter((i) => i.status === 'Pending').length,
      unresolvedCases: items.filter((i) => i.status === 'Unresolved').length + bags.filter((b) => b.status === 'Unresolved' && !items.some((i) => i.bagId === b.id)).length,
    };
  }, [bags, items]);

  const value = {
    user, login, logout,
    bags, items, rounds, inspections, alerts, sessions, categories, settings, setSettings,
    registerBag, nextBagId, finishScan, resolveItem, addAlert,
    addRound, updateRound, deleteRound, storeBag, addInspection,
    addCategory, updateCategory, deleteCategory,
    resetDemo, stats, toasts, toast, dismissToast,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}
