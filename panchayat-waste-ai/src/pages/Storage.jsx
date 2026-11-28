import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ClipboardCheck, PackageCheck, Warehouse } from 'lucide-react';
import { useApp } from '../context/AppContext.jsx';
import { Badge, EmptyState, Field, Notice, PageHeader } from '../components/ui.jsx';
import { fmtDateTime } from '../utils/helpers.js';

const BAYS = ['Bay 1', 'Bay 2', 'Bay 3', 'Quarantine'];
const WORKER_LIST = ['Ravi Kumar', 'Lakshmi Devi', 'Suresh Naik'];

export default function Storage() {
  const { bags, inspections, storeBag, addInspection, toast, user } = useApp();
  const [storeBay, setStoreBay] = useState({}); // bagId -> chosen bay
  const [form, setForm] = useState({ bagId: '', bay: BAYS[0], inspector: user?.name || WORKER_LIST[0], result: 'Clean', note: '' });
  const [errors, setErrors] = useState({});
  const [resultFilter, setResultFilter] = useState('All');

  const waiting = bags.filter((b) => b.storage === 'Not Stored' && b.status !== 'Registered');
  const inStorage = bags.filter((b) => b.storage === 'In Storage');
  const inspectable = bags.filter((b) => b.storage !== 'Not Stored');
  const shownInspections = inspections.filter((i) => resultFilter === 'All' || i.result === resultFilter);

  const set = (k) => (e) => { setForm((f) => ({ ...f, [k]: e.target.value })); setErrors((er) => ({ ...er, [k]: '' })); };

  const store = (b) => {
    const bay = storeBay[b.id] || (b.status === 'Contaminated' ? 'Quarantine' : BAYS[0]);
    storeBag(b.id, bay);
    toast(`${b.id} placed in ${bay}`);
  };

  const submit = (e) => {
    e.preventDefault();
    const er = {};
    if (!form.bagId) er.bagId = 'Choose the bag you inspected.';
    if (form.result !== 'Clean' && form.note.trim().length < 3) er.note = 'Add a short note describing what you found.';
    setErrors(er);
    if (Object.keys(er).length) return;
    addInspection({ ...form, note: form.note.trim() });
    toast(form.result === 'Contaminated' ? `Contamination recorded for ${form.bagId}` : `Inspection saved for ${form.bagId}`, form.result === 'Contaminated' ? 'error' : 'success');
    setForm((f) => ({ ...f, bagId: '', note: '', result: 'Clean' }));
  };

  return (
    <>
      <PageHeader title="Storage Facility Inspection" subtitle="Bags can hide problems until they are stacked in storage. Re-check them here and record what you find." />

      <div className="grid cols-3">
        <div className="card stat teal"><div className="icon"><Warehouse size={20} /></div><div className="value">{inStorage.length}</div><div className="label">Bags in storage</div></div>
        <div className="card stat amber"><div className="icon"><PackageCheck size={20} /></div><div className="value">{waiting.length}</div><div className="label">Scanned, waiting to be stored</div></div>
        <div className="card stat"><div className="icon"><ClipboardCheck size={20} /></div><div className="value">{inspections.length}</div><div className="label">Inspections recorded</div></div>
      </div>

      <div className="grid split" style={{ marginTop: 18 }}>
        <div className="card">
          <div className="card-head"><h3>Bags waiting to be stored</h3></div>
          {waiting.length === 0 ? <EmptyState icon={PackageCheck} title="Nothing waiting" text="Scanned bags that are not yet in storage appear here." /> : (
            <div className="table-wrap">
              <table>
                <thead><tr><th>Bag</th><th>Status</th><th>Place in</th><th /></tr></thead>
                <tbody>
                  {waiting.map((b) => (
                    <tr key={b.id}>
                      <td><Link to={`/app/bags/${b.id}`} className="mono"><b>{b.id}</b></Link><div className="small muted">{b.location}</div></td>
                      <td><Badge status={b.status}>{b.status}</Badge></td>
                      <td>
                        <select className="select" value={storeBay[b.id] || (b.status === 'Contaminated' ? 'Quarantine' : BAYS[0])} onChange={(e) => setStoreBay((s) => ({ ...s, [b.id]: e.target.value }))} aria-label={`Bay for ${b.id}`}>
                          {BAYS.map((bay) => <option key={bay}>{bay}</option>)}
                        </select>
                      </td>
                      <td><button className="btn sm" onClick={() => store(b)}>Store</button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <form className="card" onSubmit={submit} noValidate>
          <div className="card-head"><h3>Record an inspection</h3></div>
          <Field label="Bag *" error={errors.bagId}>
            <select className="select" value={form.bagId} onChange={set('bagId')}>
              <option value="">Select a stored bag…</option>
              {inspectable.map((b) => <option key={b.id} value={b.id}>{b.id} – {b.storage}</option>)}
            </select>
          </Field>
          <div className="form-grid">
            <Field label="Bay"><select className="select" value={form.bay} onChange={set('bay')}>{BAYS.map((b) => <option key={b}>{b}</option>)}</select></Field>
            <Field label="Inspector"><select className="select" value={form.inspector} onChange={set('inspector')}>{[...new Set([form.inspector, ...WORKER_LIST])].map((w) => <option key={w}>{w}</option>)}</select></Field>
          </div>
          <Field label="Result">
            <select className="select" value={form.result} onChange={set('result')}>
              <option>Clean</option><option>Contaminated</option><option>Needs Review</option>
            </select>
          </Field>
          <Field label={`Note${form.result === 'Clean' ? ' (optional)' : ' *'}`} error={errors.note}>
            <textarea className="textarea" value={form.note} onChange={set('note')} placeholder="What did you see or check?" />
          </Field>
          <button className="btn" type="submit">Save inspection</button>
          <div style={{ marginTop: 12 }}>
            <Notice type="info">Only mark a bag Contaminated after a person has physically checked it.</Notice>
          </div>
        </form>
      </div>

      <div className="card" style={{ marginTop: 18 }}>
        <div className="card-head">
          <h3>Inspection log</h3>
          <select className="select" style={{ width: 'auto' }} value={resultFilter} onChange={(e) => setResultFilter(e.target.value)} aria-label="Filter inspections">
            {['All', 'Clean', 'Contaminated', 'Needs Review'].map((r) => <option key={r}>{r}</option>)}
          </select>
        </div>
        {shownInspections.length === 0 ? <EmptyState title="No inspections yet" /> : (
          <div className="table-wrap">
            <table>
              <thead><tr><th>When</th><th>Bag</th><th>Bay</th><th>Inspector</th><th>Result</th><th>Note</th></tr></thead>
              <tbody>
                {shownInspections.map((i) => (
                  <tr key={i.id}>
                    <td className="small">{fmtDateTime(i.at)}</td>
                    <td><Link to={`/app/bags/${i.bagId}`} className="mono"><b>{i.bagId}</b></Link></td>
                    <td>{i.bay}</td><td>{i.inspector}</td>
                    <td><Badge status={i.result}>{i.result}</Badge></td>
                    <td className="small muted">{i.note || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </>
  );
}
