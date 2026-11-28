import { Link } from 'react-router-dom';
import {
  AlertTriangle, ArrowRight, BarChart3, Camera, ClipboardCheck, Eye, History, Leaf, PackagePlus, ScanLine, ShieldCheck, Truck, Warehouse,
} from 'lucide-react';
import { Logo } from '../components/ui.jsx';

const FEATURES = [
  { icon: ScanLine, title: 'Live waste scanner', text: 'Sweep the camera across waste items. Recognised categories get labels and suspicious items get a red box.' },
  { icon: PackagePlus, title: 'Bag registration', text: 'Every bag gets a unique ID, collection location and round so it can be traced later.' },
  { icon: ClipboardCheck, title: 'Verification workflow', text: 'Workers inspect each flagged item and mark it Verified, Contaminated or Unresolved.' },
  { icon: Truck, title: 'Collection rounds', text: 'Plan rounds, assign workers and follow progress from planned to completed.' },
  { icon: Warehouse, title: 'Storage inspection', text: 'Check bags again at the storage facility, where contamination can otherwise go unnoticed.' },
  { icon: History, title: 'Full traceability', text: 'See every event in a bag’s life: collection, scan, verification, storage and inspection.' },
  { icon: BarChart3, title: 'Analytics & reports', text: 'Charts by ward, round and day, plus CSV export for panchayat records.' },
  { icon: ShieldCheck, title: 'Honest by design', text: 'The app never claims to see through paper. Wrapped items are sent for manual checking.' },
];

// The app uses hash routing (#/login), so plain #anchor links would be read as routes.
// Scroll to sections with JavaScript instead.
const scrollTo = (id) => (e) => {
  e.preventDefault();
  document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
};

export default function Landing() {
  return (
    <div className="landing">
      <nav className="l-nav">
        <div className="brand"><Logo /></div>
        <div className="l-links">
          <a href="#/" onClick={scrollTo('problem')} className="hide-sm">Problem</a>
          <a href="#/" onClick={scrollTo('solution')} className="hide-sm">Solution</a>
          <a href="#/" onClick={scrollTo('features')} className="hide-sm">Features</a>
          <Link to="/login" className="btn sm">Demo login</Link>
        </div>
      </nav>

      <header className="l-hero">
        <div className="l-hero-inner">
          <div>
            
            <h1>AI-assisted waste segregation for panchayats</h1>
            <p className="lead">
              Scan dry waste with a phone camera, flag suspicious items such as sanitary products, verify them by hand
              and trace every bag from household to storage.
            </p>
            <div className="l-cta">
              <Link to="/login" className="btn light lg">Open the demo <ArrowRight size={18} /></Link>
              <a href="#/" onClick={scrollTo('solution')} className="btn outline-light lg">How it works</a>
            </div>
          </div>
          <div className="mock" aria-hidden="true">
            <div className="mock-screen">
              <div className="det-box" style={{ left: '8%', top: '22%', width: '30%', height: '30%' }}><span className="tag">Plastic 91%</span></div>
              <div className="det-box suspicious" style={{ left: '46%', top: '34%', width: '28%', height: '34%' }}><span className="tag">Suspicious — Needs Verification</span></div>
              <div className="det-box" style={{ left: '14%', top: '62%', width: '24%', height: '26%' }}><span className="tag">Paper 84%</span></div>
              <div className="scanline" />
              <div className="hud"><span className="pill"><span className="dot rec" /> SCANNING</span><span className="pill" style={{ background: 'rgba(183,121,31,.9)' }}>SIMULATED</span></div>
            </div>
          </div>
        </div>
      </header>

      <section className="section" id="problem">
        <div className="section-inner">
          <h2>The problem</h2>
          <p className="sub">Households hand over dry waste, but some bags hold items that should never be there.</p>
          <div className="grid cols-3">
            <div className="card feature">
              <div className="icon"><AlertTriangle size={22} /></div>
              <h3>Unsuitable items in dry waste</h3>
              <p className="muted">Sanitary products end up mixed with paper and plastic, creating a health risk for workers and spoiling recyclable material.</p>
            </div>
            <div className="card feature">
              <div className="icon"><Eye size={22} /></div>
              <h3>Visible and hidden cases</h3>
              <p className="muted">Some items are partly visible in the bag. Others are completely wrapped in paper and cannot be identified by looking.</p>
            </div>
            <div className="card feature">
              <div className="icon"><Warehouse size={22} /></div>
              <h3>Unnoticed in storage</h3>
              <p className="muted">Once bags are stacked in the storage facility, contamination can go unnoticed until it causes a bigger problem.</p>
            </div>
          </div>
        </div>
      </section>

      <section className="section alt" id="solution">
        <div className="section-inner">
          <h2>The solution</h2>
          <p className="sub">A simple workflow that helps workers find, check and record questionable items.</p>
          <div className="grid cols-4">
            {[
              ['Register', 'Create a bag with a unique ID, location and round.'],
              ['Scan', 'Move the camera across the waste. Suspicious items get red boxes.'],
              ['Verify', 'A worker physically checks each flag and records the result.'],
              ['Trace', 'Store the bag, inspect it later and review its full history.'],
            ].map(([t, d], i) => (
              <div className="card feature" key={t}>
                <div className="step-num">{i + 1}</div>
                <h3>{t}</h3>
                <p className="muted">{d}</p>
              </div>
            ))}
          </div>
          <div style={{ marginTop: 22 }} className="notice info">
            <Camera size={18} />
            <div>
              <b>A note on accuracy.</b> A normal camera cannot see through opaque paper or bags. The system can flag suspicious-looking
              wrapping for manual verification, but it does not claim to detect concealed items. The scanner can run a general-purpose
              object-detection model in the browser (it recognises everyday objects, not waste types) and also has a clearly labelled
              <b> simulated</b> demo mode; a model trained on waste will be added in a later stage.
            </div>
          </div>
        </div>
      </section>

      <section className="section" id="features">
        <div className="section-inner">
          <h2>Features</h2>
          <p className="sub">Everything needed to demonstrate the full workflow, with working navigation and saved demo data.</p>
          <div className="grid cols-4">
            {FEATURES.map(({ icon: Icon, title, text }) => (
              <div className="card feature" key={title}>
                <div className="icon"><Icon size={22} /></div>
                <h3>{title}</h3>
                <p className="muted small">{text}</p>
              </div>
            ))}
          </div>
          <div style={{ marginTop: 30 }}>
            <Link to="/login" className="btn lg">Try the demo <ArrowRight size={18} /></Link>
          </div>
        </div>
      </section>

      <footer className="l-foot">
        GramaClean · AI-Based Waste Segregation and Live Contamination Detection System for Panchayats · College project demo. All data shown is sample data.
      </footer>
    </div>
  );
}
