import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Play, Plus, CheckCheck, Search, Trash2, Truck } from 'lucide-react';
import { useApp } from '../context/AppContext.jsx';
import { Badge, EmptyState, Field, Modal, PageHeader } from '../components/ui.jsx';
import { fmtDate, pct } from '../utils/helpers.js';

const WORKER_LIST = ['Ravi Kumar', 'Lakshmi Devi', 'Suresh Naik'];
const EMPTY = { name: '', date: new Date().toISOString().slice(0, 10), worker: WORKER_LIST[0], wards: '' };

export default function Rounds() {
  const { rounds, bags, addRound, updateRound, deleteRound, toast, user } = useApp();
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('All');
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [confirmDelete, setConfirmDelete] = useState(null);
  const isAdmin = user?.role === 'admin';

  const term = q.trim().toLowerCase();
  const rows = rounds
    .filter((r) => status === 'All' || r.status === status)
    .filter((r) => !term || `${r.id} ${r.name} ${r.worker} ${r.wards}`.toLowerCase().includes(term))
    .sort((a, b) => b.date.localeCompare(a.date));

  const set = (k) => (e) => { setForm((f) => ({ ...f, [k]: e.target.value })); setErrors((er) => ({ ...er, [k]: '' })); };

  const create = (e) => {
    e.preventDefault();
    const er = {};
    if (form.name.trim().length < 3) er.name = 'Give the round a name (at least 3 characters).';
    if (!form.date) er.date = 'Choose a date.';
    if (!form.wards.trim()) er.wards = 'List the wards or areas covered.';
    setErrors(er);
    if (Object.keys(er).length) return;
    const id = addRound({ ...form, name: form.name.trim(), wards: form.wards.trim() });
    toast(`Round ${id} created`);
    setOpen(false);
    setForm(EMPTY);
  };

  const change = (r, next) => {
    updateRound(r.id, { status: next });
    toast(`${r.id} is now ${next}`);
  };

  const remove = (r) => {
    const used = bags.filter((b) => b.round === r.id).length;
    if (used > 0) { toast(`${r.id} has ${used} bags and cannot be deleted`, 'error'); setConfirmDelete(null); return; }
    deleteRound(r.id);
    toast(`${r.id} deleted`);
    setConfirmDelete(null);
  };

  return (
    <>
      <PageHeader title="Collection Rounds" subtitle="Plan each round, assign a worker and follow it from planned to completed.">
        <button className="btn" onClick={() => setOpen(true)}><Plus size={16} /> New round</button>
      </PageHeader>

      <div className="toolbar">
        <div className="search">
          <Search size={16} />
          <input className="input" placeholder="Search rounds, workers, wards…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search rounds" />
        </div>
        <select className="select" value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Filter by status">
          {['All', 'Planned', 'In Progress', 'Completed'].map((s) => <option key={s}>{s}</option>)}
        </select>
      </div>

      {rows.length === 0 ? (
        <div className="card"><EmptyState icon={Truck} title="No rounds found" text="Create a round or clear the filters." action={<button className="btn sm" onClick={() => { setQ(''); setStatus('All'); }}>Clear filters</button>} /></div>
      ) : (
        <div className="grid cols-2">
          {rows.map((r) => {
            const rb = bags.filter((b) => b.round === r.id);
            const done = rb.filter((b) => !['Registered', 'Scanned'].includes(b.status)).length;
            const flagged = rb.filter((b) => b.status === 'Contaminated').length;
            return (
              <div className="card" key={r.id}>
                <div className="card-head">
                  <div>
                    <h3>{r.name}</h3>
                    <div className="small muted mono">{r.id}</div>
                  </div>
                  <Badge status={r.status}>{r.status}</Badge>
                </div>
                <div className="small muted">{fmtDate(r.date)} · {r.worker} · {r.wards}</div>
                <div style={{ margin: '14px 0 6px' }} className="row small">
                  <span><b>{rb.length}</b> bags</span>
                  <span><b>{done}</b> checked</span>
                  <span style={{ color: flagged ? 'var(--alert)' : undefined }}><b>{flagged}</b> contaminated</span>
                </div>
                <div className="bar"><span style={{ width: `${pct(done, rb.length)}%` }} /></div>
                <div className="row" style={{ marginTop: 16 }}>
                  {r.status === 'Planned' && <button className="btn sm teal" onClick={() => change(r, 'In Progress')}><Play size={14} /> Start round</button>}
                  {r.status === 'In Progress' && <button className="btn sm" onClick={() => change(r, 'Completed')}><CheckCheck size={14} /> Complete round</button>}
                  {r.status === 'Completed' && <button className="btn sm secondary" onClick={() => change(r, 'In Progress')}>Reopen</button>}
                  <Link className="btn sm secondary" to={`/app/bags?round=${r.id}`}>View bags</Link>
                  {isAdmin && <button className="btn sm ghost" onClick={() => setConfirmDelete(r)} aria-label={`Delete ${r.id}`}><Trash2 size={14} /></button>}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {open && (
        <Modal title="Create collection round" onClose={() => setOpen(false)}>
          <form onSubmit={create} noValidate>
            <Field label="Round name *" error={errors.name}><input className="input" value={form.name} onChange={set('name')} placeholder="e.g. Evening Round – Ward 1 to 3" /></Field>
            <div className="form-grid">
              <Field label="Date *" error={errors.date}><input className="input" type="date" value={form.date} onChange={set('date')} /></Field>
              <Field label="Assigned worker"><select className="select" value={form.worker} onChange={set('worker')}>{WORKER_LIST.map((w) => <option key={w}>{w}</option>)}</select></Field>
            </div>
            <Field label="Wards / areas *" error={errors.wards}><input className="input" value={form.wards} onChange={set('wards')} placeholder="e.g. Ward 1, 2, 3" /></Field>
            <div className="modal-actions">
              <button type="button" className="btn secondary" onClick={() => setOpen(false)}>Cancel</button>
              <button type="submit" className="btn">Create round</button>
            </div>
          </form>
        </Modal>
      )}

      {confirmDelete && (
        <Modal title="Delete this round?" onClose={() => setConfirmDelete(null)}>
          <p className="muted" style={{ marginBottom: 16 }}>{confirmDelete.name} ({confirmDelete.id}) will be removed. Rounds that already have bags cannot be deleted.</p>
          <div className="modal-actions">
            <button className="btn secondary" onClick={() => setConfirmDelete(null)}>Cancel</button>
            <button className="btn amber" onClick={() => remove(confirmDelete)}>Delete</button>
          </div>
        </Modal>
      )}
    </>
  );
}
