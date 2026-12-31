// Realistic sample data for the demo. Everything here is FAKE demo data.
// When a backend exists, these arrays are replaced by API responses (see services/api.js).

export const DEFAULT_CATEGORIES = [
  { id: 'cat-paper', name: 'Paper & Cardboard', accepted: true, color: '#2f7d5b', description: 'Clean dry paper, newspapers, cardboard boxes.' },
  { id: 'cat-plastic', name: 'Plastic', accepted: true, color: '#3b8ea5', description: 'Bottles, containers, wrappers (dry and clean).' },
  { id: 'cat-metal', name: 'Metal', accepted: true, color: '#6b7f8c', description: 'Tins, cans, metal lids.' },
  { id: 'cat-glass', name: 'Glass', accepted: true, color: '#5aa9a0', description: 'Bottles and jars (unbroken preferred).' },
  { id: 'cat-cloth', name: 'Cloth & Textile', accepted: true, color: '#8a7f5a', description: 'Clean cloth scraps and old garments.' },
  { id: 'cat-wrapped', name: 'Wrapped / Opaque Item', accepted: false, color: '#b8860b', description: 'Item wrapped in paper or opaque material. Contents cannot be seen by camera – needs manual check.' },
  { id: 'cat-sanitary', name: 'Possible Sanitary Item', accepted: false, color: '#c0392b', description: 'Visually resembles a sanitary product. Must be verified by a person.' },
  { id: 'cat-wet', name: 'Wet / Food Waste', accepted: false, color: '#a0522d', description: 'Wet or organic waste that does not belong in dry waste.' },
];

export const DEFAULT_SETTINGS = {
  workerName: 'Enter Name',
  suspicionThreshold: 0.55,
  scanIntervalMs: 1800,
  detectionMode: 'simulated', // 'simulated' | 'api' (future)
  apiUrl: import.meta.env.VITE_API_URL || 'http://localhost:8000',
  soundAlerts: false,
};

export const SEED_ROUNDS = [
  { id: 'R-2026-10-A', name: 'Morning Round – Ward 1 to 3', date: '2026-10-19', worker: 'Ravi Kumar', status: 'Completed', wards: 'Ward 1, 2, 3' },
  { id: 'R-2026-10-B', name: 'Afternoon Round – Ward 4 to 6', date: '2026-10-19', worker: 'Lakshmi Devi', status: 'Completed', wards: 'Ward 4, 5, 6' },
  { id: 'R-2026-10-C', name: 'Morning Round – Ward 7 to 9', date: '2026-10-20', worker: 'Ravi Kumar', status: 'In Progress', wards: 'Ward 7, 8, 9' },
  { id: 'R-2026-10-D', name: 'Market Area Round', date: '2026-10-21', worker: 'Suresh Naik', status: 'Planned', wards: 'Market, Bus Stand' },
];

export const LOCATIONS = [
  'Ward 1 – Temple Road', 'Ward 2 – School Lane', 'Ward 3 – Panchayat Office Street',
  'Ward 4 – Lake View Colony', 'Ward 5 – Market Road', 'Ward 6 – Old Bus Stand',
  'Ward 7 – Rose Garden Layout', 'Ward 8 – Canal Side', 'Ward 9 – Hill Road',
];

const WORKERS = ['Ravi Kumar', 'Lakshmi Devi', 'Suresh Naik'];

// status: Registered | Scanned | Verified | Contaminated | Unresolved
// storage: Not Stored | In Storage | Inspected
function bag(n, round, loc, status, stor, suspicious, daysAgo, extraEvents = []) {
  const d = new Date('2026-10-20T09:00:00');
  d.setDate(d.getDate() - daysAgo);
  const t = (mins) => new Date(d.getTime() + mins * 60000).toISOString();
  const id = `BAG-${String(n).padStart(4, '0')}`;
  const events = [{ at: t(0), type: 'Registered', by: WORKERS[n % 3], note: `Collected at ${loc}` }];
  if (status !== 'Registered') events.push({ at: t(12), type: 'Scanned', by: WORKERS[n % 3], note: `Demo scan – ${suspicious} suspicious item(s) flagged (simulated)` });
  events.push(...extraEvents.map((e, i) => ({ at: t(30 + i * 25), ...e })));
  return {
    id, round, location: loc, status, storage: stor, suspiciousCount: suspicious,
    weightKg: Math.round((2 + ((n * 7) % 9) + ((n * 3) % 10) / 10) * 10) / 10,
    registeredAt: t(0), registeredBy: WORKERS[n % 3], notes: '', events,
  };
}

