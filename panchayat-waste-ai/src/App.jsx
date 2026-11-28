import { useEffect } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import AppLayout, { RoleGate } from './components/AppLayout.jsx';
import Landing from './pages/Landing.jsx';
import Login from './pages/Login.jsx';
import Dashboard from './pages/Dashboard.jsx';
import Scanner from './pages/Scanner.jsx';
import BagRegister from './pages/BagRegister.jsx';
import Results from './pages/Results.jsx';
import Rounds from './pages/Rounds.jsx';
import Storage from './pages/Storage.jsx';
import BagHistory from './pages/BagHistory.jsx';
import BagDetail from './pages/BagDetail.jsx';
import Analytics from './pages/Analytics.jsx';
import Reports from './pages/Reports.jsx';
import Settings from './pages/Settings.jsx';
import { useApp } from './context/AppContext.jsx';

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  return null;
}

function Home() {
  const { user } = useApp();
  return user ? <Navigate to={user.role === 'admin' ? '/app/dashboard' : '/app/scanner'} replace /> : <Landing />;
}

function NotFound() {
  return (
    <div style={{ padding: 60, textAlign: 'center' }}>
      <h1>Page not found</h1>
      <p className="muted" style={{ margin: '8px 0 18px' }}>That address does not exist in this demo.</p>
      <a className="btn" href="#/">Back to home</a>
    </div>
  );
}

export default function App() {
  return (
    <>
      <ScrollToTop />
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/login" element={<Login />} />
        <Route path="/app" element={<AppLayout />}>
          <Route index element={<Home />} />
          <Route path="dashboard" element={<RoleGate roles={['admin']}><Dashboard /></RoleGate>} />
          <Route path="scanner" element={<Scanner />} />
          <Route path="bags/new" element={<BagRegister />} />
          <Route path="bags" element={<BagHistory />} />
          <Route path="bags/:bagId" element={<BagDetail />} />
          <Route path="results" element={<Results />} />
          <Route path="rounds" element={<Rounds />} />
          <Route path="storage" element={<Storage />} />
          <Route path="analytics" element={<RoleGate roles={['admin']}><Analytics /></RoleGate>} />
          <Route path="reports" element={<RoleGate roles={['admin']}><Reports /></RoleGate>} />
          <Route path="settings" element={<RoleGate roles={['admin']}><Settings /></RoleGate>} />
        </Route>
        <Route path="*" element={<NotFound />} />
      </Routes>
    </>
  );
}
