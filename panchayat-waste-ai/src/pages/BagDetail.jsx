import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, ScanLine } from 'lucide-react';
import { useApp } from '../context/AppContext.jsx';
import { Badge, EmptyState, PageHeader, SimBadge } from '../components/ui.jsx';
import Timeline from '../components/Timeline.jsx';
import { fmtConfidence, fmtDateTime } from '../utils/helpers.js';

export default function BagDetail() {
  const { bagId } = useParams();
  const { bags, items, inspections } = useApp();
  const bag = bags.find((b) => b.id === bagId);

  if (!bag) {
    return (
      <div className="card">
        <EmptyState title="Bag not found" text={`There is no bag with ID ${bagId}.`} action={<Link to="/app/bags" className="btn sm">Back to bag history</Link>} />
      </div>
    );
  }

  const myItems = items.filter((i) => i.bagId === bag.id);
  const myInspections = inspections.filter((i) => i.bagId === bag.id);

  return (
    <>
      <Link to="/app/bags" className="small row" style={{ marginBottom: 10 }}><ArrowLeft size={14} /> All bags</Link>
      <PageHeader title={bag.id} subtitle={`${bag.location} · ${bag.round}`}>
        <Link to={`/app/scanner?bag=${bag.id}`} className="btn teal"><ScanLine size={16} /> Scan this bag</Link>
      </PageHeader>

      <div className="grid split">
        <div className="stack">
          <div className="card">
            <div className="grid cols-4">
              <div><div className="small muted">Status</div><Badge status={bag.status}>{bag.status}</Badge></div>
              <div><div className="small muted">Storage</div><Badge status={bag.storage}>{bag.storage}</Badge></div>
              <div><div className="small muted">Weight</div><b>{bag.weightKg ? `${bag.weightKg} kg` : '—'}</b></div>
              <div><div className="small muted">Registered</div><b className="small">{fmtDateTime(bag.registeredAt)}</b></div>
            </div>
            {bag.notes && <p className="small" style={{ marginTop: 14 }}><b>Notes:</b> {bag.notes}</p>}
          </div>

          <div className="card">
            <div className="card-head"><h3>Flagged items ({myItems.length})</h3><Link to="/app/results" className="small"><b>Open verification</b></Link></div>
            {myItems.length === 0 ? <p className="muted small">No suspicious items have been flagged for this bag.</p> : (
              <div className="table-wrap">
                <table>
                  <thead><tr><th>Item</th><th>Confidence</th><th>Status</th><th>Note</th></tr></thead>
                  <tbody>
                    {myItems.map((i) => (
                      <tr key={i.id}>
                        <td><b>{i.label}</b><div className="small muted">{i.reason}</div></td>
                        <td>{fmtConfidence(i.confidence)} {i.source === 'simulated' && <SimBadge label="Sim" />}</td>
                        <td><Badge status={i.status}>{i.status}</Badge></td>
                        <td className="small muted">{i.note || '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="card">
            <div className="card-head"><h3>Storage inspections ({myInspections.length})</h3></div>
            {myInspections.length === 0 ? <p className="muted small">No storage inspections yet.</p> : (
              <div className="stack" style={{ gap: 10 }}>
                {myInspections.map((i) => (
                  <div key={i.id} className="row small" style={{ justifyContent: 'space-between' }}>
                    <span>{fmtDateTime(i.at)} · {i.bay} · {i.inspector}</span>
                    <Badge status={i.result}>{i.result}</Badge>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="card">
          <div className="card-head"><h3>Traceability timeline</h3></div>
          <Timeline events={bag.events} />
        </div>
      </div>
    </>
  );
}
