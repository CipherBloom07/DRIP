import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  Camera,
  CheckCircle2,
  ClipboardCheck,
  Eye,
  FileText,
  Image as ImageIcon,
  MapPin,
  Plus,
  RefreshCw,
  Trash2,
  Upload,
  User,
  Droplets,
  X,
} from 'lucide-react';
import api from '../api.js';
import InspectionFaultPanel from '../components/InspectionFaultPanel.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import Button from '../components/ui/Button.jsx';
import Badge from '../components/ui/Badge.jsx';
import { Card } from '../components/ui/Card.jsx';
import Input from '../components/ui/Input.jsx';
import Select from '../components/ui/Select.jsx';
import Modal from '../components/ui/Modal.jsx';
import SlideOver from '../components/ui/SlideOver.jsx';
import Pagination from '../components/ui/Pagination.jsx';
import EmptyState from '../components/ui/EmptyState.jsx';

const CONDITIONS = ['Good', 'Fair', 'Poor'];
const PAGE_SIZE = 25;
const EMPTY_ITEM = { itemName: '', condition: 'Good', notes: '' };
const EMPTY_FORM = {
  schemeId: '',
  inspectionDate: new Date().toISOString().slice(0, 10),
  notes: '',
  items: [{ ...EMPTY_ITEM }],
};

