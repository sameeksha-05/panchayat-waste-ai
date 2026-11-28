import { useMemo, useState } from 'react';
import { Download, FileText } from 'lucide-react';
import { useApp } from '../context/AppContext.jsx';
import { Badge, EmptyState, Notice, PageHeader } from '../components/ui.jsx';
import { downloadFile, fmtDateTime, pct, toCsv } from '../utils/helpers.js';

// Each report type says which rows it uses and which columns go into the table / CSV.
const REPORTS = {
  bags: {
    label: 'Bag register',
    columns: [
      { key: 'id', label: 'Bag ID' }, { key: 'location', label: 'Location' }, { key: 'round', label: 'Round' },
      { key: 'status', label: 'Status' }, { key: 'storage', label: 'Storage' }, { key: 'suspiciousCount', label: 'Flagged items' },
      { key: 'weightKg', label: 'Weight (kg)' }, { key: 'registeredBy', label: 'Registered by' }, { label: 'Registered at', value: (r) => r.registeredAt },
    ],
    dateOf: (r) => r.registeredAt,
  },
  items: {
    label: 'Flagged items',
    columns: [
      { key: 'id', label: 'Item ID' }, { key: 'bagId', label: 'Bag ID' }, { key: 'label', label: 'Flag label' },
      { label: 'Confidence (%)', value: (r) => (typeof r.confidence === 'number' ? Math.round(r.confidence * 100) : '') }, { key: 'source', label: 'Source' },
      { key: 'status', label: 'Outcome' }, { key: 'note', label: 'Worker note' }, { key: 'createdAt', label: 'Flagged at' }, { key: 'resolvedAt', label: 'Resolved at' },
    ],
    dateOf: (r) => r.createdAt,
  },
  inspections: {
    label: 'Storage inspections',
    columns: [
      { key: 'id', label: 'Inspection ID' }, { key: 'bagId', label: 'Bag ID' }, { key: 'bay', label: 'Bay' },
      { key: 'inspector', label: 'Inspector' }, { key: 'result', label: 'Result' }, { key: 'note', label: 'Note' }, { key: 'at', label: 'Inspected at' },
    ],
    dateOf: (r) => r.at,
  },
  rounds: {
    label: 'Collection rounds',
    columns: [
      { key: 'id', label: 'Round ID' }, { key: 'name', label: 'Name' }, { key: 'date', label: 'Date' },
      { key: 'worker', label: 'Worker' }, { key: 'wards', label: 'Wards' }, { key: 'status', label: 'Status' },
    ],
    dateOf: (r) => r.date,
  },
};

export default function Reports() {
  const { bags, items, inspections, rounds, stats, toast, settings } = useApp();
  const [type, setType] = useState('bags');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [status, setStatus] = useState('All');

  const source = { bags, items, inspections, rounds }[type];
  const def = REPORTS[type];

  const statusOptions = useMemo(() => ['All', ...new Set(source.map((r) => r.status || r.result).filter(Boolean))], [source]);
  const rows = useMemo(() => source.filter((r) => {
    const d = (def.dateOf(r) || '').slice(0, 10);
    if (from && d < from) return false;
    if (to && d > to) return false;
    if (status !== 'All' && (r.status || r.result) !== status) return false;
    return true;
  }), [source, def, from, to, status]);

  const dateError = from && to && from > to ? 'The “from” date is after the “to” date.' : '';

  const exportCsv = () => {
    if (dateError) { toast(dateError, 'error'); return; }
    if (rows.length === 0) { toast('Nothing to export for these filters', 'error'); return; }
    const csv = toCsv(rows, def.columns);
    const name = `gramaclean-${type}-${new Date().toISOString().slice(0, 10)}.csv`;
    downloadFile(name, csv);
    toast(`Exported ${rows.length} rows to ${name}`);
  };

  const changeType = (t) => { setType(t); setStatus('All'); };

  return (
    <>
      <PageHeader title="Reports" subtitle="Filter the records and download them as a CSV file for the panchayat office.">
        <button className="btn" onClick={exportCsv} disabled={rows.length === 0 || !!dateError}><Download size={16} /> Export CSV ({rows.length})</button>
      </PageHeader>

      <div className="card" style={{ marginBottom: 18 }}>
        <div className="card-head"><h3>Summary · {settings.panchayat}</h3></div>
        <div className="grid cols-4">
          <div><div className="small muted">Bags registered</div><div style={{ fontSize: 24, fontWeight: 800 }}>{stats.totalBags}</div></div>
          <div><div className="small muted">Bags verified</div><div style={{ fontSize: 24, fontWeight: 800 }}>{stats.verifiedBags} <span className="small muted">({pct(stats.verifiedBags, stats.totalBags)}%)</span></div></div>
          <div><div className="small muted">Contamination incidents</div><div style={{ fontSize: 24, fontWeight: 800, color: 'var(--alert)' }}>{stats.contaminationIncidents}</div></div>
          <div><div className="small muted">Open cases (pending + unresolved)</div><div style={{ fontSize: 24, fontWeight: 800 }}>{stats.pendingCases + stats.unresolvedCases}</div></div>
        </div>
      </div>

      <div className="toolbar">
        <select className="select" value={type} onChange={(e) => changeType(e.target.value)} aria-label="Report type">
          {Object.entries(REPORTS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
        </select>
        <label className="check small">From <input className="input" style={{ width: 'auto' }} type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></label>
        <label className="check small">To <input className="input" style={{ width: 'auto' }} type="date" value={to} onChange={(e) => setTo(e.target.value)} /></label>
        <select className="select" value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Status filter">
          {statusOptions.map((s) => <option key={s} value={s}>{s === 'All' ? 'All statuses' : s}</option>)}
        </select>
        <button className="btn ghost sm" onClick={() => { setFrom(''); setTo(''); setStatus('All'); }}>Clear</button>
      </div>

      {dateError && <div style={{ marginBottom: 12 }}><Notice type="error">{dateError}</Notice></div>}

      <div className="table-wrap">
        {rows.length === 0 ? (
          <EmptyState icon={FileText} title="No records in this report" text="Change or clear the filters." />
        ) : (
          <table>
            <thead><tr>{def.columns.map((c) => <th key={c.label}>{c.label}</th>)}</tr></thead>
            <tbody>
              {rows.slice(0, 100).map((r, idx) => (
                <tr key={r.id || idx}>
                  {def.columns.map((c) => {
                    const v = typeof c.value === 'function' ? c.value(r) : r[c.key];
                    const isDate = ['registeredAt', 'createdAt', 'resolvedAt', 'at'].includes(c.key) || c.label === 'Registered at';
                    if (['status', 'result', 'storage'].includes(c.key)) return <td key={c.label}><Badge status={v}>{v}</Badge></td>;
                    return <td key={c.label} className="small">{isDate ? fmtDateTime(v) : (v === null || v === undefined || v === '' ? '—' : String(v))}</td>;
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      {rows.length > 100 && <p className="small muted" style={{ marginTop: 8 }}>Showing the first 100 rows. The CSV export includes all {rows.length}.</p>}
    </>
  );
}