export const SEED_BAGS = [
  bag(1, 'R-2026-10-A', LOCATIONS[0], 'Verified', 'Inspected', 0, 6, [{ type: 'Verified', by: 'Ravi Kumar', note: 'No issues found' }, { type: 'Stored', by: 'Ravi Kumar', note: 'Placed in storage bay 1' }, { type: 'Storage Inspected', by: 'Lakshmi Devi', note: 'Clean' }]),
  bag(2, 'R-2026-10-A', LOCATIONS[1], 'Contaminated', 'In Storage', 2, 6, [{ type: 'Contaminated', by: 'Ravi Kumar', note: 'Sanitary item confirmed by hand check' }, { type: 'Stored', by: 'Ravi Kumar', note: 'Moved to quarantine bay' }]),
  bag(3, 'R-2026-10-A', LOCATIONS[2], 'Verified', 'In Storage', 1, 5, [{ type: 'Verified', by: 'Lakshmi Devi', note: 'Flag was a paper roll – false alarm' }, { type: 'Stored', by: 'Lakshmi Devi', note: 'Storage bay 2' }]),
  bag(4, 'R-2026-10-A', LOCATIONS[0], 'Verified', 'Inspected', 0, 5, [{ type: 'Verified', by: 'Suresh Naik', note: 'Clean' }, { type: 'Stored', by: 'Suresh Naik', note: 'Storage bay 1' }, { type: 'Storage Inspected', by: 'Ravi Kumar', note: 'Clean' }]),
  bag(5, 'R-2026-10-B', LOCATIONS[3], 'Unresolved', 'In Storage', 1, 4, [{ type: 'Unresolved', by: 'Lakshmi Devi', note: 'Paper-wrapped item, could not open safely' }, { type: 'Stored', by: 'Lakshmi Devi', note: 'Held for supervisor review' }]),
  bag(6, 'R-2026-10-B', LOCATIONS[4], 'Contaminated', 'Inspected', 3, 4, [{ type: 'Contaminated', by: 'Suresh Naik', note: 'Multiple sanitary items' }, { type: 'Stored', by: 'Suresh Naik', note: 'Quarantine bay' }, { type: 'Storage Inspected', by: 'Ravi Kumar', note: 'Confirmed contaminated, set aside' }]),
  bag(7, 'R-2026-10-B', LOCATIONS[5], 'Verified', 'Not Stored', 0, 3, [{ type: 'Verified', by: 'Lakshmi Devi', note: 'Clean dry waste' }]),
  bag(8, 'R-2026-10-B', LOCATIONS[4], 'Verified', 'In Storage', 1, 3, [{ type: 'Verified', by: 'Ravi Kumar', note: 'Flag was a tissue-wrapped tin' }, { type: 'Stored', by: 'Ravi Kumar', note: 'Storage bay 3' }]),
  bag(9, 'R-2026-10-B', LOCATIONS[3], 'Scanned', 'Not Stored', 2, 2),
  bag(10, 'R-2026-10-B', LOCATIONS[5], 'Contaminated', 'In Storage', 1, 2, [{ type: 'Contaminated', by: 'Lakshmi Devi', note: 'Partially visible sanitary pad' }, { type: 'Stored', by: 'Lakshmi Devi', note: 'Quarantine bay' }]),
  bag(11, 'R-2026-10-C', LOCATIONS[6], 'Verified', 'Not Stored', 0, 0, [{ type: 'Verified', by: 'Ravi Kumar', note: 'Clean' }]),
  bag(12, 'R-2026-10-C', LOCATIONS[7], 'Scanned', 'Not Stored', 2, 0),
  bag(13, 'R-2026-10-C', LOCATIONS[8], 'Registered', 'Not Stored', 0, 0),
  bag(14, 'R-2026-10-C', LOCATIONS[6], 'Registered', 'Not Stored', 0, 0),
  bag(15, 'R-2026-10-A', LOCATIONS[1], 'Verified', 'Inspected', 0, 6, [{ type: 'Verified', by: 'Ravi Kumar', note: 'Clean' }, { type: 'Stored', by: 'Ravi Kumar', note: 'Storage bay 1' }, { type: 'Storage Inspected', by: 'Suresh Naik', note: 'Clean' }]),
  bag(16, 'R-2026-10-B', LOCATIONS[4], 'Unresolved', 'Not Stored', 1, 1, [{ type: 'Unresolved', by: 'Suresh Naik', note: 'Opaque bundle, supervisor to check' }]),
];

