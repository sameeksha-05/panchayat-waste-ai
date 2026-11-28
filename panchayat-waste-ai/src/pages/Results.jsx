import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ClipboardCheck, Search } from 'lucide-react';
import { useApp } from '../context/AppContext.jsx';
import { Badge, EmptyState, PageHeader, PageSkeleton, SimBadge, Tabs } from '../components/ui.jsx';
import VerifyPanel from '../components/VerifyPanel.jsx';
import useLoading from '../hooks/useLoading.js';
import { fmtConfidence, fmtDateTime } from '../utils/helpers.js';

export default function Results() {
  const { items, resolveItem } = useApp();
  const loading = useLoading(350);
  const [tab, setTab] = useState('Pending');
  const [q, setQ] = useState('');
  const [selectedId, setSelectedId] = useState(null);

  if (loading) return <PageSkeleton />;

  const counts = {
    All: items.length,
    Pending: items.filter((i) => i.status === 'Pending').length,
    Contaminated: items.filter((i) => i.status === 'Contaminated').length,
    Verified: items.filter((i) => i.status === 'Verified').length,
    Unresolved: items.filter((i) => i.status === 'Unresolved').length,
  };
  const term = q.trim().toLowerCase();
  const rows = items
    .filter((i) => tab === 'All' || i.status === tab)
    .filter((i) => !term || `${i.bagId} ${i.label} ${i.id}`.toLowerCase().includes(term))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const selected = items.find((i) => i.id === selectedId);

  return (
    <>
      <PageHeader title="Scan Results & Verification" subtitle="Every flagged item needs a person to check it. Record the outcome here." />

      <div className="toolbar">
        <Tabs value={tab} onChange={setTab} options={['Pending', 'Contaminated', 'Verified', 'Unresolved', 'All'].map((v) => ({ value: v, label: `${v} (${counts[v]})` }))} />
        <div className="search">
          <Search size={16} />
          <input className="input" placeholder="Search bag ID or item type…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search results" />
        </div>
      </div>

      <div className="grid split">
        <div className="table-wrap">
          {rows.length === 0 ? (
            <EmptyState icon={ClipboardCheck} title={tab === 'Pending' ? 'Nothing waiting for verification' : 'No matching items'} text={term ? 'Try a different search.' : 'Flagged items from scans will appear here.'} action={<Link to="/app/scanner" className="btn sm">Start a scan</Link>} />
          ) : (
            <table>
              <thead><tr><th>Item</th><th>Bag</th><th>Confidence</th><th>Status</th><th>Flagged</th></tr></thead>
              <tbody>
                {rows.map((i) => (
                  <tr key={i.id} className={`clickable ${i.id === selectedId ? 'selected' : ''}`} onClick={() => setSelectedId(i.id)}>
                    <td>
                      <div style={{ fontWeight: 600 }}>{i.label}</div>
                      <div className="small muted mono">{i.id}</div>
                    </td>
                    <td><Link className="mono" to={`/app/bags/${i.bagId}`} onClick={(e) => e.stopPropagation()}><b>{i.bagId}</b></Link></td>
                    <td>{fmtConfidence(i.confidence)} {i.source === 'simulated' && <SimBadge label="Sim" />}</td>
                    <td><Badge status={i.status}>{i.status}</Badge></td>
                    <td className="small">{fmtDateTime(i.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        <div className="card" style={{ position: 'sticky', top: 16, alignSelf: 'start' }}>
          <div className="card-head"><h3>Verification panel</h3></div>
          <VerifyPanel item={selected} onDecide={(it, status, note) => resolveItem(it.id, status, note)} onClose={() => setSelectedId(null)} />
        </div>
      </div>
    </>
  );
}
