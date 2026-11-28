import { useEffect, useState } from 'react';
import { CheckCircle2, HelpCircle, ShieldAlert } from 'lucide-react';
import { Badge, SimBadge, Notice } from './ui.jsx';
import { useApp } from '../context/AppContext.jsx';
import { fmtConfidence } from '../utils/helpers.js';

// Panel for inspecting one flagged item and deciding what it is.
// Used on the Scanner page (for live detections) and on the Results page (for saved items).
// `item` can be a saved item (has .status) or a live detection (onDecide handles it).
export default function VerifyPanel({ item, onDecide, onClose }) {
  const { toast } = useApp();
  const [note, setNote] = useState('');

  useEffect(() => { setNote(item?.note || ''); }, [item?.id]);

  if (!item) {
    return (
      <div className="empty" style={{ padding: 24 }}>
        <ShieldAlert size={32} />
        <h4>No item selected</h4>
        <p className="small">Select a flagged item to inspect it and record the outcome.</p>
      </div>
    );
  }

  const decide = (status) => {
    onDecide(item, status, note.trim());
    toast(`Marked as ${status}`, status === 'Contaminated' ? 'error' : 'success');
  };

  return (
    <div className="stack" style={{ gap: 14 }}>
      <div className="row">
        <Badge tone="danger">Suspicious – Needs Verification</Badge>
        {item.source === 'simulated' && <SimBadge />}
        {item.source === 'model' && <Badge tone="teal">Live model</Badge>}
        {item.source === 'api' && <Badge tone="green">Trained model</Badge>}
        {item.source === 'manual' && <Badge tone="amber">Flagged by worker</Badge>}
        {item.status && <Badge status={item.status}>{item.status}</Badge>}
      </div>
      <div>
        <div style={{ fontWeight: 700, fontSize: 17 }}>{item.label}</div>
        <div className="small muted">
          {item.source === 'manual'
            ? 'No confidence score – a worker flagged this by hand.'
            : <>Confidence score: {fmtConfidence(item.confidence)} {item.source === 'simulated' && '(random demo value)'}{(item.source === 'model' || item.source === 'api') && '(from the detection model)'}</>}
        </div>
      </div>
      {item.reason && <Notice type="warn">{item.reason}</Notice>}
      <Notice type="info">
        A camera cannot see inside paper or an opaque bag. This flag only means the item <b>looks suspicious</b>.
        A person must physically check it before it is recorded as contaminated.
      </Notice>
      <div className="field" style={{ marginBottom: 0 }}>
        <label htmlFor="v-note">Worker note (optional)</label>
        <textarea id="v-note" className="textarea" value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Opened wrapper, found a used pad" />
      </div>
      <div className="row">
        <button className="btn" onClick={() => decide('Verified')}><CheckCircle2 size={16} /> Verified (OK)</button>
        <button className="btn danger" onClick={() => decide('Contaminated')}><ShieldAlert size={16} /> Contaminated</button>
        <button className="btn secondary" onClick={() => decide('Unresolved')}><HelpCircle size={16} /> Unresolved</button>
      </div>
      {onClose && <button className="btn ghost sm" onClick={onClose}>Close panel</button>}
    </div>
  );
}