// Flagged items: each belongs to a bag. status: Pending | Verified | Contaminated | Unresolved
export const SEED_ITEMS = [
  { id: 'ITM-1001', bagId: 'BAG-0002', label: 'Possible Sanitary Item', reason: 'Shape and colour resemble a sanitary product (simulated)', confidence: 0.81, status: 'Contaminated', source: 'simulated', createdAt: '2026-10-14T09:14:00', resolvedAt: '2026-10-14T09:40:00', note: 'Confirmed by hand check' },
  { id: 'ITM-1002', bagId: 'BAG-0002', label: 'Wrapped / Opaque Item', reason: 'Item fully wrapped in paper – contents cannot be seen', confidence: 0.62, status: 'Contaminated', source: 'simulated', createdAt: '2026-10-14T09:15:00', resolvedAt: '2026-10-14T09:41:00', note: 'Contained used items' },
  { id: 'ITM-1003', bagId: 'BAG-0003', label: 'Wrapped / Opaque Item', reason: 'Paper-wrapped cylinder – needs manual check', confidence: 0.58, status: 'Verified', source: 'simulated', createdAt: '2026-10-15T10:05:00', resolvedAt: '2026-10-15T10:20:00', note: 'Paper roll – false alarm' },
  { id: 'ITM-1004', bagId: 'BAG-0005', label: 'Wrapped / Opaque Item', reason: 'Tightly wrapped item, contents unknown', confidence: 0.66, status: 'Unresolved', source: 'simulated', createdAt: '2026-10-16T08:50:00', resolvedAt: '2026-10-16T09:10:00', note: 'Could not open safely' },
  { id: 'ITM-1005', bagId: 'BAG-0006', label: 'Possible Sanitary Item', reason: 'Shape and colour resemble a sanitary product (simulated)', confidence: 0.77, status: 'Contaminated', source: 'simulated', createdAt: '2026-10-16T11:00:00', resolvedAt: '2026-10-16T11:25:00', note: '' },
  { id: 'ITM-1006', bagId: 'BAG-0006', label: 'Possible Sanitary Item', reason: 'Partially visible item resembles a pad (simulated)', confidence: 0.84, status: 'Contaminated', source: 'simulated', createdAt: '2026-10-16T11:02:00', resolvedAt: '2026-10-16T11:26:00', note: '' },
  { id: 'ITM-1007', bagId: 'BAG-0006', label: 'Wet / Food Waste', reason: 'Wet-looking material in dry waste', confidence: 0.6, status: 'Contaminated', source: 'simulated', createdAt: '2026-10-16T11:04:00', resolvedAt: '2026-10-16T11:27:00', note: '' },
  { id: 'ITM-1008', bagId: 'BAG-0008', label: 'Wrapped / Opaque Item', reason: 'Tissue-wrapped object', confidence: 0.57, status: 'Verified', source: 'simulated', createdAt: '2026-10-17T10:00:00', resolvedAt: '2026-10-17T10:15:00', note: 'It was a tin' },
  { id: 'ITM-1009', bagId: 'BAG-0009', label: 'Possible Sanitary Item', reason: 'Shape and colour resemble a sanitary product (simulated)', confidence: 0.7, status: 'Pending', source: 'simulated', createdAt: '2026-10-18T09:30:00', resolvedAt: null, note: '' },
  { id: 'ITM-1010', bagId: 'BAG-0009', label: 'Wrapped / Opaque Item', reason: 'Paper-wrapped bundle', confidence: 0.6, status: 'Pending', source: 'simulated', createdAt: '2026-10-18T09:31:00', resolvedAt: null, note: '' },
  { id: 'ITM-1011', bagId: 'BAG-0010', label: 'Possible Sanitary Item', reason: 'Partially visible item resembles a pad (simulated)', confidence: 0.79, status: 'Contaminated', source: 'simulated', createdAt: '2026-10-18T11:10:00', resolvedAt: '2026-10-18T11:35:00', note: 'Confirmed' },
  { id: 'ITM-1012', bagId: 'BAG-0012', label: 'Possible Sanitary Item', reason: 'Shape and colour resemble a sanitary product (simulated)', confidence: 0.72, status: 'Pending', source: 'simulated', createdAt: '2026-10-20T09:12:00', resolvedAt: null, note: '' },
  { id: 'ITM-1013', bagId: 'BAG-0012', label: 'Wrapped / Opaque Item', reason: 'Paper-wrapped item, contents unknown', confidence: 0.64, status: 'Pending', source: 'simulated', createdAt: '2026-10-20T09:13:00', resolvedAt: null, note: '' },
  { id: 'ITM-1014', bagId: 'BAG-0016', label: 'Wrapped / Opaque Item', reason: 'Opaque bundle, contents unknown', confidence: 0.61, status: 'Unresolved', source: 'simulated', createdAt: '2026-10-19T10:30:00', resolvedAt: '2026-10-19T10:50:00', note: 'Supervisor to check' },
];

