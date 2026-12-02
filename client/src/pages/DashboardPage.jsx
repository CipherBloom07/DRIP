import { useEffect, useState } from 'react';
import { Activity, CircleAlert, Droplets, Gauge, RefreshCw, Wrench } from 'lucide-react';
import api from '../api.js';

export default function DashboardPage() {
  const [stats, setStats] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  async function loadStats() {
    setError('');
    setLoading(true);
    try {
      const response = await api.get('/dashboard/stats');
      setStats(response.data);
    } catch (requestError) {
      setError(requestError.response?.data?.error || 'Live department data is not available.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { loadStats(); }, []);

  const cards = stats ? [
    { label: 'Registered schemes', value: stats.totalSchemes, icon: Droplets, tone: 'blue' },
    { label: 'Functional schemes', value: `${stats.pctFunctional}%`, icon: Gauge, tone: 'green' },
    { label: 'Open faults', value: stats.totalOpenFaults, icon: CircleAlert, tone: 'amber' },
    { label: 'Overdue maintenance', value: stats.overdueMaintenance, icon: Wrench, tone: 'red' },
  ] : [];

  return (
    <div className="page-stack">
      <div className="page-heading">
        <div>
          <div className="eyebrow">OVERVIEW</div>
          <h1>Department dashboard</h1>
          <p>Current irrigation operations from the DRIP database.</p>
        </div>
        <button className="secondary-button" type="button" onClick={loadStats} disabled={loading}>
          <RefreshCw size={16} className={loading ? 'spin-icon' : ''} /> Refresh
        </button>
      </div>

      {error && <div className="form-alert dashboard-alert" role="alert">{error}</div>}
      {loading && !stats ? (
        <div className="content-card loading-card"><span className="spinner spinner-blue" /> Loading live department data…</div>
      ) : stats ? (
        <>
          <section className="metric-grid" aria-label="Live irrigation performance statistics">
            {cards.map(({ label, value, icon: Icon, tone }) => (
              <article className="metric-card" key={label}>
                <div className={`metric-icon ${tone}`}><Icon size={20} /></div>
                <div className="metric-label">{label}</div>
                <div className="metric-value">{value}</div>
                <div className="metric-caption"><Activity size={13} /> Live database measure</div>
              </article>
            ))}
          </section>
          <section className="content-card">
            <div className="card-heading">
              <div><h2>Faults by priority</h2><p>Open reports currently recorded in the system.</p></div>
            </div>
            {Object.keys(stats.openFaults || {}).length ? (
              <div className="table-scroll">
                <table className="data-table">
                  <thead><tr><th>Priority</th><th>Open faults</th></tr></thead>
                  <tbody>{Object.entries(stats.openFaults).map(([priority, count]) => (
                    <tr key={priority}><td>{priority}</td><td>{count}</td></tr>
                  ))}</tbody>
                </table>
              </div>
            ) : <p className="empty-inline">No open fault records are currently available.</p>}
          </section>
        </>
      ) : (
        <section className="content-card empty-state">
          <div className="empty-icon"><Activity size={24} /></div>
          <h2>Operations data not available yet</h2>
          <p>The dashboard uses live database records and does not display placeholder statistics.</p>
          <button className="secondary-button" type="button" onClick={loadStats}><RefreshCw size={16} /> Try again</button>
        </section>
      )}
      <div className="milestone-note"><span className="note-mark">i</span><p>Authentication and user management are available in this milestone. The remaining operations modules are marked as planned in the navigation.</p></div>
    </div>
  );
}
