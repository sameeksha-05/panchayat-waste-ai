import { useMemo, useState } from 'react';
import {
  Bar, BarChart, CartesianGrid, Cell, Legend, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';
import { AlertTriangle, BarChart3, Boxes, ShieldAlert } from 'lucide-react';
import { useApp } from '../context/AppContext.jsx';
import { EmptyState, PageHeader, PageSkeleton, StatCard } from '../components/ui.jsx';
import useLoading from '../hooks/useLoading.js';
import { byCategory, byDay, byRound, byWard, CHART_COLORS, outcomeBreakdown } from '../utils/analytics.js';
import { pct } from '../utils/helpers.js';

const ChartBox = ({ title, children, empty }) => (
  <div className="card">
    <div className="card-head"><h3>{title}</h3></div>
    {empty ? <EmptyState icon={BarChart3} title="No data for these filters" /> : <div style={{ width: '100%', height: 280 }}><ResponsiveContainer>{children}</ResponsiveContainer></div>}
  </div>
);


export default function Analytics() {
  const { bags, items, rounds } = useApp();
  const loading = useLoading(500);
  const [round, setRound] = useState('All');
  const [range, setRange] = useState('14');
  const [outcome, setOutcome] = useState('All');

  const { fBags, fItems } = useMemo(() => {
    const bagsIn = bags.filter((b) => round === 'All' || b.round === round);
    const ids = new Set(bagsIn.map((b) => b.id));
    const latest = items.reduce((m, i) => Math.max(m, new Date(i.createdAt).getTime()), 0) || Date.now();
    const cutoff = range === 'all' ? 0 : latest - Number(range) * 86400000;
    const itemsIn = items
      .filter((i) => ids.has(i.bagId))
      .filter((i) => new Date(i.createdAt).getTime() >= cutoff)
      .filter((i) => outcome === 'All' || i.status === outcome);
    return { fBags: bagsIn, fItems: itemsIn };
  }, [bags, items, round, range, outcome]);

  if (loading) return <PageSkeleton />;

  const days = byDay(fItems, Math.min(Number(range) || 14, 14));
  const wards = byWard(fBags, fItems);
  const rds = byRound(fBags, fItems, rounds);
  const cats = byCategory(fItems);
  const outcomes = outcomeBreakdown(fItems);
  const contaminated = fItems.filter((i) => i.status === 'Contaminated').length;
  const resolved = fItems.filter((i) => i.status !== 'Pending').length;

  return (
    <>
      <PageHeader title="Contamination Analytics" subtitle="Where and when suspicious items appear, and what turned out to be contaminated." />

      <div className="toolbar">
        <select className="select" value={round} onChange={(e) => setRound(e.target.value)} aria-label="Round filter">
          <option value="All">All rounds</option>
          {rounds.map((r) => <option key={r.id} value={r.id}>{r.id}</option>)}
        </select>
        <select className="select" value={range} onChange={(e) => setRange(e.target.value)} aria-label="Date range">
          <option value="7">Last 7 days</option><option value="14">Last 14 days</option><option value="all">All time</option>
        </select>
        <select className="select" value={outcome} onChange={(e) => setOutcome(e.target.value)} aria-label="Outcome filter">
          {['All', 'Pending', 'Verified', 'Contaminated', 'Unresolved'].map((o) => <option key={o} value={o}>{o === 'All' ? 'All outcomes' : o}</option>)}
        </select>
        <button className="btn ghost sm" onClick={() => { setRound('All'); setRange('14'); setOutcome('All'); }}>Reset filters</button>
      </div>

      <div className="grid cols-3">
        <StatCard icon={Boxes} label="Bags in selection" value={fBags.length} tone="teal" />
        <StatCard icon={AlertTriangle} label="Flagged items" value={fItems.length} tone="warn" />
        <StatCard icon={ShieldAlert} label="Confirmed contaminated" value={contaminated} tone="warn" hint={`${pct(contaminated, resolved)}% of checked items`} />
      </div>

      <div className="grid cols-2" style={{ marginTop: 18 }}>
        <ChartBox title="Flagged items per day" empty={fItems.length === 0}>
          <LineChart data={days} margin={{ left: -20 }}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e3ebe7" />
            <XAxis dataKey="name" tick={{ fontSize: 12 }} /><YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
            <Tooltip /><Legend />
            <Line type="monotone" dataKey="suspicious" name="Flagged" stroke={CHART_COLORS.suspicious} strokeWidth={2.5} dot={{ r: 3 }} />
            <Line type="monotone" dataKey="contaminated" name="Contaminated" stroke={CHART_COLORS.contaminated} strokeWidth={2.5} strokeDasharray="5 4" dot={{ r: 3 }} />
          </LineChart>
        </ChartBox>

        <ChartBox title="Review outcomes" empty={outcomes.length === 0}>
          <PieChart>
            <Pie data={outcomes} dataKey="value" nameKey="name" innerRadius={55} outerRadius={95} paddingAngle={2}>
              {outcomes.map((o) => <Cell key={o.name} fill={CHART_COLORS[o.name]} />)}
            </Pie>
            <Tooltip /><Legend />
          </PieChart>
        </ChartBox>

        <ChartBox title="By ward" empty={wards.length === 0}>
          <BarChart data={wards} margin={{ left: -20 }}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e3ebe7" />
            <XAxis dataKey="name" tick={{ fontSize: 12 }} /><YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
            <Tooltip /><Legend />
            <Bar dataKey="bags" name="Bags" fill={CHART_COLORS.bags} radius={[6, 6, 0, 0]} />
            <Bar dataKey="suspicious" name="Flagged" fill={CHART_COLORS.suspicious} radius={[6, 6, 0, 0]} />
          </BarChart>
        </ChartBox>

        <ChartBox title="By collection round" empty={rds.length === 0}>
          <BarChart data={rds} margin={{ left: -20 }}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e3ebe7" />
            <XAxis dataKey="name" tick={{ fontSize: 12 }} /><YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
            <Tooltip /><Legend />
            <Bar dataKey="bags" name="Bags" fill={CHART_COLORS.bags} radius={[6, 6, 0, 0]} />
            <Bar dataKey="contaminated" name="Contaminated bags" fill={CHART_COLORS.contaminated} radius={[6, 6, 0, 0]} />
          </BarChart>
        </ChartBox>
      </div>

      <div className="card" style={{ marginTop: 18 }}>
        <div className="card-head"><h3>What was flagged</h3><span className="small muted">Flag label as shown by the (simulated) scanner</span></div>
        {cats.length === 0 ? <EmptyState title="No flagged items for these filters" /> : (
          <div className="stack" style={{ gap: 12 }}>
            {cats.map((c) => (
              <div key={c.name}>
                <div className="row small" style={{ justifyContent: 'space-between' }}><b>{c.name}</b><span>{c.value}</span></div>
                <div className="bar"><span style={{ width: `${pct(c.value, fItems.length)}%`, background: CHART_COLORS.suspicious }} /></div>
              </div>
            ))}
          </div>
        )}
      </div>
    </>
  );
}
