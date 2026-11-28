import { useState } from 'react';
import { Pencil, Plus, RotateCcw, Save, Trash2 } from 'lucide-react';
import { useApp } from '../context/AppContext.jsx';
import { DEFAULT_SETTINGS } from '../data/seed.js';
import { Badge, EmptyState, Field, Modal, Notice, PageHeader } from '../components/ui.jsx';

const EMPTY_CAT = { name: '', description: '', accepted: true, color: '#3f8f87' };

export default function Settings() {
  const { settings, setSettings, categories, addCategory, updateCategory, deleteCategory, resetDemo, toast } = useApp();
  const [draft, setDraft] = useState(settings);
  const [errors, setErrors] = useState({});
  const [catForm, setCatForm] = useState(null); // null = closed; object = open (has id when editing)
  const [catErrors, setCatErrors] = useState({});
  const [confirmReset, setConfirmReset] = useState(false);

  const setD = (k, v) => { setDraft((d) => ({ ...d, [k]: v })); setErrors((e) => ({ ...e, [k]: '' })); };

  const saveSettings = (e) => {
    e.preventDefault();
    const er = {};
    if (draft.panchayat.trim().length < 3) er.panchayat = 'Enter the panchayat name.';
    if (!draft.workerName.trim()) er.workerName = 'Enter a default worker name.';
    if (draft.scanIntervalMs < 500 || draft.scanIntervalMs > 10000) er.scanIntervalMs = 'Use a value between 500 and 10000 ms.';
    setErrors(er);
    if (Object.keys(er).length) { toast('Please fix the highlighted fields', 'error'); return; }
    setSettings({ ...draft, panchayat: draft.panchayat.trim(), workerName: draft.workerName.trim() });
    toast('Settings saved');
  };

  const saveCategory = (e) => {
    e.preventDefault();
    const er = {};
    const name = catForm.name.trim();
    if (name.length < 2) er.name = 'Enter a category name.';
    else if (categories.some((c) => c.name.toLowerCase() === name.toLowerCase() && c.id !== catForm.id)) er.name = 'A category with this name already exists.';
    setCatErrors(er);
    if (Object.keys(er).length) return;
    const data = { name, description: catForm.description.trim(), accepted: catForm.accepted, color: catForm.color };
    if (catForm.id) { updateCategory(catForm.id, data); toast('Category updated'); } else { addCategory(data); toast('Category added'); }
    setCatForm(null);
  };

  const dirty = JSON.stringify(draft) !== JSON.stringify(settings);

  return (
    <>
      <PageHeader title="Settings & Waste Categories" subtitle="Configure the demo and manage the categories the scanner can label." />

      <div className="grid split">
        <form className="card" onSubmit={saveSettings} noValidate>
          <div className="card-head"><h3>General</h3></div>
          <div className="form-grid">
            <Field label="Panchayat name" error={errors.panchayat}><input className="input" value={draft.panchayat} onChange={(e) => setD('panchayat', e.target.value)} /></Field>
            <Field label="Default worker name" error={errors.workerName}><input className="input" value={draft.workerName} onChange={(e) => setD('workerName', e.target.value)} /></Field>
          </div>

          <Field label={`Suspicion threshold: ${Math.round(draft.suspicionThreshold * 100)}%`}>
            <input type="range" min="0.3" max="0.9" step="0.05" value={draft.suspicionThreshold} onChange={(e) => setD('suspicionThreshold', Number(e.target.value))} />
            <span className="small muted">Minimum confidence for the simulator to produce a red box. A real model would use the same setting.</span>
          </Field>

          <Field label="Scan interval (milliseconds)" error={errors.scanIntervalMs}>
            <input className="input" type="number" step="100" value={draft.scanIntervalMs} onChange={(e) => setD('scanIntervalMs', Number(e.target.value))} />
          </Field>

          <Field label="Detection source">
            <select className="select" value={draft.detectionMode} onChange={(e) => setD('detectionMode', e.target.value)}>
              <option value="simulated">Simulated (demo, no AI model)</option>
              <option value="api" disabled>Trained model on the backend (choose it on the Live Scanner page)</option>
            </select>
          </Field>
          <Field label="Backend address (trained model)">
            <input className="input" value={draft.apiUrl} onChange={(e) => setD('apiUrl', e.target.value)} />
            <span className="small muted">Where the Live Scanner finds backend/app.py. Default: http://localhost:8000</span>
          </Field>

          <label className="check" style={{ marginBottom: 16 }}>
            <input type="checkbox" checked={draft.soundAlerts} onChange={(e) => setD('soundAlerts', e.target.checked)} /> Play a sound when something suspicious is flagged
          </label>

          <div className="row">
            <button className="btn" type="submit" disabled={!dirty}><Save size={16} /> Save settings</button>
            <button className="btn ghost" type="button" disabled={!dirty} onClick={() => { setDraft(settings); setErrors({}); }}>Discard changes</button>
          </div>
        </form>

        <div className="stack">
          <div className="card">
            <div className="card-head"><h3>Demo data</h3></div>
            <p className="small muted" style={{ marginBottom: 12 }}>Everything is stored in this browser only. Reset to restore the original sample records before a new demonstration.</p>
            <button className="btn secondary" onClick={() => setConfirmReset(true)}><RotateCcw size={16} /> Reset demo data</button>
          </div>
          <Notice type="info">Settings are saved in browser storage. In Stage 2 they will be stored in the SQLite database via the FastAPI backend.</Notice>
        </div>
      </div>

      <div className="card" style={{ marginTop: 18 }}>
        <div className="card-head">
          <div><h3>Waste categories</h3><div className="card-sub">“Accepted” categories belong in dry waste. Others are treated as unsuitable and shown as suspicious.</div></div>
          <button className="btn sm" onClick={() => { setCatForm({ ...EMPTY_CAT }); setCatErrors({}); }}><Plus size={14} /> Add category</button>
        </div>
        {categories.length === 0 ? <EmptyState title="No categories" text="Add at least one waste category." /> : (
          <div className="table-wrap">
            <table>
              <thead><tr><th>Category</th><th>Description</th><th>Dry-waste status</th><th /></tr></thead>
              <tbody>
                {categories.map((c) => (
                  <tr key={c.id}>
                    <td><span className="row" style={{ flexWrap: 'nowrap' }}><span className="swatch" style={{ background: c.color }} /> <b>{c.name}</b></span></td>
                    <td className="small muted">{c.description || '—'}</td>
                    <td>
                      <button className="btn ghost sm" onClick={() => { updateCategory(c.id, { accepted: !c.accepted }); toast(`${c.name} is now ${!c.accepted ? 'accepted' : 'unsuitable'}`); }} aria-label={`Toggle ${c.name}`}>
                        <Badge tone={c.accepted ? 'green' : 'amber'}>{c.accepted ? 'Accepted' : 'Unsuitable'}</Badge>
                      </button>
                    </td>
                    <td>
                      <div className="row" style={{ flexWrap: 'nowrap', justifyContent: 'flex-end' }}>
                        <button className="icon-btn" onClick={() => { setCatForm({ ...c }); setCatErrors({}); }} aria-label={`Edit ${c.name}`}><Pencil size={16} /></button>
                        <button className="icon-btn" onClick={() => { deleteCategory(c.id); toast(`${c.name} deleted`); }} aria-label={`Delete ${c.name}`}><Trash2 size={16} /></button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {catForm && (
        <Modal title={catForm.id ? 'Edit category' : 'Add category'} onClose={() => setCatForm(null)}>
          <form onSubmit={saveCategory} noValidate>
            <Field label="Name *" error={catErrors.name}><input className="input" value={catForm.name} onChange={(e) => setCatForm({ ...catForm, name: e.target.value })} /></Field>
            <Field label="Description"><textarea className="textarea" value={catForm.description} onChange={(e) => setCatForm({ ...catForm, description: e.target.value })} /></Field>
            <div className="form-grid">
              <Field label="Colour"><input type="color" value={catForm.color} onChange={(e) => setCatForm({ ...catForm, color: e.target.value })} style={{ width: 60, height: 38 }} /></Field>
              <Field label="Belongs in dry waste?">
                <select className="select" value={catForm.accepted ? 'yes' : 'no'} onChange={(e) => setCatForm({ ...catForm, accepted: e.target.value === 'yes' })}>
                  <option value="yes">Yes – accepted</option><option value="no">No – unsuitable</option>
                </select>
              </Field>
            </div>
            <div className="modal-actions">
              <button type="button" className="btn secondary" onClick={() => setCatForm(null)}>Cancel</button>
              <button type="submit" className="btn">Save category</button>
            </div>
          </form>
        </Modal>
      )}

      {confirmReset && (
        <Modal title="Reset demo data?" onClose={() => setConfirmReset(false)}>
          <p className="muted" style={{ marginBottom: 16 }}>All bags, scans, rounds, inspections, categories and settings go back to the original sample data. This cannot be undone.</p>
          <div className="modal-actions">
            <button className="btn secondary" onClick={() => setConfirmReset(false)}>Cancel</button>
            <button className="btn amber" onClick={() => { resetDemo(); setDraft(DEFAULT_SETTINGS); setConfirmReset(false); toast('Demo data restored'); }}>Reset</button>
          </div>
        </Modal>
      )}
    </>
  );
}