export default function InspectionsPage() {
  const { user } = useAuth();
  const canCreate = ['Admin', 'Manager', 'Officer', 'FieldOfficer'].includes(user?.role);
  const [inspections, setInspections] = useState([]);
  const [schemes, setSchemes] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, pageSize: PAGE_SIZE, totalItems: 0, totalPages: 0 });
  const [schemeFilter, setSchemeFilter] = useState('');
  const [workflowFilter,setWorkflowFilter]=useState('');
  const [scheduleChange,setScheduleChange]=useState(null);
  const [conditionFilter, setConditionFilter] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [scheduled,setScheduled]=useState(null);
  const [scheduleOpen,setScheduleOpen]=useState(false),[officers,setOfficers]=useState([]),[schedule,setSchedule]=useState({schemeId:'',officerId:'',scheduledDate:''}),[reviewNote,setReviewNote]=useState('');
  const manager=['Admin','Manager','Officer'].includes(user?.role);
  async function openScheduleChange(action){
    setError('');
    try{const r=action==='reschedule'?await api.get('/inspections/officers'):null;if(r)setOfficers(r.data.officers);
    setScheduleChange({action,id:detail.id,expectedRevision:detail.revision,scheduledDate:detail.scheduledDate,officerId:String(detail.officer?.id||''),note:''});
    }catch(e){setError(e.response?.data?.error||'Unable to load officers');}
  }
  async function saveScheduleChange(e){
    e.preventDefault();setSaving(true);setError('');
    try{await api.post('/inspections/'+scheduleChange.id+'/schedule',{...scheduleChange,officerId:Number(scheduleChange.officerId)});const id=scheduleChange.id;setScheduleChange(null);await showDetails(id);const r=await api.get('/inspections?'+query);setInspections(r.data.inspections);setPagination(r.data.pagination);setNotice('Inspection schedule updated');}catch(e){setError(e.response?.data?.error||'Schedule change failed');}finally{setSaving(false);}
  }
  async function openSchedule(){setError('');try{const r=await api.get('/inspections/officers');setOfficers(r.data.officers);setScheduleOpen(true);}catch(e){setError(e.response?.data?.error||'Unable to load officers');}}
  async function saveSchedule(e){e.preventDefault();setSaving(true);try{await api.post('/inspections/schedule',{...schedule,schemeId:Number(schedule.schemeId),officerId:Number(schedule.officerId)});setScheduleOpen(false);setNotice('Inspection scheduled');const r=await api.get('/inspections?'+query);setInspections(r.data.inspections);setPagination(r.data.pagination);}catch(e){setError(e.response?.data?.error||'Schedule failed');}finally{setSaving(false);}}
  async function review(decision){setSaving(true);try{await api.post('/inspections/'+detail.id+'/review',{decision,note:reviewNote,expectedRevision:detail.revision});setReviewNote('');await showDetails(detail.id);const r=await api.get('/inspections?'+query);setInspections(r.data.inspections);setPagination(r.data.pagination);}catch(e){setError(e.response?.data?.error||'Review failed');}finally{setSaving(false);}}
  function editScheduled(){setScheduled(detail);setForm({schemeId:String(detail.schemeId),inspectionDate:new Date().toISOString().slice(0,10),notes:detail.notes||'',items:detail.items?.length?detail.items.map(i=>({itemName:i.itemName,condition:i.condition,notes:i.notes||''})):[{...EMPTY_ITEM}]});setDetail(null);setFormOpen(true);}
  const [form, setForm] = useState(EMPTY_FORM);
  const [detail, setDetail] = useState(null);
  const [photoFiles, setPhotoFiles] = useState([]);
  const [photoSaving, setPhotoSaving] = useState(false);
  const [photoError, setPhotoError] = useState('');

  useEffect(() => {
    let active = true;
    (async()=>{try{let all=[],page=1;while(active){const {data}=await api.get('/schemes',{params:{page,pageSize:100}});all.push(...data.schemes);if(page>=data.pagination.totalPages)break;page++;}if(active)setSchemes(all);}catch(err){if(active)setError('Could not load scheme list');}})();
    return () => { active = false; };
  }, []);

  const query = useMemo(() => {
    const params = new URLSearchParams({
      page: String(page),
      pageSize: String(PAGE_SIZE),
    });
    if (schemeFilter) params.set('schemeId', schemeFilter);
    if(workflowFilter)params.set('reviewStatus',workflowFilter);
    if (conditionFilter) params.set('overallCondition', conditionFilter);
    if (fromDate) params.set('fromDate', fromDate);
    if (toDate) params.set('toDate', toDate);
    return params.toString();
  }, [page, schemeFilter, conditionFilter, fromDate, toDate,workflowFilter]);

  useEffect(() => {
    let active = true;
    const timer = setTimeout(async () => {
      setLoading(true);
      setError('');
      try {
        const response = await api.get(`/inspections?${query}`);
        if (!active) return;
        setInspections(response.data.inspections);
        setPagination(response.data.pagination);
      } catch (requestError) {
        if (active) setError(requestError.response?.data?.error || 'Could not load inspection logs.');
      } finally {
        if (active) setLoading(false);
      }
    }, 120);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [query]);

  function openCreate() {
    setScheduled(null);
    setForm({ ...EMPTY_FORM, items: [{ ...EMPTY_ITEM }] });
    setError('');
    setNotice('');
    setFormOpen(true);
  }

  async function submitInspection(event) {
    event.preventDefault();
    setSaving(true);
    setError('');
    try {
      const response = await api.post(scheduled?'/inspections/'+scheduled.id+'/submit':'/inspections', {
        ...(scheduled?{expectedRevision:scheduled.revision}:{}),
        schemeId: Number(form.schemeId),
        inspectionDate: form.inspectionDate,
        notes: form.notes.trim() || null,
        items: form.items.map(item => ({
          itemName: item.itemName.trim(),
          condition: item.condition,
          notes: item.notes.trim() || null,
        })),
      });
      setFormOpen(false);
      setForm({ ...EMPTY_FORM, items: [{ ...EMPTY_ITEM }] });
      setNotice('Field inspection recorded successfully.');
      setPage(1);
      if(scheduled)await showDetails(scheduled.id);else setDetail(response.data.inspection);
      setScheduled(null);
      const listParams = new URLSearchParams(query);
      listParams.set('page', '1');
      const listResponse = await api.get(`/inspections?${listParams.toString()}`);
      setInspections(listResponse.data.inspections);
      setPagination(listResponse.data.pagination);
    } catch (requestError) {
      setError(requestError.response?.data?.error || 'Could not save the inspection.');
    } finally {
      setSaving(false);
    }
  }

  async function showDetails(id) {
    setDetail({ loading: true });
    setPhotoError('');
    setReviewNote('');
    setPhotoFiles([]);
    try {
      const response = await api.get(`/inspections/${id}`);
      setDetail(response.data.inspection);
    } catch (requestError) {
      setDetail(null);
      setError(requestError.response?.data?.error || 'Could not load inspection details.');
    }
  }

  async function uploadPhotos(event) {
    event.preventDefault();
    if (!detail || !photoFiles.length) return;
    if (photoFiles.length > 10) {
      setPhotoError('Select no more than 10 photos per upload.');
      return;
    }
    setPhotoSaving(true);
    setPhotoError('');
    const data = new FormData();
    photoFiles.forEach(file => data.append('photos', file));
    try {
      await api.post(`/inspections/${detail.id}/photos`, data, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      const response = await api.get(`/inspections/${detail.id}`);
      setDetail(response.data.inspection);
      setPhotoFiles([]);
      setNotice('Inspection site photos uploaded successfully.');
    } catch (requestError) {
      setPhotoError(requestError.response?.data?.error || 'Could not upload inspection photos.');
    } finally {
      setPhotoSaving(false);
    }
  }

  function clearFilters() {
    setSchemeFilter('');
    setConditionFilter('');
    setWorkflowFilter('');
    setFromDate('');
    setToDate('');
    setPage(1);
  }

  const hasFilters = workflowFilter || schemeFilter || conditionFilter || fromDate || toDate;

  return (
    <div className="space-y-6">
      {/* 1. Official Institutional Page Header */}
      <div className="bg-white p-5 rounded-lg border border-slate-200 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider font-mono">
              DEPARTMENT OF IRRIGATION DEVELOPMENT • COMPLIANCE AUDITING
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
              Field Inspections &amp; Site Audits
            </h1>
            <Badge tone="navy" size="sm" uppercase>{pagination.totalItems} Audits On Record</Badge>
          </div>
          <p className="text-xs text-slate-600 mt-1 max-w-2xl leading-relaxed">
            Standardized technical checklists, on-site mechanical inspections, photographic evidence, and official officer sign-offs.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {manager&&<Button variant="secondary" onClick={openSchedule}>Schedule inspection</Button>}
          {canCreate && (
            <Button
              variant="primary"
              size="sm"
              icon={Plus}
              onClick={openCreate}
            >
              Log Field Inspection
            </Button>
          )}
        </div>
      </div>

      {notice && (
        <div className="p-4 rounded-md bg-[#ecfdf5] border border-[#a7f3d0] text-[#02502a] text-xs flex items-center justify-between">
          <div className="flex items-center gap-2 font-medium">
            <CheckCircle2 className="w-4 h-4 text-[#02502a] shrink-0" strokeWidth={1.75} />
            <span>{notice}</span>
          </div>
          <button type="button" onClick={() => setNotice('')} className="text-[#02502a] hover:opacity-75 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {error && (
        <div className="p-4 rounded-md bg-[#fef2f2] border border-[#fecaca] text-[#991b1b] text-xs flex items-center justify-between">
          <div className="flex items-center gap-2 font-medium">
            <AlertTriangle className="w-4 h-4 text-[#dc2626] shrink-0" strokeWidth={1.75} />
            <span>{error}</span>
          </div>
          <button type="button" onClick={() => setError('')} className="text-[#991b1b] hover:opacity-75 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* 2. Main Table Card with Toolbar */}
      <Card>
        <div className="p-4 bg-slate-50 border-b border-slate-200 flex flex-col lg:flex-row items-stretch lg:items-center gap-3 justify-between">
          <div className="flex-1 flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            {/* Scheme Filter */}
            <select
              value={schemeFilter}
              onChange={e => { setSchemeFilter(e.target.value); setPage(1); }}
              className="px-3 py-1.5 bg-white border border-slate-300 rounded-md text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#01275f]/20 focus:border-[#01275f] max-w-xs"
            >
              <option value="">All Schemes</option>
              {schemes.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>

            <select aria-label="Workflow status" className="text-input" value={workflowFilter} onChange={e=>{setWorkflowFilter(e.target.value);setPage(1);}}><option value="">All workflow statuses</option>{['Scheduled','Submitted','Returned','Approved','Legacy','Cancelled'].map(v=><option key={v}>{v}</option>)}</select>
            {/* Condition Filter */}
            <select
              value={conditionFilter}
              onChange={e => { setConditionFilter(e.target.value); setPage(1); }}
              className="px-3 py-1.5 bg-white border border-slate-300 rounded-md text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#01275f]/20 focus:border-[#01275f]"
            >
              <option value="">All Assessed Conditions</option>
              {CONDITIONS.map(c => <option key={c} value={c}>{c}</option>)}
            </select>

            {/* Date Filters */}
            <div className="flex items-center gap-2">
              <input
                type="date"
                value={fromDate}
                onChange={e => { setFromDate(e.target.value); setPage(1); }}
                className="px-2.5 py-1.5 bg-white border border-slate-300 rounded-md text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#01275f]/20 font-mono"
                title="From Date"
              />
              <span className="text-xs text-slate-400">to</span>
              <input
                type="date"
                value={toDate}
                onChange={e => { setToDate(e.target.value); setPage(1); }}
                className="px-2.5 py-1.5 bg-white border border-slate-300 rounded-md text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#01275f]/20 font-mono"
                title="To Date"
              />
            </div>
          </div>

          {hasFilters && (
            <Button variant="ghost" size="xs" onClick={clearFilters} icon={X}>
              Clear Filters
            </Button>
          )}
        </div>

        {/* Inspections Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-slate-100/90 border-b-2 border-slate-300 text-slate-700 font-bold uppercase tracking-wider text-[11px]">
                <th className="px-5 py-3">Audit Date</th>
                <th className="px-5 py-3">Irrigation Scheme</th>
                <th className="px-5 py-3">Auditing Officer</th>
                <th className="px-5 py-3">Condition Rating</th>
                <th className="px-5 py-3">Items Audited</th>
                <th className="px-5 py-3">Photos</th>
                <th className="px-5 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {loading ? (
                <tr>
                  <td colSpan="7" className="p-12 text-center text-slate-500">
                    <RefreshCw className="w-5 h-5 animate-spin mx-auto mb-2 text-[#01275f]" />
                    <span className="font-medium">Querying inspection logs...</span>
                  </td>
                </tr>
              ) : inspections.length === 0 ? (
                <tr>
                  <td colSpan="7" className="p-8">
                    <EmptyState
                      icon={ClipboardCheck}
                      title="No inspection records found"
                      description="No field inspections match your current filter criteria."
                      actionLabel={canCreate ? "Record New Inspection" : undefined}
                      onAction={openCreate}
                    />
                  </td>
                </tr>
              ) : (
                inspections.map((insp) => (
                  <tr key={insp.id} className="hover:bg-slate-50 transition-colors group">
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-2 font-bold text-slate-900 font-mono">
                        <Calendar className="w-3.5 h-3.5 text-slate-400" />
                        <span>{insp.inspectionDate}</span>
                      </div>
                      <div className="text-[10px] text-slate-500 font-mono pl-5.5">Log #{insp.id}</div>
                    </td>
                    <td className="px-5 py-3.5 font-medium text-slate-700">
                      <div className="flex items-center gap-1.5 font-semibold text-slate-900">
                        <Droplets className="w-3.5 h-3.5 text-[#0d59a8] shrink-0" strokeWidth={1.75} />
                        <span>{insp.scheme?.name || 'Unknown Scheme'}</span>
                      </div>
                      <div className="text-[11px] text-slate-500 pl-5">
                        {insp.scheme?.district?.name || 'District unassigned'}
                      </div>
                    </td>
                    <td className="px-5 py-3.5 text-slate-700">
                      <div className="flex items-center gap-1.5">
                        <User className="w-3.5 h-3.5 text-slate-400" />
                        <span>{insp.officer?.fullName || 'Field Officer'}</span>
                      </div>
                    </td>
                    <td className="px-5 py-3.5">
                      <Badge tone={insp.overallCondition} size="sm">{insp.reviewStatus==='Scheduled'||insp.reviewStatus==='Cancelled'?'Not assessed':insp.overallCondition}</Badge><div className="text-xs">{insp.reviewStatus}</div>
                    </td>
                    <td className="px-5 py-3.5 font-semibold text-slate-900 font-mono">
                      {insp.items?.length ?? 0} audited
                    </td>
                    <td className="px-5 py-3.5">
                      <span className="inline-flex items-center gap-1 text-slate-700 font-mono">
                        <Camera className="w-3.5 h-3.5 text-slate-400" />
                        <span>{insp.photos?.length ?? 0}</span>
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <Button
                        variant="secondary"
                        size="xs"
                        onClick={() => showDetails(insp.id)}
                        icon={Eye}
                      >
                        Inspect Dossier
                      </Button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <Pagination
          page={page}
          totalPages={pagination.totalPages}
          totalItems={pagination.totalItems}
          pageSize={PAGE_SIZE}
          onPageChange={setPage}
        />
      </Card>

      {/* Inspection Detail SlideOver */}
      <SlideOver
        isOpen={Boolean(detail && !detail.loading)}
        onClose={() => setDetail(null)}
        title={`Audit Report: ${detail?.scheme?.name || 'Scheme'}`}
        subtitle={`Conducted on ${detail?.inspectionDate} by ${detail?.officer?.fullName || 'Officer'}`}
        width="max-w-2xl"
      >
        {detail && (
          <div className="space-y-6">
            <div className="flex items-center justify-between pb-4 border-b border-slate-200">
              <span className="text-xs font-bold text-slate-500 uppercase tracking-wider font-mono">
                Assessed Condition
              </span>
              <Badge tone={detail.overallCondition} size="md">{detail.reviewStatus==='Scheduled'||detail.reviewStatus==='Cancelled'?'Not assessed':detail.overallCondition}</Badge>
            </div>

            {detail.notes && (
              <div className="p-3.5 bg-slate-50 rounded-md border border-slate-200">
                <div className="text-xs font-bold text-slate-700 uppercase tracking-wider font-mono mb-1">
                  Official Officer Observations
                </div>
                <p className="text-xs text-slate-700 leading-relaxed">{detail.notes}</p>
              </div>
            )}

            <section className="border rounded p-3 space-y-2"><strong>Workflow: {detail.reviewStatus}</strong>{manager&&detail.reviewStatus==='Scheduled'&&<div className="flex gap-2"><Button onClick={()=>openScheduleChange('reschedule')}>Reschedule / reassign</Button><Button variant="secondary" onClick={()=>openScheduleChange('cancel')}>Cancel schedule</Button></div>}{detail.scheduledDate&&<p>Scheduled: {detail.scheduledDate}</p>}{detail.reviewNote&&<p>{detail.reviewNote}</p>}{['Scheduled','Returned'].includes(detail.reviewStatus)&&Number(detail.officer?.id)===Number(user?.id)&&<Button onClick={editScheduled}>Capture / revise findings</Button>}{manager&&detail.reviewStatus==='Submitted'&&Number(detail.officer?.id)!==Number(user?.id)&&<><textarea className="text-input" value={reviewNote} onChange={e=>setReviewNote(e.target.value)} placeholder="Technical review note"/><Button disabled={saving||reviewNote.trim().length<10} onClick={()=>review('Approved')}>Approve</Button><Button disabled={saving||reviewNote.trim().length<10} onClick={()=>review('Returned')}>Return</Button></>}</section>
            {/* Checklist Items Table */}
            <div>
              <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider font-mono mb-3 flex items-center gap-1.5">
                <ClipboardCheck className="w-4 h-4 text-[#01275f]" />
                <span>Technical Checklist Items ({detail.items?.length || 0})</span>
              </h3>
              <div className="overflow-hidden border border-slate-200 rounded-md">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-100/90 border-b border-slate-200 text-slate-700 font-bold uppercase tracking-wider text-[11px]">
                      <th className="px-4 py-2.5">Item Checked</th>
                      <th className="px-4 py-2.5">Condition</th>
                      <th className="px-4 py-2.5">Findings</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {detail.items && detail.items.length > 0 ? (
                      detail.items.map((it, idx) => (
                        <tr key={it.id || idx} className="hover:bg-slate-50">
                          <td className="px-4 py-2.5 font-semibold text-slate-900">{it.itemName}</td>
                          <td className="px-4 py-2.5">
                            <Badge tone={it.condition} size="sm">{it.condition}</Badge>
                          </td>
                          <td className="px-4 py-2.5 text-slate-600">{it.notes || '—'}</td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan="3" className="p-4 text-center text-slate-500 text-xs">
                          No checklist line items recorded.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {['Approved','Legacy'].includes(detail.reviewStatus)&&<InspectionFaultPanel key={detail.id} inspection={detail} canReport={['Admin','Manager','Officer'].includes(user?.role)||detail.officer?.id===user?.id} onRefresh={async()=>{const r=await api.get('/inspections/'+detail.id);setDetail(r.data.inspection);}} />}

            {/* Evidence Photos */}
            <div>
              <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider font-mono mb-3 flex items-center gap-1.5">
                <Camera className="w-4 h-4 text-[#01275f]" />
                <span>Photographic Site Evidence ({detail.photos?.length || 0})</span>
              </h3>

              {detail.photos && detail.photos.length > 0 ? (
                <div className="grid grid-cols-2 gap-3 mb-4">
                  {detail.photos.map(photo => (
                    <div key={photo.id} className="relative group rounded-md overflow-hidden border border-slate-200 bg-slate-100">
                      <img
                        src={photo.url}
                        alt={photo.originalName || 'Inspection photo'}
                        className="w-full h-36 object-cover"
                        onError={e => {
                          e.target.onerror = null;
                          e.currentTarget.style.visibility = 'hidden';
                        }}
                      />
                      {photo.caption && (
                        <div className="absolute inset-x-0 bottom-0 bg-slate-950/80 p-1.5 text-[10px] text-white truncate">
                          {photo.caption}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <div className="p-6 text-center text-xs text-slate-500 bg-slate-50 rounded-md border border-dashed border-slate-200 mb-4">
                  No photos attached to this inspection record.
                </div>
              )}

              {/* Upload Site Photos Form */}
              {['Submitted','Returned','Legacy'].includes(detail.reviewStatus)&&(manager||Number(detail.officer?.id)===Number(user?.id))&&<form onSubmit={uploadPhotos} className="p-4 bg-slate-50 rounded-md border border-slate-200 space-y-3">
                <div className="text-xs font-bold text-slate-900 uppercase tracking-wider font-mono flex items-center gap-1.5">
                  <Upload className="w-4 h-4 text-[#01275f]" />
                  <span>Attach Additional Field Photos</span>
                </div>
                <input
                  type="file"
                  multiple
                  accept="image/jpeg,image/png,image/webp"
                  onChange={e => setPhotoFiles(Array.from(e.target.files || []))}
                  className="block w-full text-xs text-slate-500 file:mr-4 file:py-2 file:px-4 file:rounded file:border-0 file:text-xs file:font-semibold file:bg-slate-200 file:text-slate-700 hover:file:bg-slate-300 cursor-pointer"
                />
                {photoError && <p className="text-xs text-[#991b1b]">{photoError}</p>}
                <div className="flex justify-end">
                  <Button
                    variant="primary"
                    size="xs"
                    type="submit"
                    loading={photoSaving}
                    disabled={photoFiles.length === 0}
                  >
                    Upload Photographic Evidence
                  </Button>
                </div>
              </form>}
            </div>
          </div>
        )}
      </SlideOver>

      <Modal isOpen={Boolean(scheduleChange)} onClose={()=>setScheduleChange(null)} title={scheduleChange?.action==='cancel'?'Cancel inspection':'Reschedule inspection'}>{scheduleChange&&<form onSubmit={saveScheduleChange} className="space-y-3">{scheduleChange.action==='reschedule'&&<><Input label="New date" type="date" required value={scheduleChange.scheduledDate} onChange={e=>setScheduleChange(v=>({...v,scheduledDate:e.target.value}))}/><Select label="Officer" required value={scheduleChange.officerId} onChange={e=>setScheduleChange(v=>({...v,officerId:e.target.value}))}>{officers.map(o=><option key={o.id} value={o.id}>{o.full_name}</option>)}</Select></>}<label className="block text-xs font-semibold">Reason<textarea className="text-input w-full" required minLength={10} maxLength={5000} value={scheduleChange.note} onChange={e=>setScheduleChange(v=>({...v,note:e.target.value}))}/></label>{error&&<p role="alert" className="text-red-700 text-xs">{error}</p>}<Button type="submit" disabled={saving||scheduleChange.note.trim().length<10}>Confirm {scheduleChange.action}</Button></form>}</Modal>
      <Modal isOpen={scheduleOpen} onClose={()=>setScheduleOpen(false)} title="Schedule field inspection"><form onSubmit={saveSchedule} className="space-y-3"><Select label="Scheme" required value={schedule.schemeId} onChange={e=>setSchedule(v=>({...v,schemeId:e.target.value}))}><option value="">Select scheme</option>{schemes.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</Select><Select label="Officer" required value={schedule.officerId} onChange={e=>setSchedule(v=>({...v,officerId:e.target.value}))}><option value="">Select officer</option>{officers.map(o=><option key={o.id} value={o.id}>{o.full_name}</option>)}</Select><Input label="Scheduled date" type="date" required value={schedule.scheduledDate} onChange={e=>setSchedule(v=>({...v,scheduledDate:e.target.value}))}/><Button type="submit" disabled={saving}>Schedule</Button></form></Modal>
      {/* Add Inspection Modal */}
      <Modal
        isOpen={formOpen}
        onClose={() => setFormOpen(false)}
        title="Record Field Audit & Inspection"
        description="Fill out the technical inspection log and evaluate individual equipment components."
      >
        <form onSubmit={submitInspection} className="space-y-4">
          <Select
            label="Irrigation Scheme"
            disabled={Boolean(scheduled)}
            required
            value={form.schemeId}
            onChange={e => setForm(f => ({ ...f, schemeId: e.target.value }))}
          >
            <option value="">Select Scheme</option>
            {schemes.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
          </Select>

          <Input
            label="Inspection Date"
            type="date"
            required
            value={form.inspectionDate}
            onChange={e => setForm(f => ({ ...f, inspectionDate: e.target.value }))}
          />

          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5 font-mono">
              Inspector Notes &amp; General Observations
            </label>
            <textarea
              rows={3}
              value={form.notes}
              onChange={e => setForm(f => ({ ...f, notes: e.target.value }))}
              placeholder="Summary of operational status, water level, farmer committee feedback..."
              className="w-full bg-white border border-slate-300 rounded-md text-xs p-2.5 text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#01275f]/20 focus:border-[#01275f]"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-bold text-slate-700 uppercase tracking-wider font-mono">
                Component Checklist Items
              </span>
              <Button
                variant="secondary"
                size="xs"
                icon={Plus}
                onClick={() => setForm(f => ({ ...f, items: [...f.items, { ...EMPTY_ITEM }] }))}
              >
                Add Checklist Item
              </Button>
            </div>

            <div className="space-y-3">
              {form.items.map((item, idx) => (
                <div key={idx} className="p-3 bg-slate-50 rounded-md border border-slate-200 space-y-2">
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      required
                      value={item.itemName}
                      onChange={e => {
                        const val = e.target.value;
                        setForm(f => ({
                          ...f,
                          items: f.items.map((it, i) => i === idx ? { ...it, itemName: val } : it),
                        }));
                      }}
                      placeholder="Component (e.g. Pump Intake Valve, Solar Inverter)"
                      className="flex-1 bg-white border border-slate-300 rounded px-2.5 py-1.5 text-xs text-slate-900"
                    />
                    <select
                      value={item.condition}
                      onChange={e => {
                        const val = e.target.value;
                        setForm(f => ({
                          ...f,
                          items: f.items.map((it, i) => i === idx ? { ...it, condition: val } : it),
                        }));
                      }}
                      className="bg-white border border-slate-300 rounded px-2.5 py-1.5 text-xs text-slate-900"
                    >
                      {CONDITIONS.map(c => <option key={c} value={c}>{c}</option>)}
                    </select>
                    {form.items.length > 1 && (
                      <button
                        type="button"
                        onClick={() => setForm(f => ({ ...f, items: f.items.filter((_, i) => i !== idx) }))}
                        className="text-slate-400 hover:text-[#991b1b] p-1"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                  <input
                    type="text"
                    value={item.notes}
                    onChange={e => {
                      const val = e.target.value;
                      setForm(f => ({
                        ...f,
                        items: f.items.map((it, i) => i === idx ? { ...it, notes: val } : it),
                      }));
                    }}
                    placeholder="Findings or notes on this component..."
                    className="w-full bg-white border border-slate-300 rounded px-2.5 py-1 text-xs text-slate-900"
                  />
                </div>
              ))}
            </div>
          </div>

          <div className="pt-4 flex items-center justify-end gap-3 border-t border-slate-200">
            <Button variant="secondary" onClick={() => setFormOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" type="submit" loading={saving}>
              File Official Inspection
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
