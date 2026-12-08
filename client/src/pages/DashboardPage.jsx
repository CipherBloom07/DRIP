import { useEffect, useState, useRef, useCallback } from 'react';
import { NavLink } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  ArrowUpRight,
  CircleAlert,
  Download,
  Droplets,
  ExternalLink,
  FileSpreadsheet,
  Gauge,
  MapPin,
  RefreshCw,
  Wrench,
  ShieldCheck,
  CheckCircle2,
  Building2,
} from 'lucide-react';
import api from '../api.js';
import {useAuth} from '../../context/AuthContext.jsx';
import DashboardActivity from '../components/DashboardActivity.jsx';
import HistoricalBaselinePanel from '../components/ui/HistoricalBaselinePanel.jsx';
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

  const {user}=useAuth();
  const [province,setProvince]=useState(''),[district,setDistrict]=useState('');
  const [provinces,setProvinces]=useState([]),[districts,setDistricts]=useState([]),[filterError,setFilterError]=useState('');
  const request=useRef(0);
  useEffect(()=>{let active=true;api.get('/locations/provinces').then(r=>{if(active)setProvinces(r.data.provinces);}).catch(()=>{if(active)setFilterError('Province options unavailable');});return()=>{active=false;};},[]);
  useEffect(()=>{let active=true;setDistricts([]);if(province)api.get('/locations/provinces/'+province+'/districts').then(r=>{if(active)setDistricts(r.data.districts);}).catch(()=>{if(active)setFilterError('District options unavailable');});return()=>{active=false;};},[province]);
  const loadData=useCallback(async(background=false)=>{
    const version=++request.current;
    if(!background)setLoading(true);
    try{
      const params={provinceId:province||undefined,districtId:district||undefined};
      const [statsRes,mapRes]=await Promise.all([api.get('/dashboard/stats',{params}),api.get('/dashboard/map',{params})]);
      if(version===request.current){setStats(statsRes.data);setSchemes(mapRes.data);setError('');}
    }catch(e){if(version===request.current)setError(e.response?.data?.error||'Dashboard unavailable. Last successful snapshot, if any, is shown.');}
    finally{if(version===request.current)setLoading(false);}
  },[province,district]);
  useEffect(()=>{
    setStats(null);setSchemes([]);setSelectedScheme(null);setError('');loadData();
    const refresh=()=>{if(!document.hidden)loadData(true);};
    const timer=setInterval(refresh,60000);
    window.addEventListener('focus',refresh);
    return()=>{++request.current;clearInterval(timer);window.removeEventListener('focus',refresh);};
  },[loadData]);
  const provincialEntries = Object.entries(stats?.provinceStats || {}).sort((a,b)=>b[1].total-a[1].total);

  // Government Audit / Official CSV Export
  function exportProvincialSummaryCSV() {
    if(!stats||error||loading)return;
    const rows=[['Province','Total Schemes','Functional Schemes','Functional Rate (%)','Recorded Area (ha)','Schemes with recorded area'],...provincialEntries.map(([p,d])=>[p,d.total,d.functional,d.total?Math.round(d.functional/d.total*1000)/10:'',d.areaRecorded?d.hectares:'',d.areaRecorded])];
    const cell=v=>{let value=String(v??'');if(/^[=+@\-\t\r]/.test(value))value="'"+value;return '"'+value.replace(/"/g,'""')+'"';};
    const url=URL.createObjectURL(new Blob(['\uFEFF'+rows.map(r=>r.map(cell).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}));
    const link=document.createElement('a');link.href=url;link.download='DRIP_Provincial_Performance_'+new Date().toISOString().slice(0,10)+'.csv';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  }

  return (
    <div className="space-y-6">
      {/* 1. Official Institutional Page Header */}
      <div className="bg-white p-5 rounded-lg border border-slate-200 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider font-mono">
              DEPARTMENT OF IRRIGATION DEVELOPMENT • NATIONAL TELEMETRY
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
              Executive Operations Dashboard
            </h1>
            <Badge tone="navy" size="sm" uppercase>{user?.role==='Admin'?'NATIONAL MONITORING':'ASSIGNED JURISDICTION'}</Badge>
          </div>
          <p className="text-xs text-slate-600 mt-1 max-w-2xl leading-relaxed">
            Consolidated operational registry of national irrigation schemes, mechanical condition audits, and provincial infrastructure performance.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <Button
            variant="secondary"
            size="sm"
            disabled={!stats || !!error || loading}
            onClick={exportProvincialSummaryCSV}
            icon={Download}
          >
            Export CSV
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => loadData()}
            loading={loading}
            icon={RefreshCw}
          >
            Sync Data
          </Button>
          <NavLink to="/schemes">
            <Button variant="primary" size="sm" icon={Droplets}>
              Scheme Register
            </Button>
          </NavLink>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-lg p-4 flex flex-wrap items-end gap-3">
        <label className="field-control">Province<select className="text-input" value={province} onChange={e=>{setProvince(e.target.value);setDistrict('');setFilterError('');}}><option value="">All authorized provinces</option>{provinces.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
        <label className="field-control">District<select className="text-input" disabled={!province} value={district} onChange={e=>setDistrict(e.target.value)}><option value="">All authorized districts</option>{districts.map(d=><option key={d.id} value={d.id}>{d.name}</option>)}</select></label>
        <Button variant="secondary" onClick={()=>{setProvince('');setDistrict('');}}>Clear filters</Button>
        {filterError&&<p role="alert" className="text-xs text-red-700">{filterError}</p>}
      </div>
      {error && (
        <div className="p-4 rounded-md bg-[#fef2f2] border border-[#fecaca] text-[#991b1b] text-xs flex items-center justify-between">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0 text-[#dc2626]" />
            <span className="font-medium">{error}</span>
          </div>
          <Button variant="secondary" size="xs" onClick={loadData}>Retry</Button>
        </div>
      )}

      {/* 2. Structured Government KPI Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: Registered Schemes */}
        <Card className="border-l-4 border-l-[#01275f]">
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-slate-600 uppercase tracking-wider font-mono">
                Total Registered Schemes
              </span>
              <div className="w-7 h-7 rounded bg-slate-100 text-[#01275f] flex items-center justify-center border border-slate-200">
                <Droplets className="w-4 h-4" strokeWidth={1.75} />
              </div>
            </div>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-3xl font-extrabold text-slate-900 font-mono tracking-tight tabular-nums">
                {stats?.totalSchemes ?? '—'}
              </span>
              <span className="text-xs text-slate-500 font-medium">schemes</span>
            </div>
            <div className="mt-3 flex items-center justify-between text-[11px] text-slate-600 pt-2.5 border-t border-slate-100">
              <span className="flex items-center gap-1 text-[#02502a] font-semibold">
                <CheckCircle2 className="w-3.5 h-3.5" /> {error ? 'Data stale' : stats ? 'Database snapshot' : 'Not loaded'}
              </span>
              <NavLink to="/schemes" className="text-[#01275f] hover:text-[#0d59a8] font-semibold flex items-center gap-0.5">
                Full register <ArrowUpRight className="w-3 h-3" />
              </NavLink>
            </div>
          </CardContent>
        </Card>

        {/* Card 2: Functional Rate */}
        <Card className="border-l-4 border-l-[#02502a]">
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-slate-600 uppercase tracking-wider font-mono">
                Functional Scheme Rate
              </span>
              <div className="w-7 h-7 rounded bg-[#ecfdf5] text-[#02502a] flex items-center justify-center border border-[#a7f3d0]">
                <Gauge className="w-4 h-4" strokeWidth={1.75} />
              </div>
            </div>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-3xl font-extrabold text-slate-900 font-mono tracking-tight tabular-nums">
                {stats?.pctFunctional != null ? `${stats.pctFunctional}%` : '—'}
              </span>
              <span className="text-xs text-slate-500 font-medium">of registered schemes</span>
            </div>
            <div className="mt-3 flex items-center justify-between text-[11px] text-slate-600 pt-2.5 border-t border-slate-100">
              <span className="text-slate-500">{stats ? `${stats.functional} fully functional schemes` : 'Awaiting data'}</span>
            </div>
          </CardContent>
        </Card>

        {/* Card 3: Open Faults */}
        <Card className="border-l-4 border-l-[#d97706]">
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-slate-600 uppercase tracking-wider font-mono">
                Open Incident Reports
              </span>
              <div className="w-7 h-7 rounded bg-[#fffbeb] text-[#92400e] flex items-center justify-center border border-[#fde68a]">
                <CircleAlert className="w-4 h-4" strokeWidth={1.75} />
              </div>
            </div>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-3xl font-extrabold text-slate-900 font-mono tracking-tight tabular-nums">
                {stats?.totalOpenFaults ?? '—'}
              </span>
              <span className="text-xs text-slate-500 font-medium">active incidents</span>
            </div>
            <div className="mt-3 flex items-center justify-between text-[11px] text-slate-600 pt-2.5 border-t border-slate-100">
              <span className="text-slate-500">Triage Queue</span>
              <span className="font-semibold text-[#92400e]">{stats ? `${stats.awaitingClosure} awaiting closure` : 'Awaiting data'}</span>
            </div>
          </CardContent>
        </Card>

        {/* Card 4: Overdue Maintenance */}
        <Card className="border-l-4 border-l-[#dc2626]">
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-slate-600 uppercase tracking-wider font-mono">
                Overdue Maintenance
              </span>
              <div className="w-7 h-7 rounded bg-[#fef2f2] text-[#991b1b] flex items-center justify-center border border-[#fecaca]">
                <Wrench className="w-4 h-4" strokeWidth={1.75} />
              </div>
            </div>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-3xl font-extrabold text-slate-900 font-mono tracking-tight tabular-nums">
                {stats?.overdueMaintenance ?? '—'}
              </span>
              <span className="text-xs text-slate-500 font-medium">maintenance tasks</span>
            </div>
            <div className="mt-3 flex items-center justify-between text-[11px] text-slate-600 pt-2.5 border-t border-slate-100">
              <NavLink to="/equipment" className="text-[#991b1b] hover:text-[#7f1d1d] font-semibold flex items-center gap-0.5">
                Inspect equipment <ArrowUpRight className="w-3 h-3" />
              </NavLink>
              <Badge tone="non-functional" size="sm">Audit Alert</Badge>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="text-xs text-slate-500" role="status">{stats?.asOf ? 'Last successful refresh: '+new Date(stats.asOf).toLocaleString() : 'No successful database refresh yet'}{error ? ' — stale or unavailable' : ''}</div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          ['Recorded scheme area',stats?.hectares==null?'—':stats.hectares.toLocaleString()+' ha','Area reported for '+(stats?.areaRecorded??'—')+' schemes','/schemes'],
          ['Equipment in good condition',stats?.goodConditionRate==null?'—':stats.goodConditionRate+'%',(stats?.totalEquipment??'—')+' registered assets','/equipment'],
          ['Inspection coverage',stats?.inspectionCoverage==null?'—':stats.inspectionCoverage+'%',(stats?.totalInspections??'—')+' approved or legacy inspections (all time)','/inspections'],
          ['Fault resolution',stats?.resolutionRate==null?'—':stats.resolutionRate+'%',(stats?.resolvedFaults??'—')+' resolved or closed','/faults'],
          ['Recorded repair costs',stats?.recordedRepairCost==null?'—':stats.recordedRepairCost.toLocaleString(undefined,{minimumFractionDigits:2}),'Recorded fault costs (all time)','/faults'],
          ['Average repair duration',stats?.avgRepairDays==null?'—':stats.avgRepairDays+' days',(stats?.repairSamples??'—')+' dated resolutions','/faults'],
          ['Pending maintenance',stats?.maintenance?.pending??'—','Current pending schedules','/maintenance'],
          ['Completed maintenance',stats?.maintenance?.completed??'—','Current completed tasks (not all historical cycles)','/maintenance'],
        ].map(([label,value,detail,to])=><Card key={label}><CardContent className="p-5"><div className="text-xs font-bold text-slate-600 uppercase">{label}</div><div className="text-2xl font-bold text-slate-900 mt-2">{value}</div><div className="text-xs text-slate-500 mt-2">{detail}</div><NavLink to={to} className="text-xs text-[#01275f] font-semibold mt-3 inline-block">View records</NavLink></CardContent></Card>)}
      </div>

      <section className="bg-white border border-slate-200 rounded-lg p-5">
        <h2 className="font-bold text-slate-900">Sourced irrigation area measurements</h2>
        <p className="text-xs text-slate-500 mt-1">Verified area measurements: {stats?.pairedSchemes??'—'} of {stats?.totalSchemes??'—'} schemes.</p>
        {stats&&stats.pairedSchemes===0&&<div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-md bg-slate-50 border border-slate-200 p-3"><p className="text-xs text-slate-600">No complete area measurements recorded. Update equipped hectares, functional hectares, measurement source and date in the scheme register.</p><NavLink to="/schemes" className="text-xs font-semibold text-[#01275f] underline">Update scheme records</NavLink></div>}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mt-3">{[['Equipped area',stats?.equippedHa,' ha'],['Functional area',stats?.functionalHa,' ha'],['Area functionality',stats?.areaFunctionality,'%']].map(([label,value,unit])=><div key={label} className="border rounded p-3"><p className="text-xs text-slate-500">{label}</p><p className="text-xl font-bold text-[#01275f]">{value==null?'Not recorded':value.toLocaleString()+unit}</p></div>)}</div>
      </section>
      <DashboardActivity province={province} district={district}/>
      {/* 3. GIS Geospatial Map & Provincial Performance Matrix */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Interactive GIS Spatial Overview */}
        <Card className="lg:col-span-8 flex flex-col">
          <CardHeader>
            <div>
              <CardTitle className="flex items-center gap-2">
                <MapPin className="w-4 h-4 text-[#01275f]" strokeWidth={1.75} />
                <span>Irrigation Spatial Registry</span>
              </CardTitle>
              <CardDescription>
                Geographic distribution of scheme coordinates across Zimbabwean provinces with operational status markers.
              </CardDescription>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-mono font-semibold px-2 py-0.5 rounded bg-slate-100 border border-slate-200 text-slate-700">
                {schemes.length} Coordinates Mapped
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

        {/* Provincial Performance Comparison */}
        <Card className="lg:col-span-4 flex flex-col">
          <CardHeader>
            <div>
              <CardTitle>Provincial Performance</CardTitle>
              <CardDescription>Operational breakdown by jurisdiction</CardDescription>
            </div>
          </CardHeader>
          <CardContent className="p-5 flex-1 overflow-y-auto space-y-4">
            {provincialEntries.length > 0 ? (
              provincialEntries.map(([province, data]) => {
                const pct = data.total > 0 ? Math.round((data.functional / data.total) * 100) : 0;
                return (
                  <div key={province} className="space-y-1.5 pb-3 border-b border-slate-100 last:border-0 last:pb-0">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-slate-900">{province}</span>
                      <span className="font-mono font-semibold text-slate-700 tabular-nums">{pct}% Functional</span>
                    </div>
                    {/* Standard High-contrast Progress Bar */}
                    <div className="w-full h-2 bg-slate-100 rounded overflow-hidden border border-slate-200">
                      <div
                        className={`h-full transition-all duration-300 ${
                          pct >= 80 ? 'bg-[#02502a]' : pct >= 60 ? 'bg-[#d97706]' : 'bg-[#dc2626]'
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-slate-500 font-mono">
                      <span>{data.total} registered schemes</span>
                      <span>{data.areaRecorded ? Math.round(data.hectares) : '—'} ha recorded</span>
                    </div>
                  </div>
                );
              })
            ) : (
              <div className="py-8 text-center text-xs text-slate-500">
                {stats ? 'No provincial records currently available in database.' : 'Provincial statistics unavailable.'}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* 4. Priority Fault Incident Triage */}
      <Card>
        <CardHeader>
          <div>
            <CardTitle className="flex items-center gap-2">
              <CircleAlert className="w-4 h-4 text-[#d97706]" strokeWidth={1.75} />
              <span>Incident Triage &amp; Fault Classification</span>
            </CardTitle>
            <CardDescription>
              Open mechanical and electrical incident reports catalogued for departmental maintenance dispatch.
            </CardDescription>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {stats?.openFaults && Object.keys(stats.openFaults).length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-100/90 border-b-2 border-slate-300 text-slate-700 font-bold uppercase tracking-wider text-[11px]">
                    <th className="px-6 py-3">Incident Severity</th>
                    <th className="px-6 py-3">Logged Faults</th>
                    <th className="px-6 py-3">Dispatch priority</th>
                    <th className="px-6 py-3 text-right">Administrative Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {Object.entries(stats.openFaults).map(([priority, count]) => (
                    <tr key={priority} className="hover:bg-slate-50 transition-colors">
                      <td className="px-6 py-3.5">
                        <Badge tone={priority} uppercase size="sm">{priority}</Badge>
                      </td>
                      <td className="px-6 py-3.5 font-bold font-mono text-slate-900 text-sm tabular-nums">
                        {count}
                      </td>
                      <td className="px-6 py-3.5 text-slate-700">
                        {priority === 'High' || priority === 'Critical' ? (
                          <span className="text-[#991b1b] font-semibold flex items-center gap-1.5">
                            <span className="w-2 h-2 rounded-full bg-[#dc2626]"></span>
                            High-priority dispatch
                          </span>
                        ) : (
                          <span className="text-slate-600">Routine review</span>
                        )}
                      </td>
                      <td className="px-6 py-3.5 text-right">
                        <NavLink to="/equipment">
                          <Button variant="secondary" size="xs">View Assets</Button>
                        </NavLink>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="p-8 text-center text-xs text-slate-500">
              {stats ? 'No open fault records are currently recorded.' : 'Fault statistics unavailable.'}
            </div>
          )}
        </CardContent>
      </Card>

      {user?.role==='Admin'&&<HistoricalBaselinePanel />}

      {/* 5. Scheme Detail Slide-Over Inspector */}
      <SlideOver
        isOpen={Boolean(selectedScheme)}
        onClose={() => setSelectedScheme(null)}
        title={selectedScheme?.name || 'Scheme Telemetry Overview'}
        subtitle={`Administrative District: ${selectedScheme?.District?.name || selectedScheme?.districtName || '—'}`}
      >
        {selectedScheme && (
          <div className="space-y-6">
            <div className="flex items-center justify-between pb-4 border-b border-slate-200">
              <span className="text-xs font-bold text-slate-500 uppercase tracking-wider font-mono">
                Official Operational Status
              </span>
              <Badge tone={selectedScheme.status} size="md">{selectedScheme.status}</Badge>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="p-4 rounded-md bg-slate-50 border border-slate-200">
                <div className="text-[11px] font-bold text-slate-500 uppercase font-mono">Irrigated Area</div>
                <div className="text-xl font-extrabold text-slate-900 font-mono mt-1 tabular-nums">
                  {selectedScheme.hectares ?? '—'} ha
                </div>
              </div>
              <div className="p-4 rounded-md bg-slate-50 border border-slate-200">
                <div className="text-[11px] font-bold text-slate-500 uppercase font-mono">Beneficiary Farmers</div>
                <div className="text-xl font-extrabold text-slate-900 font-mono mt-1 tabular-nums">
                  {selectedScheme.farmerCount ?? '—'}
                </div>
              </div>
            </div>

            <div className="space-y-2.5 text-xs">
              <div className="flex justify-between py-2 border-b border-slate-100">
                <span className="text-slate-500 font-medium">Water Source:</span>
                <span className="font-semibold text-slate-900">{selectedScheme.waterSource || '—'}</span>
              </div>
              <div className="flex justify-between py-2 border-b border-slate-100">
                <span className="text-slate-500 font-medium">Year Commissioned:</span>
                <span className="font-mono text-slate-900">{selectedScheme.yearEstablished || '—'}</span>
              </div>
              <div className="flex justify-between py-2 border-b border-slate-100">
                <span className="text-slate-500 font-medium">GPS Coordinates:</span>
                <span className="font-mono text-slate-900">
                  {selectedScheme.gpsLat && selectedScheme.gpsLng
                    ? `${selectedScheme.gpsLat}, ${selectedScheme.gpsLng}`
                    : 'Coordinates unrecorded'}
                </span>
              </div>
              <div className="flex justify-between py-2 border-b border-slate-100">
                <span className="text-slate-500 font-medium">Scheme Identifier:</span>
                <span className="font-mono text-slate-900 bg-slate-100 px-1.5 py-0.5 rounded border border-slate-200">
                  SCH-{String(selectedScheme.id).padStart(4, '0')}
                </span>
              </div>
            </div>

            <div className="pt-4 flex gap-2">
              <NavLink to="/schemes" className="flex-1">
                <Button variant="primary" size="sm" className="w-full">
                  Inspect in National Register
                </Button>
              </NavLink>
            </div>
          </div>
        )}
      </SlideOver>
    </div>
  );
}