export const SEED_INSPECTIONS = [
  { id: 'INS-001', bagId: 'BAG-0001', bay: 'Bay 1', inspector: 'Lakshmi Devi', result: 'Clean', at: '2026-10-15T14:00:00', note: 'No contamination found.' },
  { id: 'INS-002', bagId: 'BAG-0004', bay: 'Bay 1', inspector: 'Ravi Kumar', result: 'Clean', at: '2026-10-16T09:30:00', note: '' },
  { id: 'INS-003', bagId: 'BAG-0006', bay: 'Quarantine', inspector: 'Ravi Kumar', result: 'Contaminated', at: '2026-10-17T15:10:00', note: 'Confirmed contaminated, set aside for disposal.' },
  { id: 'INS-004', bagId: 'BAG-0015', bay: 'Bay 1', inspector: 'Suresh Naik', result: 'Clean', at: '2026-10-16T16:00:00', note: '' },
];

export const SEED_ALERTS = [
  { id: 'ALT-1', at: '2026-10-20T09:12:00', level: 'warning', message: 'Suspicious item flagged in BAG-0012 (simulated detection)', bagId: 'BAG-0012' },
  { id: 'ALT-2', at: '2026-10-20T09:13:00', level: 'warning', message: 'Wrapped item in BAG-0012 needs manual verification', bagId: 'BAG-0012' },
  { id: 'ALT-3', at: '2026-10-19T10:50:00', level: 'info', message: 'BAG-0016 left as Unresolved – supervisor review requested', bagId: 'BAG-0016' },
];

export const SEED_SCAN_SESSIONS = [
  { id: 'SCN-001', bagId: 'BAG-0012', startedAt: '2026-10-20T09:10:00', endedAt: '2026-10-20T09:16:00', detections: 9, suspicious: 2, mode: 'simulated' },
  { id: 'SCN-002', bagId: 'BAG-0009', startedAt: '2026-10-18T09:28:00', endedAt: '2026-10-18T09:34:00', detections: 11, suspicious: 2, mode: 'simulated' },
  { id: 'SCN-003', bagId: 'BAG-0006', startedAt: '2026-10-16T10:58:00', endedAt: '2026-10-16T11:06:00', detections: 14, suspicious: 3, mode: 'simulated' },
];
