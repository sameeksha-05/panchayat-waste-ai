import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { PackagePlus } from 'lucide-react';
import { useApp } from '../context/AppContext.jsx';
import { Field, Notice, PageHeader } from '../components/ui.jsx';
import { LOCATIONS } from '../data/seed.js';
import { hotspotCounts, HOTSPOT_LIMIT } from '../utils/helpers.js';

export default function BagRegister() {
  const { registerBag, nextBagId, rounds, bags, toast } = useApp();
  const navigate = useNavigate();
  const openRounds = rounds.filter((r) => r.status !== 'Completed');
  const [form, setForm] = useState({ location: '', round: openRounds.find((r) => r.status === 'In Progress')?.id || '', weightKg: '', notes: '' });
  const [errors, setErrors] = useState({});

  const set = (k) => (e) => { setForm((f) => ({ ...f, [k]: e.target.value })); setErrors((er) => ({ ...er, [k]: '' })); };

  // Repeat-contamination check for the selected location
  const locationCount = form.location ? (hotspotCounts(bags)[form.location] || 0) : 0;
  const isHotspot = locationCount >= HOTSPOT_LIMIT;

  const validate = () => {
    const er = {};
    if (!form.location) er.location = 'Choose the collection location.';
    if (!form.round) er.round = 'Choose a collection round.';
    if (form.weightKg !== '' && (Number(form.weightKg) <= 0 || Number(form.weightKg) > 100)) er.weightKg = 'Enter a weight between 0.1 and 100 kg, or leave it empty.';
    if (form.notes.length > 200) er.notes = 'Keep notes under 200 characters.';
    setErrors(er);
    return Object.keys(er).length === 0;
  };

  const submit = (e) => {
    e.preventDefault();
    if (!validate()) { toast('Please fix the highlighted fields', 'error'); return; }
    const bag = registerBag(form);
    toast(`${bag.id} registered`);
    navigate(`/app/scanner?bag=${bag.id}`, { state: { registeredId: bag.id } });
  };

  return (
    <>
      <PageHeader title="Register a Bag" subtitle="Every collected bag gets a unique ID so it can be traced from the household to storage." />

      <div className="grid split">
        <form className="card" onSubmit={submit} noValidate>
          <div className="notice info" style={{ marginBottom: 16 }}>
            <PackagePlus size={18} />
            <div>Next bag ID: <b className="mono">{nextBagId()}</b> (assigned automatically)</div>
          </div>

          <div className="form-grid">
            <Field label="Collection location *" error={errors.location}>
              <select className="select" value={form.location} onChange={set('location')}>
                <option value="">Select location…</option>
                {LOCATIONS.map((l) => <option key={l}>{l}</option>)}
              </select>
            </Field>
            <Field label="Collection round *" error={errors.round}>
              <select className="select" value={form.round} onChange={set('round')}>
                <option value="">Select round…</option>
                {openRounds.map((r) => <option key={r.id} value={r.id}>{r.id} – {r.name}</option>)}
              </select>
            </Field>
            <Field label="Approx. weight (kg)" error={errors.weightKg}>
              <input className="input" type="number" step="0.1" min="0" value={form.weightKg} onChange={set('weightKg')} placeholder="e.g. 4.5" />
            </Field>
          </div>

          {isHotspot && (
            <div style={{ marginBottom: 14 }}>
              <Notice type="warn">
                <b>Repeat contamination:</b> this location had {locationCount} contaminated bags recently. Inspect this bag carefully.
              </Notice>
            </div>
          )}

          <Field label="Notes (optional)" error={errors.notes}>
            <textarea className="textarea" value={form.notes} onChange={set('notes')} placeholder="e.g. Bag was tied tightly, smells damp" />
          </Field>

          <div className="row">
            <button type="submit" className="btn"><PackagePlus size={16} /> Register bag</button>
            <button type="button" className="btn ghost" onClick={() => navigate('/app/bags')}>View all bags</button>
          </div>
          {openRounds.length === 0 && (
            <div style={{ marginTop: 14 }}>
              <Notice type="warn">There are no open collection rounds. <Link to="/app/rounds"><b>Create one</b></Link> first.</Notice>
            </div>
          )}
        </form>

        <div className="stack">
          <div className="card">
            <h3>What happens next?</h3>
            <ol className="small muted" style={{ paddingLeft: 18, lineHeight: 1.8 }}>
              <li>Register the bag. The live scanner opens automatically.</li>
              <li>Write the new ID on the bag.</li>
              <li>Press Start Scan and scan the contents.</li>
              <li>Verify any flagged items by hand.</li>
              <li>Store the bag and inspect it later if needed.</li>
            </ol>
          </div>
        </div>
      </div>
    </>
  );
}
