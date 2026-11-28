import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { History, PackagePlus, Search } from 'lucide-react';
import { useApp } from '../context/AppContext.jsx';
import { Badge, EmptyState, PageHeader, PageSkeleton } from '../components/ui.jsx';
import useLoading from '../hooks/useLoading.js';
import { fmtDateTime } from '../utils/helpers.js';

export default function BagHistory() {
  const { bags, rounds } = useApp();
  const [params, setParams] = useSearchParams();
  const loading = useLoading(350);
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('All');
  const [storage, setStorage] = useState('All');
  const round = params.get('round') || 'All';
  const [sort, setSort] = useState('newest');

  const rows = useMemo(() => {
    const term = q.trim().toLowerCase();
    return bags
      .filter((b) => status === 'All' || b.status === status)
      .filter((b) => storage === 'All' || b.storage === storage)
      .filter((b) => round === 'All' || b.round === round)
      .filter((b) => !term || `${b.id} ${b.location} ${b.round} ${b.registeredBy}`.toLowerCase().includes(term))
      .sort((a, b) => (sort === 'newest' ? b.registeredAt.localeCompare(a.registeredAt) : sort === 'oldest' ? a.registeredAt.localeCompare(b.registeredAt) : b.suspiciousCount - a.suspiciousCount));
  }, [bags, q, status, storage, round, sort]);

  if (loading) return <PageSkeleton />;

  const clear = () => { setQ(''); setStatus('All'); setStorage('All'); setSort('newest'); setParams({}); };
  const filtered = q || status !== 'All' || storage !== 'All' || round !== 'All';

  return (
    <>
      <PageHeader title="Bag History & Traceability" subtitle="Search every registered bag and open its full timeline.">
        <Link to="/app/bags/new" className="btn"><PackagePlus size={16} /> Register bag</Link>
      </PageHeader>

      <div className="toolbar">
        <div className="search">
          <Search size={16} />
          <input className="input" placeholder="Search bag ID, location, round, worker…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search bags" />
        </div>
        <select className="select" value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Status">
          {['All', 'Registered', 'Scanned', 'Verified', 'Contaminated', 'Unresolved'].map((s) => <option key={s} value={s}>{s === 'All' ? 'All statuses' : s}</option>)}
        </select>
        <select className="select" value={storage} onChange={(e) => setStorage(e.target.value)} aria-label="Storage">
          {['All', 'Not Stored', 'In Storage', 'Inspected'].map((s) => <option key={s} value={s}>{s === 'All' ? 'All storage states' : s}</option>)}
        </select>
        <select className="select" value={round} onChange={(e) => (e.target.value === 'All' ? setParams({}) : setParams({ round: e.target.value }))} aria-label="Round">
          <option value="All">All rounds</option>
          {rounds.map((r) => <option key={r.id} value={r.id}>{r.id}</option>)}
        </select>
        <select className="select" value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Sort">
          <option value="newest">Newest first</option><option value="oldest">Oldest first</option><option value="flags">Most flags</option>
        </select>
      </div>

      <div className="small muted" style={{ marginBottom: 10 }}>{rows.length} of {bags.length} bags</div>

      <div className="table-wrap">
        {rows.length === 0 ? (
          <EmptyState icon={History} title="No bags match" text={filtered ? 'Try different filters.' : 'Register your first bag to get started.'} action={filtered ? <button className="btn sm" onClick={clear}>Clear filters</button> : <Link to="/app/bags/new" className="btn sm">Register bag</Link>} />
        ) : (
          <table>
            <thead><tr><th>Bag ID</th><th>Location</th><th>Round</th><th>Status</th><th>Storage</th><th>Flags</th><th>Registered</th></tr></thead>
            <tbody>
              {rows.map((b) => (
                <tr key={b.id}>
                  <td><Link to={`/app/bags/${b.id}`} className="mono"><b>{b.id}</b></Link></td>
                  <td>{b.location}</td>
                  <td className="mono small">{b.round}</td>
                  <td><Badge status={b.status}>{b.status}</Badge></td>
                  <td><Badge status={b.storage}>{b.storage}</Badge></td>
                  <td>{b.suspiciousCount > 0 ? <Badge tone="danger">{b.suspiciousCount}</Badge> : <span className="muted">0</span>}</td>
                  <td className="small">{fmtDateTime(b.registeredAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </>
  );
}
