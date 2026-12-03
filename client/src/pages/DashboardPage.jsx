import { useEffect, useState } from 'react';
import { NavLink } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  ArrowUpRight,
  CircleAlert,
  Droplets,
  ExternalLink,
  Gauge,
  MapPin,
  RefreshCw,
  Wrench,
  ShieldCheck,
  CheckCircle2,
} from 'lucide-react';
import api from '../api.js';
import Button from '../components/ui/Button.jsx';
import Badge from '../components/ui/Badge.jsx';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '../components/ui/Card.jsx';
import LeafletMap from '../components/ui/LeafletMap.jsx';
import SlideOver from '../components/ui/SlideOver.jsx';

export default function DashboardPage() {
  const [stats, setStats] = useState(null);
  const [schemes, setSchemes] = useState([]);
  const [selectedScheme, setSelectedScheme] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  async function loadData() {
    setError('');
    setLoading(true);
    try {
      const [statsRes, schemesRes] = await Promise.all([
        api.get('/dashboard/stats').catch(err => {
          console.warn('Dashboard stats fallback:', err);
          return { data: null };
        }),
        api.get('/schemes?page=1&pageSize=100').catch(err => {
          console.warn('Schemes list fallback:', err);
          return { data: { schemes: [] } };
        }),
      ]);

      if (statsRes.data) {
        setStats(statsRes.data);
      }
      if (schemesRes.data?.schemes) {
        setSchemes(schemesRes.data.schemes);
      }
    } catch (requestError) {
      setError(requestError.response?.data?.error || 'Live department statistics could not be loaded.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
  }, []);

  // Compute regional breakdown from loaded schemes
  const provincePerformance = schemes.reduce((acc, s) => {
    const prov = s.District?.Province?.name || s.provinceName || 'National';
    if (!acc[prov]) {
      acc[prov] = { total: 0, functional: 0, hectares: 0 };
    }
    acc[prov].total += 1;
    acc[prov].hectares += Number(s.hectares || 0);
    if (s.status === 'Functional') acc[prov].functional += 1;
    return acc;
  }, {});

  const provincialEntries = Object.entries(provincePerformance).sort((a, b) => b[1].total - a[1].total);

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-slate-200/80">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">
              Executive Operations Dashboard
            </h1>
            <Badge tone="blue" size="sm">National Overview</Badge>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Real-time irrigation performance, active scheme health, and fault triage across all provinces.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            onClick={loadData}
            loading={loading}
            icon={RefreshCw}
          >
            Refresh Data
          </Button>
          <NavLink to="/schemes">
            <Button variant="primary" size="sm" icon={Droplets}>
              Scheme Register
            </Button>
          </NavLink>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center justify-between">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0 text-rose-500" />
            <span>{error}</span>
          </div>
          <Button variant="secondary" size="xs" onClick={loadData}>Retry</Button>
        </div>
      )}

      {/* Top Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: Registered Schemes */}
        <Card className="border-l-4 border-l-[#01275f]">
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Registered Schemes</span>
              <div className="w-8 h-8 rounded-md bg-slate-100 text-[#01275f] flex items-center justify-center border border-slate-200/80">
                <Droplets className="w-4 h-4" strokeWidth={1.75} />
              </div>
            </div>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-3xl font-extrabold text-slate-900 font-sans tracking-tight">
                {stats?.totalSchemes ?? schemes.length}
              </span>
              <span className="text-xs text-slate-500 font-medium">schemes on record</span>
            </div>
            <div className="mt-3 flex items-center justify-between text-[11px] text-slate-500 pt-2.5 border-t border-slate-100">
              <span className="flex items-center gap-1 text-emerald-600 font-semibold">
                <CheckCircle2 className="w-3.5 h-3.5" /> Live in PostgreSQL
              </span>
              <NavLink to="/schemes" className="text-brand-600 hover:text-brand-700 font-semibold flex items-center gap-0.5">
                View all <ArrowUpRight className="w-3 h-3" />
              </NavLink>
            </div>
          </CardContent>
        </Card>

        {/* Card 2: Functional Rate */}
        <Card className="border-l-4 border-l-[#02502a]">
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Functional Rate</span>
              <div className="w-8 h-8 rounded-md bg-emerald-50 text-[#02502a] flex items-center justify-center border border-emerald-200/80">
                <Gauge className="w-4 h-4" strokeWidth={1.75} />
              </div>
            </div>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-3xl font-extrabold text-slate-900 font-sans tracking-tight">
                {stats ? `${stats.pctFunctional}%` : '—'}
              </span>
              <span className="text-xs text-slate-500 font-medium">operational capacity</span>
            </div>
            <div className="mt-3 flex items-center justify-between text-[11px] text-slate-500 pt-2.5 border-t border-slate-100">
              <span className="text-slate-500">Target benchmark: 85%</span>
              <Badge tone={Number(stats?.pctFunctional) >= 75 ? 'good' : 'fair'} size="sm">
                {Number(stats?.pctFunctional) >= 75 ? 'Healthy' : 'Needs Intervention'}
              </Badge>
            </div>
          </CardContent>
        </Card>

        {/* Card 3: Open Faults */}
        <Card className="border-l-4 border-l-amber-500">
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Open Faults</span>
              <div className="w-8 h-8 rounded-md bg-amber-50 text-amber-700 flex items-center justify-center border border-amber-200/80">
                <CircleAlert className="w-4 h-4" strokeWidth={1.75} />
              </div>
            </div>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-3xl font-extrabold text-slate-900 font-sans tracking-tight">
                {stats?.totalOpenFaults ?? 0}
              </span>
              <span className="text-xs text-slate-500 font-medium">pending resolution</span>
            </div>
            <div className="mt-3 flex items-center justify-between text-[11px] text-slate-500 pt-2.5 border-t border-slate-100">
              <span className="text-slate-500">Triage priority</span>
              <span className="font-semibold text-amber-600">Requires review</span>
            </div>
          </CardContent>
        </Card>

        {/* Card 4: Overdue Maintenance */}
        <Card className="border-l-4 border-l-rose-500">
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Overdue Maintenance</span>
              <div className="w-8 h-8 rounded-md bg-rose-50 text-rose-700 flex items-center justify-center border border-rose-200/80">
                <Wrench className="w-4 h-4" strokeWidth={1.75} />
              </div>
            </div>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-3xl font-extrabold text-slate-900 font-sans tracking-tight">
                {stats?.overdueMaintenance ?? 0}
              </span>
              <span className="text-xs text-slate-500 font-medium">equipment overdue</span>
            </div>
            <div className="mt-3 flex items-center justify-between text-[11px] text-slate-500 pt-2.5 border-t border-slate-100">
              <NavLink to="/equipment" className="text-rose-600 hover:text-rose-700 font-semibold flex items-center gap-0.5">
                Inspect equipment <ArrowUpRight className="w-3 h-3" />
              </NavLink>
              <Badge tone="poor" size="sm">Action Needed</Badge>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Middle Section: GIS Map & Provincial Performance */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Interactive GIS Scheme Map */}
        <Card className="lg:col-span-8 flex flex-col">
          <CardHeader>
            <div>
              <CardTitle className="flex items-center gap-2">
                <MapPin className="w-4 h-4 text-brand-600" />
                <span>Geographic Scheme Distribution & Status</span>
              </CardTitle>
              <CardDescription>
                Live GPS mapping of irrigation schemes. Click any pin to view operational metadata.
              </CardDescription>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-slate-500">
                {schemes.filter(s => s.gpsLat && s.gpsLng).length} mapped
              </span>
            </div>
          </CardHeader>
          <div className="p-4 flex-1 min-h-[380px]">
            <LeafletMap
              schemes={schemes}
              className="h-[380px]"
              onSelectScheme={(scheme) => setSelectedScheme(scheme)}
            />
          </div>
        </Card>

        {/* Provincial Health & Breakdown */}
        <Card className="lg:col-span-4 flex flex-col">
          <CardHeader>
            <div>
              <CardTitle>Provincial Performance</CardTitle>
              <CardDescription>Scheme density & functional status</CardDescription>
            </div>
          </CardHeader>
          <CardContent className="p-5 flex-1 overflow-y-auto space-y-4">
            {provincialEntries.length > 0 ? (
              provincialEntries.map(([province, data]) => {
                const pct = data.total > 0 ? Math.round((data.functional / data.total) * 100) : 0;
                return (
                  <div key={province} className="space-y-1.5 pb-3 border-b border-slate-100 last:border-0 last:pb-0">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-slate-800">{province}</span>
                      <span className="font-semibold text-slate-600">{pct}% Functional</span>
                    </div>
                    {/* Progress Bar */}
                    <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${
                          pct >= 80 ? 'bg-emerald-500' : pct >= 60 ? 'bg-amber-500' : 'bg-rose-500'
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <div className="flex items-center justify-between text-[10px] text-slate-400">
                      <span>{data.total} total schemes</span>
                      <span>{Math.round(data.hectares)} hectares</span>
                    </div>
                  </div>
                );
              })
            ) : (
              <div className="py-8 text-center text-xs text-slate-400">
                No provincial scheme records available.
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Faults by Priority Section */}
      <Card>
        <CardHeader>
          <div>
            <CardTitle className="flex items-center gap-2">
              <CircleAlert className="w-4 h-4 text-amber-500" />
              <span>Fault Queue by Priority</span>
            </CardTitle>
            <CardDescription>
              Open incident reports currently tracked in the database for field dispatch.
            </CardDescription>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {stats?.openFaults && Object.keys(stats.openFaults).length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-50/75 border-b border-slate-200 text-slate-500 font-bold uppercase tracking-wider">
                    <th className="px-6 py-3">Incident Priority</th>
                    <th className="px-6 py-3">Open Faults</th>
                    <th className="px-6 py-3">SLA Status</th>
                    <th className="px-6 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {Object.entries(stats.openFaults).map(([priority, count]) => (
                    <tr key={priority} className="hover:bg-slate-50/60 transition-colors">
                      <td className="px-6 py-3.5">
                        <Badge tone={priority}>{priority}</Badge>
                      </td>
                      <td className="px-6 py-3.5 font-bold text-slate-800 text-sm">{count}</td>
                      <td className="px-6 py-3.5 text-slate-500">
                        {priority === 'High' || priority === 'Critical' ? (
                          <span className="text-rose-600 font-semibold">Immediate Dispatch</span>
                        ) : (
                          <span className="text-slate-500">Standard Queue</span>
                        )}
                      </td>
                      <td className="px-6 py-3.5 text-right">
                        <Button variant="ghost" size="xs">Review</Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="p-8 text-center text-xs text-slate-500">
              No open fault records are currently recorded.
            </div>
          )}
        </CardContent>
      </Card>

      {/* Scheme Detail Slide-Over Inspector */}
      <SlideOver
        isOpen={Boolean(selectedScheme)}
        onClose={() => setSelectedScheme(null)}
        title={selectedScheme?.name || 'Scheme Overview'}
        subtitle={`District: ${selectedScheme?.District?.name || selectedScheme?.districtName || '—'}`}
      >
        {selectedScheme && (
          <div className="space-y-6">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100">
              <span className="text-xs font-bold text-slate-400 uppercase">Operational Status</span>
              <Badge tone={selectedScheme.status}>{selectedScheme.status}</Badge>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-100">
                <div className="text-[10px] font-bold text-slate-400 uppercase">Irrigated Area</div>
                <div className="text-lg font-extrabold text-slate-900 mt-0.5">{selectedScheme.hectares || '—'} ha</div>
              </div>
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-100">
                <div className="text-[10px] font-bold text-slate-400 uppercase">Beneficiaries</div>
                <div className="text-lg font-extrabold text-slate-900 mt-0.5">{selectedScheme.farmerCount || 0} farmers</div>
              </div>
            </div>

            <div className="space-y-3 text-xs">
              <div className="flex justify-between py-2 border-b border-slate-100">
                <span className="text-slate-500">Water Source:</span>
                <span className="font-semibold text-slate-800">{selectedScheme.waterSource || '—'}</span>
              </div>
              <div className="flex justify-between py-2 border-b border-slate-100">
                <span className="text-slate-500">Established:</span>
                <span className="font-semibold text-slate-800">{selectedScheme.yearEstablished || '—'}</span>
              </div>
              <div className="flex justify-between py-2 border-b border-slate-100">
                <span className="text-slate-500">GPS Coordinates:</span>
                <span className="font-mono text-slate-800">
                  {selectedScheme.gpsLat && selectedScheme.gpsLng
                    ? `${selectedScheme.gpsLat}, ${selectedScheme.gpsLng}`
                    : 'Not recorded'}
                </span>
              </div>
            </div>

            <div className="pt-4 flex gap-2">
              <NavLink to="/schemes" className="flex-1">
                <Button variant="primary" size="sm" className="w-full">
                  Open in Scheme Register
                </Button>
              </NavLink>
            </div>
          </div>
        )}
      </SlideOver>
    </div>
  );
}
