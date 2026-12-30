export const fmtDate = (iso) => {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
};

export const fmtDateTime = (iso) => {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
};

export const fmtTime = (iso) => {
  const d = new Date(iso);
  return d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
};

// Confidence as '81%'. Items flagged by hand (or old records) have no score, so show a dash instead of 0%.
export const fmtConfidence = (c) => (typeof c === 'number' ? `${Math.round(c * 100)}%` : '—');

export const pct = (part, total) => (total ? Math.round((part / total) * 100) : 0);

// Turn rows (array of objects) into a CSV string. Handles commas, quotes and new lines.
export function toCsv(rows, columns) {
  const esc = (v) => {
    const s = v === null || v === undefined ? '' : String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const head = columns.map((c) => esc(c.label)).join(',');
  const body = rows.map((r) => columns.map((c) => esc(typeof c.value === 'function' ? c.value(r) : r[c.key])).join(','));
  return [head, ...body].join('\n');
}

export function downloadFile(filename, content, mime = 'text/csv;charset=utf-8') {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export const STATUS_TONE = {
  Registered: 'neutral', Scanned: 'teal', Verified: 'green', Contaminated: 'danger',
  Unresolved: 'amber', Pending: 'danger', Planned: 'neutral', 'In Progress': 'teal', Completed: 'green',
  'Not Stored': 'neutral', 'In Storage': 'teal', Inspected: 'green', Clean: 'green', 'Needs Review': 'amber',
};

// Number of Contaminated bags per location in the last `days` days
export function hotspotCounts(bags, days = 90) {
  const since = Date.now() - days * 24 * 60 * 60 * 1000;
  const counts = {};
  bags.forEach((b) => {
    if (b.status === 'Contaminated' && new Date(b.registeredAt).getTime() >= since) {
      counts[b.location] = (counts[b.location] || 0) + 1;
    }
  });
  return counts;
}
export const HOTSPOT_LIMIT = 2; // flag a location after this many contaminated bags
