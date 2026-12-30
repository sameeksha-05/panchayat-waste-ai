import { Link } from 'react-router-dom';
import {
  Bar, BarChart, CartesianGrid, Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';
import { AlertTriangle, Boxes, CheckCircle2, HelpCircle, ScanLine, ShieldAlert } from 'lucide-react';
import { useApp } from '../context/AppContext.jsx';
import { Badge, EmptyState, PageHeader, PageSkeleton, StatCard } from '../components/ui.jsx';
import useLoading from '../hooks/useLoading.js';
import { byDay, CHART_COLORS, statusBreakdown } from '../utils/analytics.js';
import { fmtConfidence, fmtDateTime, hotspotCounts, HOTSPOT_LIMIT } from '../utils/helpers.js';

export default function Dashboard() {
  const { stats, bags, items, alerts, rounds, settings } = useApp();
  const loading = useLoading();
  if (loading) return <PageSkeleton />;

  const status = statusBreakdown(bags);
  const days = byDay(items, 7);
  const activeRound = rounds.find((r) => r.status === 'In Progress');
  const pendingItems = items.filter((i) => i.status === 'Pending').slice(0, 4);
  // Locations with repeated contamination (see hotspotCounts and HOTSPOT_LIMIT in helpers.js)
  const hotspots = Object.entries(hotspotCounts(bags))
    .filter(([, n]) => n >= HOTSPOT_LIMIT)
    .sort((a, b) => b[1] - a[1]);

  return (
    <>
      <PageHeader title="Administrator Dashboard" subtitle={`${settings.panchayat} · numbers update as records change.`}>
        <Link to="/app/scanner" className="btn"><ScanLine size={16} /> Open scanner</Link>
        <Link to="/app/reports" className="btn secondary">Reports</Link>
      </PageHeader>

      <div className="grid cols-5">
        <StatCard icon={Boxes} label="Total bags scanned" value={stats.scannedBags} hint={`${stats.totalBags} registered`} tone="teal" />
        <StatCard icon={CheckCircle2} label="Verified bags" value={stats.verifiedBags} />
        <StatCard icon={ShieldAlert} label="Contamination incidents" value={stats.contaminationIncidents} tone="warn" hint={`${stats.contaminatedBags} bags affected`} />
        <StatCard icon={AlertTriangle} label="Suspicious cases" value={stats.suspiciousCases} tone="warn" hint={`${stats.pendingCases} awaiting verification`} />
        <StatCard icon={HelpCircle} label="Unresolved cases" value={stats.unresolvedCases} tone="amber" />
      </div>

      <div className="grid split" style={{ marginTop: 18 }}>
        <div className="card">
          <div className="card-head"><h3>Suspicious items over the last 7 days</h3></div>
          <div style={{ width: '100%', height: 280 }}>
            <ResponsiveContainer>
              <BarChart data={days} margin={{ left: -20 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e3ebe7" />
                <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                <Tooltip />
                <Legend />
                <Bar dataKey="suspicious" name="Flagged" fill={CHART_COLORS.suspicious} radius={[6, 6, 0, 0]} />
                <Bar dataKey="contaminated" name="Confirmed contaminated" fill={CHART_COLORS.contaminated} radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card">
          <div className="card-head"><h3>Bag status</h3></div>
          {status.length === 0 ? <EmptyState title="No bags yet" /> : (
            <div style={{ width: '100%', height: 280 }}>
              <ResponsiveContainer>
                <PieChart>
                  <Pie data={status} dataKey="value" nameKey="name" innerRadius={55} outerRadius={90} paddingAngle={2}>
                    {status.map((s) => <Cell key={s.name} fill={CHART_COLORS[s.name]} />)}
                  </Pie>
                  <Tooltip />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      <div className="grid cols-3" style={{ marginTop: 18 }}>
        <div className="card">
          <div className="card-head"><h3>Needs verification</h3><Link to="/app/results" className="small"><b>View all</b></Link></div>
          {pendingItems.length === 0 ? <EmptyState title="All caught up" text="No flagged items are waiting." icon={CheckCircle2} /> : (
            <div className="stack" style={{ gap: 12 }}>
              {pendingItems.map((i) => (
                <div key={i.id} className="row" style={{ justifyContent: 'space-between' }}>
                  <div>
                    <div style={{ fontWeight: 600 }}>{i.label}</div>
                    <div className="small muted">{i.bagId} · {fmtConfidence(i.confidence)}</div>
                  </div>
                  <Badge tone="danger">Pending</Badge>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="card">
          <div className="card-head"><h3>Recent alerts</h3></div>
          {alerts.length === 0 ? <EmptyState title="No alerts" /> : (
            <div className="stack" style={{ gap: 12 }}>
              {alerts.slice(0, 5).map((a) => (
                <div key={a.id} className="small">
                  <div>{a.message}</div>
                  <div className="muted">{fmtDateTime(a.at)}</div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="card">
          <div className="card-head"><h3>Current round</h3></div>
          {activeRound ? (
            <>
              <div style={{ fontWeight: 700 }}>{activeRound.name}</div>
              <div className="small muted">{activeRound.wards} · {activeRound.worker}</div>
              <div style={{ margin: '14px 0 6px' }} className="row"><Badge status={activeRound.status}>{activeRound.status}</Badge></div>
              <div className="small muted">{bags.filter((b) => b.round === activeRound.id).length} bags registered in this round</div>
              <Link to="/app/rounds" className="btn secondary sm" style={{ marginTop: 14 }}>Manage rounds</Link>
            </>
          ) : <EmptyState title="No round in progress" text="Start one from Collection Rounds." />}
        </div>
      </div>

      <div className="card" style={{ marginTop: 18 }}>
        <div className="card-head"><h3>Problem areas (repeat contamination)</h3></div>
        {hotspots.length === 0 ? (
          <EmptyState title="No problem areas" text={`A location appears here after ${HOTSPOT_LIMIT} contaminated bags in 90 days.`} icon={CheckCircle2} />
        ) : (
          <div className="stack" style={{ gap: 12 }}>
            {hotspots.map(([location, count]) => (
              <div key={location} className="row" style={{ justifyContent: 'space-between' }}>
                <div style={{ fontWeight: 600 }}>{location}</div>
                <Badge tone="danger">{count} contaminated bags</Badge>
              </div>
            ))}
          </div>
        )}
      </div>
    </>
  );
}
