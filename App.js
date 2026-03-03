import React, { useState } from 'react';
import { BrowserRouter as Router, Routes, Route, useNavigate } from 'react-router-dom';
import axios from 'axios';
import './App.css';

const API_BASE = "http://localhost:8000";

// --- PAGE 1: LOOKER SETUP ---
const Step1LookerAuth = ({ setLookerCreds }) => {
  const [form, setForm] = useState({ url: '', id: '', secret: '' });
  const navigate = useNavigate();

  const handleNext = () => {
    setLookerCreds(form);
    navigate('/dashboards');
  };

  return (
    <div className="card">
      <h2>Step 1: Looker Configuration</h2>
      <div className="form-group">
        <label>Looker Base URL</label>
        <input placeholder="https://your-company.looker.com" onChange={e => setForm({...form, url: e.target.value})} />
      </div>
      <div className="form-group">
        <label>Client ID</label>
        <input placeholder="Enter API Client ID" onChange={e => setForm({...form, id: e.target.value})} />
      </div>
      <div className="form-group">
        <label>Client Secret</label>
        <input type="password" placeholder="••••••••••••" onChange={e => setForm({...form, secret: e.target.value})} />
      </div>
      <button onClick={handleNext}>Fetch Available Dashboards</button>
    </div>
  );
};

// --- PAGE 2: DASHBOARD LIST ---
const Step2DashboardList = ({ lookerCreds, setSelectedDash }) => {
  const [dashboards, setDashboards] = useState([]);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  React.useEffect(() => {
    if(!lookerCreds) { navigate('/'); return; }
    axios.post(`${API_BASE}/looker/dashboards`, {
      looker_url: lookerCreds.url,
      looker_client_id: lookerCreds.id,
      looker_client_secret: lookerCreds.secret
    }).then(res => {
      setDashboards(res.data);
      setLoading(false);
    }).catch(err => alert("Failed to fetch: " + err.message));
  }, [lookerCreds, navigate]);

  const handleMigrate = (dash) => {
    setSelectedDash(dash);
    navigate('/migrate');
  };

  if (loading) return <div className="card"><div className="status-box status-loading">Searching for Dashboards in Looker...</div></div>;

  return (
    <div className="card">
      <h2>Step 2: Select Dashboard</h2>
      <table>
        <thead>
          <tr>
            <th>ID</th>
            <th>Dashboard Title</th>
            <th style={{textAlign: 'right'}}>Action</th>
          </tr>
        </thead>
        <tbody>
          {dashboards.map(d => (
            <tr key={d.id}>
              <td><strong>{d.id}</strong></td>
              <td>{d.title}</td>
              <td style={{textAlign: 'right'}}>
                <button onClick={() => handleMigrate(d)} style={{width: 'auto', padding: '6px 16px'}}>Migrate</button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};

// --- PAGE 3: DOMO CONFIG & MIGRATE ---
const Step3Migrate = ({ lookerCreds, selectedDash }) => {
  const [domoForm, setDomoForm] = useState({ pageId: '', csrf: '', cookie: '' });
  const [datasetName, setDatasetName] = useState('');
  const [datasetId, setDatasetId] = useState('');
  const [status, setStatus] = useState('');

  const runMigration = async () => {
    setStatus('Migrating... Please wait.');
    const payload = {
      looker_url: lookerCreds.url,
      looker_id: selectedDash.id,
      looker_client_id: lookerCreds.id,
      looker_client_secret: lookerCreds.secret,
      domo_page_id: domoForm.pageId,
      domo_cookie: domoForm.cookie,
      domo_csrf: domoForm.csrf,
      dataset_mapping: { [datasetName]: datasetId }
    };

    try {
      const res = await axios.post(`${API_BASE}/migrate`, payload);
      setStatus(`SUCCESS: Migrated ${res.data.results.length} cards successfully.`);
    } catch (err) {
      setStatus('ERROR: ' + (err.response?.data?.detail || err.message));
    }
  };

  const getStatusClass = () => {
    if (status.includes('SUCCESS')) return 'status-success';
    if (status.includes('ERROR')) return 'status-error';
    if (status) return 'status-loading';
    return '';
  };

  return (
    <div className="card">
      <h2>Step 3: Migration Configuration</h2>
      <div style={{color: '#64748b', marginBottom: '20px'}}>Migrating: <strong>{selectedDash?.title}</strong></div>
      
      <div className="form-group">
        <label>Domo Page ID</label>
        <input placeholder="e.g. 650770219" onChange={e => setDomoForm({...domoForm, pageId: e.target.value})} />
      </div>
      <div className="form-group">
        <label>Domo CSRF Token</label>
        <input placeholder="Paste x-csrf-token from network tab" onChange={e => setDomoForm({...domoForm, csrf: e.target.value})} />
      </div>
      <div className="form-group">
        <label>Domo Session Cookies</label>
        <textarea rows="3" placeholder="Paste full cookie string" onChange={e => setDomoForm({...domoForm, cookie: e.target.value})} />
      </div>
      
      <div className="section-divider">Dataset Mapping</div>
      <div className="form-group">
        <label>Looker View Name</label>
        <input placeholder="e.g. rpt_supply_finus_deals" onChange={e => setDatasetName(e.target.value)} />
      </div>
      <div className="form-group">
        <label>Domo Dataset UUID</label>
        <input placeholder="3ac9801f-82e3-44da-a222-5ac175eea8ed" onChange={e => setDatasetId(e.target.value)} />
      </div>

      <button onClick={runMigration} style={{backgroundColor: '#059669', marginTop: '10px'}}>Execute Migration</button>
      
      {status && <div className={`status-box ${getStatusClass()}`}>{status}</div>}
    </div>
  );
};

// --- MAIN APP COMPONENT ---
export default function App() {
  const [lookerCreds, setLookerCreds] = useState(null);
  const [selectedDash, setSelectedDash] = useState(null);

  return (
    <Router>
      <div className="app-wrapper">
        <div className="header">
          <h1>Looker ➔ Domo</h1>
          <p>Dashboard Migration Assistant</p>
        </div>
        <Routes>
          <Route path="/" element={<Step1LookerAuth setLookerCreds={setLookerCreds} />} />
          <Route path="/dashboards" element={<Step2DashboardList lookerCreds={lookerCreds} setSelectedDash={setSelectedDash} />} />
          <Route path="/migrate" element={<Step3Migrate lookerCreds={lookerCreds} selectedDash={selectedDash} />} />
        </Routes>
      </div>
    </Router>
  );
}