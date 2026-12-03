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
  const [conditionFilter, setConditionFilter] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [detail, setDetail] = useState(null);
  const [photoFiles, setPhotoFiles] = useState([]);
  const [photoSaving, setPhotoSaving] = useState(false);
  const [photoError, setPhotoError] = useState('');

  const query = useMemo(() => {
    const params = new URLSearchParams({ page: String(page), pageSize: String(PAGE_SIZE) });
    if (schemeFilter) params.set('schemeId', schemeFilter);
    if (conditionFilter) params.set('overallCondition', conditionFilter);
    if (fromDate) params.set('fromDate', fromDate);
    if (toDate) params.set('toDate', toDate);
    return params.toString();
  }, [page, schemeFilter, conditionFilter, fromDate, toDate]);

  useEffect(() => {
    let active = true;
    api.get('/schemes?page=1&pageSize=100')
      .then(response => { if (active) setSchemes(response.data.schemes); })
      .catch(requestError => {
        if (active) setError(requestError.response?.data?.error || 'Could not load irrigation schemes.');
      });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    api.get(`/inspections?${query}`)
      .then(response => {
        if (!active) return;
        setInspections(response.data.inspections);
        setPagination(response.data.pagination);
      })
      .catch(requestError => {
        if (active) setError(requestError.response?.data?.error || 'Could not load the inspection register.');
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [query]);

  function updateItem(index, key, value) {
    setForm(current => ({
      ...current,
      items: current.items.map((item, itemIndex) => itemIndex === index ? { ...item, [key]: value } : item),
    }));
  }

  function addItem() {
    setForm(current => ({
      ...current,
      items: [...current.items, { ...EMPTY_ITEM }],
    }));
  }

  function removeItem(index) {
    setForm(current => ({
      ...current,
      items: current.items.filter((_, itemIndex) => itemIndex !== index),
    }));
  }

  function openCreate() {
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
      const response = await api.post('/inspections', {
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
      setNotice('Inspection recorded successfully.');
      setPage(1);
      setDetail(response.data.inspection);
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
    setFromDate('');
    setToDate('');
    setPage(1);
  }

  const hasFilters = schemeFilter || conditionFilter || fromDate || toDate;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-slate-200/80">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">
              Field Inspections & Audits
            </h1>
            <Badge tone="blue" size="sm">{pagination.totalItems} Records</Badge>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Standardized technical checklists, condition ratings, and photographic site evidence.
          </p>
        </div>

        <div className="flex items-center gap-2">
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
        <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center justify-between">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{notice}</span>
          </div>
          <button type="button" onClick={() => setNotice('')} className="text-emerald-500 hover:text-emerald-700">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {error && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center justify-between">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-rose-500 shrink-0" />
            <span>{error}</span>
          </div>
          <button type="button" onClick={() => setError('')} className="text-rose-500 hover:text-rose-700">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Main Table Card with Toolbar */}
      <Card>
        <div className="p-4 bg-slate-50/75 border-b border-slate-200/80 flex flex-col lg:flex-row items-stretch lg:items-center gap-3 justify-between">
          <div className="flex-1 flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            {/* Scheme Filter */}
            <select
              value={schemeFilter}
              onChange={e => { setSchemeFilter(e.target.value); setPage(1); }}
              className="px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 max-w-xs"
            >
              <option value="">All Schemes</option>
              {schemes.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>

            {/* Condition Filter */}
            <select
              value={conditionFilter}
              onChange={e => { setConditionFilter(e.target.value); setPage(1); }}
              className="px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500"
            >
              <option value="">All Overall Conditions</option>
              {CONDITIONS.map(c => <option key={c} value={c}>{c}</option>)}
            </select>

            {/* Date Filters */}
            <div className="flex items-center gap-2">
              <input
                type="date"
                value={fromDate}
                onChange={e => { setFromDate(e.target.value); setPage(1); }}
                className="px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-xs text-slate-700 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
                title="From Date"
              />
              <span className="text-xs text-slate-400">to</span>
              <input
                type="date"
                value={toDate}
                onChange={e => { setToDate(e.target.value); setPage(1); }}
                className="px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-xs text-slate-700 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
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
              <tr className="bg-slate-50/50 border-b border-slate-200 text-slate-500 font-bold uppercase tracking-wider">
                <th className="px-6 py-3">Inspection Date</th>
                <th className="px-6 py-3">Irrigation Scheme</th>
                <th className="px-6 py-3">Inspector</th>
                <th className="px-6 py-3">Overall Rating</th>
                <th className="px-6 py-3">Checklist Items</th>
                <th className="px-6 py-3">Photos</th>
                <th className="px-6 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan="7" className="p-12 text-center text-slate-400">
                    <RefreshCw className="w-5 h-5 animate-spin mx-auto mb-2 text-brand-600" />
                    <span>Loading inspection logs...</span>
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
                  <tr key={insp.id} className="hover:bg-slate-50/70 transition-colors group">
                    <td className="px-6 py-3.5">
                      <div className="flex items-center gap-2 font-bold text-slate-900">
                        <Calendar className="w-3.5 h-3.5 text-slate-400" />
                        <span>{insp.inspectionDate}</span>
                      </div>
                      <div className="text-[10px] text-slate-400 pl-5.5">Log #{insp.id}</div>
                    </td>
                    <td className="px-6 py-3.5 font-medium text-slate-700">
                      <div className="flex items-center gap-1.5 font-semibold text-slate-800">
                        <Droplets className="w-3.5 h-3.5 text-[#0d59a8] shrink-0" strokeWidth={1.75} />
                        <span>{insp.scheme?.name || 'Unknown Scheme'}</span>
                      </div>
                      <div className="text-[10px] text-slate-400 pl-5">
                        {insp.scheme?.district?.name || ''}
                      </div>
                    </td>
                    <td className="px-6 py-3.5 text-slate-700">
                      <div className="flex items-center gap-1.5">
                        <User className="w-3.5 h-3.5 text-slate-400" />
                        <span>{insp.inspector?.fullName || insp.inspector?.username || 'Field Officer'}</span>
                      </div>
                    </td>
                    <td className="px-6 py-3.5">
                      <Badge tone={insp.overallCondition}>{insp.overallCondition}</Badge>
                    </td>
                    <td className="px-6 py-3.5 font-semibold text-slate-700">
                      {insp.items?.length ?? 0} audited
                    </td>
                    <td className="px-6 py-3.5">
                      <span className="inline-flex items-center gap-1 text-slate-600">
                        <Camera className="w-3.5 h-3.5 text-slate-400" />
                        <span>{insp.photos?.length ?? 0}</span>
                      </span>
                    </td>
                    <td className="px-6 py-3.5 text-right">
                      <button
                        type="button"
                        onClick={() => showDetails(insp.id)}
                        className="p-1.5 text-slate-400 hover:text-brand-600 hover:bg-brand-50 rounded-lg transition-colors inline-flex items-center gap-1 font-semibold"
                        title="View Full Report"
                      >
                        <Eye className="w-4 h-4" />
                        <span className="hidden sm:inline">Inspect</span>
                      </button>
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
        title={`Inspection Report: ${detail?.scheme?.name || 'Scheme'}`}
        subtitle={`Conducted on ${detail?.inspectionDate} by ${detail?.inspector?.fullName || detail?.inspector?.username || 'Officer'}`}
        width="max-w-2xl"
      >
        {detail && (
          <div className="space-y-6">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100">
              <span className="text-xs font-bold text-slate-400 uppercase">Overall Assessed Condition</span>
              <Badge tone={detail.overallCondition}>{detail.overallCondition}</Badge>
            </div>

            {detail.notes && (
              <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200/80">
                <div className="text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">Inspector Notes</div>
                <p className="text-xs text-slate-600 leading-relaxed">{detail.notes}</p>
              </div>
            )}

            {/* Checklist Items Table */}
            <div>
              <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider mb-3 flex items-center gap-1.5">
                <ClipboardCheck className="w-4 h-4 text-brand-600" />
                <span>Technical Checklist Items ({detail.items?.length || 0})</span>
              </h3>
              <div className="overflow-hidden border border-slate-200 rounded-xl">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold uppercase tracking-wider">
                      <th className="px-4 py-2.5">Item Checked</th>
                      <th className="px-4 py-2.5">Condition</th>
                      <th className="px-4 py-2.5">Findings</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {detail.items && detail.items.length > 0 ? (
                      detail.items.map((item, idx) => (
                        <tr key={item.id || idx}>
                          <td className="px-4 py-2.5 font-bold text-slate-800">{item.itemName}</td>
                          <td className="px-4 py-2.5">
                            <Badge tone={item.condition} size="sm">{item.condition}</Badge>
                          </td>
                          <td className="px-4 py-2.5 text-slate-600">{item.notes || '—'}</td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan="3" className="px-4 py-4 text-center text-slate-400">No checklist items recorded.</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Site Photos Gallery & Upload */}
            <div>
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                  <Camera className="w-4 h-4 text-brand-600" />
                  <span>Site Photos ({detail.photos?.length || 0})</span>
                </h3>
              </div>

              {/* Photos Grid */}
              {detail.photos && detail.photos.length > 0 ? (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 mb-4">
                  {detail.photos.map((photo, i) => (
                    <div key={photo.id || i} className="group relative rounded-xl overflow-hidden border border-slate-200 bg-slate-100 aspect-video">
                      <img
                        src={photo.url || photo.filePath}
                        alt="Inspection Site Evidence"
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                      />
                    </div>
                  ))}
                </div>
              ) : (
                <div className="py-6 text-center text-xs text-slate-400 bg-slate-50 rounded-xl border border-dashed border-slate-200 mb-4">
                  No photographic site evidence uploaded yet.
                </div>
              )}

              {/* Upload Dropzone Form */}
              <form onSubmit={uploadPhotos} className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-3">
                <div className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                  Attach New Inspection Photos
                </div>
                <input
                  type="file"
                  multiple
                  accept="image/*"
                  onChange={e => setPhotoFiles(Array.from(e.target.files || []))}
                  className="w-full text-xs text-slate-500 file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-brand-50 file:text-brand-700 hover:file:bg-brand-100 cursor-pointer"
                />
                {photoError && <p className="text-xs text-rose-600 font-medium">{photoError}</p>}
                <div className="flex justify-end">
                  <Button
                    variant="primary"
                    size="xs"
                    type="submit"
                    icon={Upload}
                    loading={photoSaving}
                    disabled={photoFiles.length === 0}
                  >
                    Upload {photoFiles.length > 0 ? `(${photoFiles.length}) Photos` : ''}
                  </Button>
                </div>
              </form>
            </div>
          </div>
        )}
      </SlideOver>

      {/* Record New Inspection Modal */}
      <Modal
        isOpen={formOpen}
        onClose={() => setFormOpen(false)}
        title="Log Field Inspection & Checklist"
        description="Record technical audit items, overall condition score, and notes."
        maxWidth="max-w-3xl"
      >
        <form onSubmit={submitInspection} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Select
              label="Irrigation Scheme"
              required
              value={form.schemeId}
              onChange={e => setForm(c => ({ ...c, schemeId: e.target.value }))}
            >
              <option value="">Select Scheme</option>
              {schemes.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
            </Select>

            <Input
              label="Inspection Date"
              type="date"
              required
              value={form.inspectionDate}
              onChange={e => setForm(c => ({ ...c, inspectionDate: e.target.value }))}
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
              General Field Observations & Notes
            </label>
            <textarea
              rows={2}
              value={form.notes}
              onChange={e => setForm(c => ({ ...c, notes: e.target.value }))}
              placeholder="Summary of operational status, weather conditions, or farmer feedback..."
              className="w-full bg-white border border-slate-300 rounded-lg text-xs p-2.5 text-slate-800 focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500"
            />
          </div>

          {/* Checklist Items Builder */}
          <div className="space-y-3 pt-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                Inspection Checklist Items ({form.items.length})
              </label>
              <Button variant="outline" size="xs" icon={Plus} onClick={addItem}>
                Add Item
              </Button>
            </div>

            <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
              {form.items.map((item, index) => (
                <div key={index} className="p-3 bg-slate-50 rounded-xl border border-slate-200 flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                  <div className="flex-1">
                    <input
                      type="text"
                      required
                      placeholder="e.g. Primary Water Pump, Main Canal, Sluice Gate"
                      value={item.itemName}
                      onChange={e => updateItem(index, 'itemName', e.target.value)}
                      className="w-full bg-white border border-slate-300 rounded-lg text-xs px-3 py-1.5 text-slate-800 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
                    />
                  </div>
                  <div className="w-full sm:w-32">
                    <select
                      value={item.condition}
                      onChange={e => updateItem(index, 'condition', e.target.value)}
                      className="w-full bg-white border border-slate-300 rounded-lg text-xs px-3 py-1.5 text-slate-800 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
                    >
                      {CONDITIONS.map(c => <option key={c} value={c}>{c}</option>)}
                    </select>
                  </div>
                  <div className="flex-1">
                    <input
                      type="text"
                      placeholder="Notes on condition..."
                      value={item.notes}
                      onChange={e => updateItem(index, 'notes', e.target.value)}
                      className="w-full bg-white border border-slate-300 rounded-lg text-xs px-3 py-1.5 text-slate-800 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
                    />
                  </div>
                  {form.items.length > 1 && (
                    <button
                      type="button"
                      onClick={() => removeItem(index)}
                      className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg hover:bg-white"
                      title="Remove item"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>

          <div className="pt-4 flex items-center justify-end gap-3 border-t border-slate-100">
            <Button variant="secondary" onClick={() => setFormOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" type="submit" loading={saving}>
              Save Inspection
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
