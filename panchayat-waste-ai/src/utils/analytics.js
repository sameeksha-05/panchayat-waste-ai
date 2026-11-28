// Small helpers that turn the raw records into chart-ready data.

export const wardOf = (location = '') => location.split(' – ')[0] || 'Unknown';
export const dayKey = (iso) => (iso ? iso.slice(0, 10) : '');

export function statusBreakdown(bags) {
  const order = ['Registered', 'Scanned', 'Verified', 'Contaminated', 'Unresolved'];
  return order.map((name) => ({ name, value: bags.filter((b) => b.status === name).length })).filter((d) => d.value > 0);
}

export function byWard(bags, items) {
  const map = {};
  bags.forEach((b) => {
    const w = wardOf(b.location);
    map[w] ||= { name: w, bags: 0, contaminated: 0, suspicious: 0 };
    map[w].bags += 1;
    if (b.status === 'Contaminated') map[w].contaminated += 1;
  });
  items.forEach((i) => {
    const bag = bags.find((b) => b.id === i.bagId);
    if (!bag) return;
    const w = wardOf(bag.location);
    if (map[w]) map[w].suspicious += 1;
  });
  return Object.values(map).sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
}

export function byRound(bags, items, rounds) {
  return rounds.map((r) => {
    const rb = bags.filter((b) => b.round === r.id);
    const ids = new Set(rb.map((b) => b.id));
    return {
      name: r.id.replace('R-2026-', 'R-'),
      bags: rb.length,
      contaminated: rb.filter((b) => b.status === 'Contaminated').length,
      suspicious: items.filter((i) => ids.has(i.bagId)).length,
    };
  }).filter((r) => r.bags > 0);
}

// The window ends on the most recent record (so the sample data always shows up, whatever today's date is).
export const latestDate = (items) => {
  const times = items.map((i) => new Date(i.createdAt).getTime()).filter((t) => !Number.isNaN(t));
  return new Date(times.length ? Math.max(...times) : Date.now());
};

export function byDay(items, days = 7, endDate = latestDate(items)) {
  const out = [];
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(endDate);
    d.setDate(d.getDate() - i);
    const key = d.toISOString().slice(0, 10);
    const todays = items.filter((it) => dayKey(it.createdAt) === key);
    out.push({
      key,
      name: d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' }),
      suspicious: todays.length,
      contaminated: todays.filter((it) => it.status === 'Contaminated').length,
    });
  }
  return out;
}

export function byCategory(items) {
  const map = {};
  items.forEach((i) => { map[i.label] = (map[i.label] || 0) + 1; });
  return Object.entries(map).map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value);
}

export function outcomeBreakdown(items) {
  return ['Pending', 'Verified', 'Contaminated', 'Unresolved']
    .map((name) => ({ name, value: items.filter((i) => i.status === name).length }))
    .filter((d) => d.value > 0);
}

// Colours used in charts. Red is only used for contamination / suspicious data.
export const CHART_COLORS = {
  Registered: '#9db8ae', Scanned: '#3f8f87', Verified: '#1f4d3a', Contaminated: '#d33a2c', Unresolved: '#d99a2b', Pending: '#e0706a',
  bags: '#3f8f87', suspicious: '#d33a2c', contaminated: '#8f1f16',
};
