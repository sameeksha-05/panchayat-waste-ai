import { fmtDateTime } from '../utils/helpers.js';

const TONE = { Contaminated: 'danger', Verified: 'green', 'Storage Inspected': 'green' };

export default function Timeline({ events }) {
  if (!events || events.length === 0) return <p className="muted small">No events recorded yet.</p>;
  return (
    <ul className="timeline">
      {events.map((e, i) => (
        <li key={i} className={TONE[e.type] || ''}>
          <div style={{ fontWeight: 700 }}>{e.type}</div>
          <div className="small muted">{fmtDateTime(e.at)} · {e.by}</div>
          {e.note && <div className="small">{e.note}</div>}
        </li>
      ))}
    </ul>
  );
}
