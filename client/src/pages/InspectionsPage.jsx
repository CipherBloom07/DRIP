import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft, ArrowRight, CalendarDays, Camera, ClipboardCheck, Eye, Plus, X,
} from 'lucide-react';
import api from '../api.js';
import { useAuth } from '../../context/AuthContext.jsx';

const CONDITIONS = ['Good', 'Fair', 'Poor'];
const PAGE_SIZE = 25;
const EMPTY_ITEM = { itemName: '', condition: 'Good', notes: '' };
const EMPTY_FORM = {
  schemeId: '',
  inspectionDate: new Date().toISOString().slice(0, 10),
  notes: '',
  items: [{ ...EMPTY_ITEM }],
};

function conditionClass(condition) {
  return `inspection-condition inspection-condition-${condition.toLowerCase()}`;
}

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
      try {
        const listParams = new URLSearchParams(query);
        listParams.set('page', '1');
        const listResponse = await api.get(`/inspections?${listParams.toString()}`);
        setInspections(listResponse.data.inspections);
        setPagination(listResponse.data.pagination);
      } catch (requestError) {
        setError(requestError.response?.data?.error || 'Inspection was saved, but the register could not be refreshed.');
      }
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
      setNotice('Inspection photos uploaded.');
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
    <div className="page-stack">
      <div className="page-heading">
        <div>
          <div className="eyebrow">FIELD OPERATIONS</div>
          <h1>Inspections</h1>
          <p>Record scheme condition, checklist findings, and supporting site photos.</p>
        </div>
        {canCreate && <button className="primary-button" type="button" onClick={openCreate}><Plus size={17} /> Record inspection</button>}
      </div>

      {notice && <div className="success-banner" role="status">{notice}<button type="button" aria-label="Dismiss message" onClick={() => setNotice('')}><X size={16} /></button></div>}
      {error && <div className="form-alert page-alert" role="alert">{error}</div>}

      <section className="equipment-summary">
        <div className="equipment-summary-icon"><ClipboardCheck size={20} /></div>
        <div><strong>{loading ? '—' : new Intl.NumberFormat().format(pagination.totalItems)}</strong><span>Inspections in current results</span></div>
        <span className="summary-limit">Live register · page {pagination.page} of {Math.max(pagination.totalPages, 1)}</span>
      </section>

      <section className="content-card equipment-register-card">
        <div className="equipment-toolbar inspection-toolbar">
          <label className="filter-control"><span>Scheme</span>
            <select aria-label="Filter inspections by scheme" value={schemeFilter} onChange={event => { setSchemeFilter(event.target.value); setPage(1); }}>
              <option value="">All schemes</option>
              {schemes.map(scheme => <option value={scheme.id} key={scheme.id}>{scheme.name}</option>)}
            </select>
          </label>
          <label className="filter-control"><span>Condition</span>
            <select aria-label="Filter inspections by condition" value={conditionFilter} onChange={event => { setConditionFilter(event.target.value); setPage(1); }}>
              <option value="">All conditions</option>
              {CONDITIONS.map(condition => <option key={condition} value={condition}>{condition}</option>)}
            </select>
          </label>
          <label className="filter-control inspection-date-filter"><span>From</span><input aria-label="Inspection date from" type="date" value={fromDate} onChange={event => { setFromDate(event.target.value); setPage(1); }} /></label>
          <label className="filter-control inspection-date-filter"><span>To</span><input aria-label="Inspection date to" type="date" value={toDate} onChange={event => { setToDate(event.target.value); setPage(1); }} /></label>
          {hasFilters && <button type="button" className="clear-filters" onClick={clearFilters}>Clear filters</button>}
        </div>

        <div className="table-scroll equipment-table-scroll">
          <table className="data-table inspection-table">
            <thead><tr><th>Inspection</th><th>Scheme / location</th><th>Overall condition</th><th>Checklist</th><th>Officer</th><th><span className="sr-only">Actions</span></th></tr></thead>
            <tbody>
              {loading ? <tr><td className="table-message" colSpan="6">Loading inspection register…</td></tr>
                : inspections.length === 0 ? (
                  <tr><td colSpan="6"><div className="equipment-empty">
                    <span className="empty-icon"><ClipboardCheck size={23} /></span>
                    <strong>{hasFilters ? 'No matching inspections' : 'No inspections recorded yet'}</strong>
                    <span>{hasFilters ? 'Try another filter or clear the current filters.' : 'Record a field inspection to begin the register.'}</span>
                    {canCreate && !hasFilters && <button className="secondary-button" type="button" onClick={openCreate}><Plus size={15} /> Record the first inspection</button>}
                  </div></td></tr>
                ) : inspections.map(inspection => (
                  <tr key={inspection.id}>
                    <td><div className="inspection-date-cell"><span className="inspection-row-icon"><CalendarDays size={15} /></span><span><strong>{inspection.inspectionDate}</strong><small>Inspection #{inspection.id}</small></span></div></td>
                    <td><span className="equipment-scheme-name">{inspection.scheme?.name || 'Scheme unavailable'}</span><small className="equipment-location">{inspection.scheme?.district?.name || 'District unavailable'}{inspection.scheme?.district?.province?.name ? ` · ${inspection.scheme.district.province.name}` : ''}</small></td>
                    <td><span className={conditionClass(inspection.overallCondition)}><span />{inspection.overallCondition}</span></td>
                    <td>{inspection.items?.length || 0} items</td>
                    <td>{inspection.officer?.fullName || 'Staff unavailable'}</td>
                    <td><button type="button" className="row-action" aria-label={`View inspection ${inspection.id}`} title="View inspection" onClick={() => showDetails(inspection.id)}><Eye size={16} /></button></td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
        <div className="equipment-table-footer">
          <span>{loading ? 'Loading…' : `${inspections.length} shown · ${new Intl.NumberFormat().format(pagination.totalItems)} total`}</span>
          <div className="pagination-controls">
            <button className="secondary-button" type="button" aria-label="Previous page" disabled={page <= 1 || loading} onClick={() => setPage(current => current - 1)}><ArrowLeft size={15} /> Previous</button>
            <span>Page {page} / {Math.max(pagination.totalPages, 1)}</span>
            <button className="secondary-button" type="button" aria-label="Next page" disabled={loading || page >= pagination.totalPages} onClick={() => setPage(current => current + 1)}>Next <ArrowRight size={15} /></button>
          </div>
        </div>
      </section>

      {formOpen && (
        <div className="modal-backdrop" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget && !saving) setFormOpen(false); }}>
          <section className="equipment-modal inspection-modal" role="dialog" aria-modal="true" aria-labelledby="inspection-modal-title">
            <div className="modal-heading">
              <div><div className="eyebrow">FIELD RECORD</div><h2 id="inspection-modal-title">Record an inspection</h2></div>
              <button type="button" className="icon-button" aria-label="Close dialog" disabled={saving} onClick={() => setFormOpen(false)}><X size={20} /></button>
            </div>
            <form onSubmit={submitInspection}>
              <div className="form-grid equipment-form-grid">
                <label className="field-control"><span>Irrigation scheme</span>
                  <select className="text-input" value={form.schemeId} required onChange={event => setForm(current => ({ ...current, schemeId: event.target.value }))}>
                    <option value="">Select scheme</option>
                    {schemes.map(scheme => <option value={scheme.id} key={scheme.id}>{scheme.name}</option>)}
                  </select>
                </label>
                <label className="field-control"><span>Inspection date</span><input className="text-input" type="date" max={new Date().toISOString().slice(0, 10)} value={form.inspectionDate} required onChange={event => setForm(current => ({ ...current, inspectionDate: event.target.value }))} /></label>
                <div className="field-control full-span inspection-checklist">
                  <div className="inspection-checklist-heading"><span>Checklist</span><small>Overall condition is calculated from the worst item.</small></div>
                  {form.items.map((item, index) => (
                    <div className="inspection-item-input" key={index}>
                      <label className="field-control"><span>Item</span><input className="text-input" required minLength={2} maxLength={150} value={item.itemName} onChange={event => updateItem(index, 'itemName', event.target.value)} placeholder="e.g. Main canal" /></label>
                      <label className="field-control"><span>Condition</span><select className="text-input" value={item.condition} onChange={event => updateItem(index, 'condition', event.target.value)}>{CONDITIONS.map(condition => <option key={condition}>{condition}</option>)}</select></label>
                      <label className="field-control inspection-item-notes"><span>Finding <small>Optional</small></span><input className="text-input" maxLength={2000} value={item.notes} onChange={event => updateItem(index, 'notes', event.target.value)} placeholder="Brief observation" /></label>
                      {form.items.length > 1 && <button className="row-action inspection-remove-item" type="button" aria-label={`Remove checklist item ${index + 1}`} onClick={() => setForm(current => ({ ...current, items: current.items.filter((_, itemIndex) => itemIndex !== index) }))}><X size={16} /></button>}
                    </div>
                  ))}
                  {form.items.length < 50 && <button className="secondary-button inspection-add-item" type="button" onClick={() => setForm(current => ({ ...current, items: [...current.items, { ...EMPTY_ITEM }] }))}><Plus size={15} /> Add checklist item</button>}
                </div>
                <label className="field-control full-span"><span>Inspection notes <small>Optional</small></span><textarea className="text-input equipment-notes-input" maxLength={5000} value={form.notes} onChange={event => setForm(current => ({ ...current, notes: event.target.value }))} placeholder="General observations from the site visit" /></label>
              </div>
              {error && <div className="form-alert" role="alert">{error}</div>}
              <div className="modal-actions">
                <button className="secondary-button" type="button" disabled={saving} onClick={() => setFormOpen(false)}>Cancel</button>
                <button className="primary-button" type="submit" disabled={saving}>{saving ? 'Saving…' : 'Save inspection'}</button>
              </div>
            </form>
          </section>
        </div>
      )}

      {detail && (
        <div className="modal-backdrop" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) setDetail(null); }}>
          <section className="equipment-modal equipment-detail-modal" role="dialog" aria-modal="true" aria-labelledby="inspection-detail-title">
            <div className="modal-heading">
              <div><div className="eyebrow">INSPECTION RECORD</div><h2 id="inspection-detail-title">{detail.loading ? 'Loading inspection…' : `Inspection #${detail.id}`}</h2></div>
              <button type="button" className="icon-button" aria-label="Close details" onClick={() => setDetail(null)}><X size={20} /></button>
            </div>
            {detail.loading ? <div className="scheme-detail-loading">Loading inspection details…</div> : (
              <>
                <div className="equipment-detail-status"><span className={conditionClass(detail.overallCondition)}><span />{detail.overallCondition}</span><span><CalendarDays size={13} /> {detail.inspectionDate}</span></div>
                <div className="equipment-detail-grid">
                  <DetailItem label="Scheme" value={detail.scheme?.name} />
                  <DetailItem label="District" value={detail.scheme?.district?.name} />
                  <DetailItem label="Province" value={detail.scheme?.district?.province?.name} />
                  <DetailItem label="Officer" value={detail.officer?.fullName} />
                  <DetailItem label="Notes" value={detail.notes} />
                </div>
                <div className="equipment-service-heading"><div><h3>Checklist</h3><span>{detail.items.length} recorded items</span></div></div>
                <div className="inspection-checklist-results">
                  {detail.items.map(item => <article className="inspection-result-item" key={item.id}>
                    <div><strong>{item.itemName}</strong>{item.notes && <span>{item.notes}</span>}</div>
                    <span className={conditionClass(item.condition)}><span />{item.condition}</span>
                  </article>)}
                </div>
                <div className="equipment-service-heading"><div><h3>Site photos</h3><span>{detail.photos.length} attached</span></div></div>
                {detail.photos.length > 0 && <div className="inspection-photo-grid">
                  {detail.photos.map(photo => <a href={photo.url} target="_blank" rel="noreferrer" key={photo.id}>
                    <img src={photo.url} alt={photo.originalName || `Inspection ${detail.id} site`} loading="lazy" />
                    <span>{photo.originalName || 'Site photo'}</span>
                  </a>)}
                </div>}
                {canCreate && <form className="inspection-photo-form" onSubmit={uploadPhotos}>
                  <label className="field-control"><span>Add site photos <small>JPEG, PNG or WebP · up to 10 files</small></span><input className="text-input" type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={event => { setPhotoFiles(Array.from(event.target.files || [])); setPhotoError(''); }} /></label>
                  {photoError && <div className="form-alert" role="alert">{photoError}</div>}
                  <div className="inspection-photo-actions">
                    <span>{photoFiles.length ? `${photoFiles.length} file${photoFiles.length === 1 ? '' : 's'} selected` : ''}</span>
                    <button className="primary-button" type="submit" disabled={photoSaving || !photoFiles.length}><Camera size={15} />{photoSaving ? 'Uploading…' : 'Upload photos'}</button>
                  </div>
                </form>}
              </>
            )}
          </section>
        </div>
      )}
    </div>
  );
}

function DetailItem({ label, value }) {
  return <div className="equipment-detail-item"><span>{label}</span><strong>{value == null || value === '' ? '—' : value}</strong></div>;
}
