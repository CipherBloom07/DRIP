import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft, ArrowRight, CalendarDays, Eye, MapPin, Pencil, Plus, Search, Settings2, Wrench, X,
} from 'lucide-react';
import api from '../api.js';
import { useAuth } from '../../context/AuthContext.jsx';

const TYPES = ['Pump', 'Motor', 'Canal', 'Pipe', 'Gate', 'Other'];
const CONDITIONS = ['Good', 'Fair', 'Poor'];
const PAGE_SIZE = 25;

const EMPTY_FORM = {
  schemeId: '',
  type: 'Pump',
  name: '',
  powerSource: '',
  condition: 'Good',
  installationDate: '',
  notes: '',
};

function conditionClass(condition) {
  return `equipment-condition equipment-condition-${condition.toLowerCase()}`;
}

function buildPayload(form) {
  return {
    schemeId: Number(form.schemeId),
    type: form.type,
    name: form.name.trim(),
    powerSource: form.powerSource.trim() || null,
    condition: form.condition,
    installationDate: form.installationDate || null,
    notes: form.notes.trim() || null,
  };
}

export default function EquipmentPage() {
  const { user } = useAuth();
  const canEdit = ['Admin', 'Manager', 'Officer'].includes(user?.role);
  const [equipment, setEquipment] = useState([]);
  const [schemes, setSchemes] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, pageSize: PAGE_SIZE, totalItems: 0, totalPages: 0 });
  const [search, setSearch] = useState('');
  const [schemeFilter, setSchemeFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [conditionFilter, setConditionFilter] = useState('');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [editingEquipment, setEditingEquipment] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [detail, setDetail] = useState(null);
  const [serviceFormOpen, setServiceFormOpen] = useState(false);
  const [serviceDate, setServiceDate] = useState(new Date().toISOString().slice(0, 10));
  const [serviceDescription, setServiceDescription] = useState('');
  const [serviceSaving, setServiceSaving] = useState(false);
  const [serviceError, setServiceError] = useState('');

  const query = useMemo(() => {
    const params = new URLSearchParams({ page: String(page), pageSize: String(PAGE_SIZE) });
    if (search.trim()) params.set('q', search.trim());
    if (schemeFilter) params.set('schemeId', schemeFilter);
    if (typeFilter) params.set('type', typeFilter);
    if (conditionFilter) params.set('condition', conditionFilter);
    return params.toString();
  }, [page, search, schemeFilter, typeFilter, conditionFilter]);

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
    const timer = setTimeout(async () => {
      setLoading(true);
      setError('');
      try {
        const response = await api.get(`/equipment?${query}`);
        if (!active) return;
        setEquipment(response.data.equipment);
        setPagination(response.data.pagination);
      } catch (requestError) {
        if (active) setError(requestError.response?.data?.error || 'Could not load the equipment register.');
      } finally {
        if (active) setLoading(false);
      }
    }, search ? 180 : 0);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [query, search]);

  async function reloadEquipment(pageOverride = page) {
    const params = new URLSearchParams(query);
    params.set('page', String(pageOverride));
    const response = await api.get(`/equipment?${params.toString()}`);
    setEquipment(response.data.equipment);
    setPagination(response.data.pagination);
  }

  function openCreate() {
    setEditingEquipment(null);
    setForm({ ...EMPTY_FORM, schemeId: schemeFilter });
    setError('');
    setNotice('');
    setFormOpen(true);
  }

  function openEdit(item) {
    setEditingEquipment(item);
    setForm({
      schemeId: String(item.schemeId),
      type: item.type,
      name: item.name,
      powerSource: item.powerSource || '',
      condition: item.condition,
      installationDate: item.installationDate || '',
      notes: item.notes || '',
    });
    setError('');
    setNotice('');
    setFormOpen(true);
  }

  async function showDetails(id) {
    setError('');
    setServiceError('');
    setServiceFormOpen(false);
    setDetail({ loading: true });
    try {
      const response = await api.get(`/equipment/${id}`);
      setDetail(response.data);
    } catch (requestError) {
      setDetail(null);
      setError(requestError.response?.data?.error || 'Could not load equipment details.');
    }
  }

  async function submitEquipment(event) {
    event.preventDefault();
    setError('');
    setNotice('');
    setSaving(true);
    try {
      const payload = buildPayload(form);
      const creating = !editingEquipment;
      if (editingEquipment) {
        await api.put(`/equipment/${editingEquipment.id}`, payload);
        setNotice('Equipment details updated.');
      } else {
        await api.post('/equipment', payload);
        setNotice('Equipment added to the register.');
      }
      setFormOpen(false);
      if (creating && page !== 1) setPage(1);
      else await reloadEquipment(creating ? 1 : page);
    } catch (requestError) {
      setError(requestError.response?.data?.error || 'Could not save this equipment record.');
    } finally {
      setSaving(false);
    }
  }

  async function submitService(event) {
    event.preventDefault();
    setServiceError('');
    setServiceSaving(true);
    try {
      await api.post(`/equipment/${detail.equipment.id}/services`, {
        serviceDate,
        description: serviceDescription.trim(),
      });
    } catch (requestError) {
      setServiceError(requestError.response?.data?.error || 'Could not record this service activity.');
      setServiceSaving(false);
      return;
    }

    setServiceDate(new Date().toISOString().slice(0, 10));
    setServiceDescription('');
    setServiceFormOpen(false);
    setNotice('Service activity recorded.');
    try {
      const response = await api.get(`/equipment/${detail.equipment.id}`);
      setDetail(response.data);
    } catch {
      setServiceError('Service was recorded, but the history could not be refreshed. Close and reopen the details to check it.');
    } finally {
      setServiceSaving(false);
    }
  }

  function updateForm(field, value) {
    setForm(current => ({ ...current, [field]: value }));
  }

  function resetFilters() {
    setSearch('');
    setSchemeFilter('');
    setTypeFilter('');
    setConditionFilter('');
    setPage(1);
  }

  return (
    <div className="page-stack">
      <div className="page-heading">
        <div>
          <div className="eyebrow">IRRIGATION ASSETS</div>
          <h1>Equipment</h1>
          <p>Track equipment assigned to irrigation schemes and record service activity.</p>
        </div>
        {canEdit && <button className="primary-button" type="button" onClick={openCreate}><Plus size={17} /> Add equipment</button>}
      </div>

      {notice && <div className="success-banner" role="status">{notice}<button type="button" aria-label="Dismiss message" onClick={() => setNotice('')}><X size={16} /></button></div>}
      {error && <div className="form-alert page-alert" role="alert">{error}</div>}

      <section className="equipment-summary">
        <div className="equipment-summary-icon"><Wrench size={20} /></div>
        <div><strong>{loading ? '—' : new Intl.NumberFormat().format(pagination.totalItems)}</strong><span>Equipment in current results</span></div>
        <span className="summary-limit">Live register · page {pagination.page} of {Math.max(pagination.totalPages, 1)}</span>
      </section>

      <section className="content-card equipment-register-card">
        <div className="equipment-toolbar">
          <label className="search-control">
            <Search size={17} />
            <input aria-label="Search equipment" type="search" placeholder="Search equipment or power source" value={search} onChange={event => { setSearch(event.target.value); setPage(1); }} />
          </label>
          <label className="filter-control"><span>Scheme</span>
            <select aria-label="Filter equipment by scheme" value={schemeFilter} onChange={event => { setSchemeFilter(event.target.value); setPage(1); }}>
              <option value="">All schemes</option>
              {schemes.map(scheme => <option value={scheme.id} key={scheme.id}>{scheme.name}</option>)}
            </select>
          </label>
          <label className="filter-control"><span>Type</span>
            <select aria-label="Filter equipment by type" value={typeFilter} onChange={event => { setTypeFilter(event.target.value); setPage(1); }}>
              <option value="">All types</option>
              {TYPES.map(type => <option key={type} value={type}>{type}</option>)}
            </select>
          </label>
          <label className="filter-control"><span>Condition</span>
            <select aria-label="Filter equipment by condition" value={conditionFilter} onChange={event => { setConditionFilter(event.target.value); setPage(1); }}>
              <option value="">All conditions</option>
              {CONDITIONS.map(condition => <option key={condition} value={condition}>{condition}</option>)}
            </select>
          </label>
          {(search || schemeFilter || typeFilter || conditionFilter) && (
            <button type="button" className="clear-filters" onClick={resetFilters}>Clear filters</button>
          )}
        </div>

        <div className="table-scroll equipment-table-scroll">
          <table className="data-table equipment-table">
            <thead>
              <tr><th>Equipment</th><th>Scheme / location</th><th>Type</th><th>Power source</th><th>Condition</th><th>Installed</th><th><span className="sr-only">Actions</span></th></tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td className="table-message" colSpan="7">Loading equipment register…</td></tr>
              ) : equipment.length === 0 ? (
                <tr><td colSpan="7">
                  <div className="equipment-empty">
                    <span className="empty-icon"><Wrench size={23} /></span>
                    <strong>{search || schemeFilter || typeFilter || conditionFilter ? 'No matching equipment' : 'No equipment registered yet'}</strong>
                    <span>{search || schemeFilter || typeFilter || conditionFilter ? 'Try another search or clear the current filters.' : 'Add equipment to a scheme to begin the register.'}</span>
                    {canEdit && !search && !schemeFilter && !typeFilter && !conditionFilter && <button className="secondary-button" type="button" onClick={openCreate}><Plus size={15} /> Add the first equipment record</button>}
                  </div>
                </td></tr>
              ) : equipment.map(item => (
                <tr key={item.id}>
                  <td>
                    <div className="equipment-name-cell">
                      <span className="equipment-row-icon"><Wrench size={15} /></span>
                      <span><strong>{item.name}</strong><small>{item.powerSource || item.type}</small></span>
                    </div>
                  </td>
                  <td>
                    <span className="equipment-scheme-name">{item.scheme?.name || 'Scheme unavailable'}</span>
                    <small className="equipment-location">{item.scheme?.district?.name || 'District unavailable'}{item.scheme?.district?.province?.name ? ` · ${item.scheme.district.province.name}` : ''}</small>
                  </td>
                  <td>{item.type}</td>
                  <td>{item.powerSource || '—'}</td>
                  <td><span className={conditionClass(item.condition)}><span />{item.condition}</span></td>
                  <td>{item.installationDate || '—'}</td>
                  <td>
                    <div className="row-actions">
                      <button type="button" className="row-action" aria-label={`View ${item.name}`} title="View equipment" onClick={() => showDetails(item.id)}><Eye size={16} /></button>
                      {canEdit && <button type="button" className="row-action" aria-label={`Edit ${item.name}`} title="Edit equipment" onClick={() => openEdit(item)}><Pencil size={16} /></button>}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="equipment-table-footer">
          <span>{loading ? 'Loading…' : `${equipment.length} shown · ${new Intl.NumberFormat().format(pagination.totalItems)} total`}</span>
          <div className="pagination-controls">
            <button className="secondary-button" type="button" aria-label="Previous page" disabled={page <= 1 || loading} onClick={() => setPage(current => current - 1)}><ArrowLeft size={15} /> Previous</button>
            <span>Page {page} / {Math.max(pagination.totalPages, 1)}</span>
            <button className="secondary-button" type="button" aria-label="Next page" disabled={loading || page >= pagination.totalPages} onClick={() => setPage(current => current + 1)}>Next <ArrowRight size={15} /></button>
          </div>
        </div>
      </section>

      {formOpen && (
        <div className="modal-backdrop" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) setFormOpen(false); }}>
          <section className="equipment-modal" role="dialog" aria-modal="true" aria-labelledby="equipment-modal-title">
            <div className="modal-heading">
              <div><div className="eyebrow">{editingEquipment ? 'UPDATE REGISTER' : 'NEW REGISTER ENTRY'}</div><h2 id="equipment-modal-title">{editingEquipment ? 'Edit equipment' : 'Add equipment'}</h2></div>
              <button type="button" className="icon-button" aria-label="Close dialog" onClick={() => setFormOpen(false)}><X size={20} /></button>
            </div>
            <form onSubmit={submitEquipment}>
              <div className="form-grid equipment-form-grid">
                <label className="field-control full-span"><span>Equipment name</span><input className="text-input" value={form.name} required minLength={2} maxLength={150} onChange={event => updateForm('name', event.target.value)} placeholder="e.g. Main intake pump" /></label>
                <label className="field-control"><span>Irrigation scheme</span>
                  <select className="text-input" value={form.schemeId} required onChange={event => updateForm('schemeId', event.target.value)}>
                    <option value="">Select scheme</option>
                    {schemes.map(scheme => <option value={scheme.id} key={scheme.id}>{scheme.name}</option>)}
                  </select>
                </label>
                <label className="field-control"><span>Equipment type</span>
                  <select className="text-input" value={form.type} onChange={event => updateForm('type', event.target.value)}>
                    {TYPES.map(type => <option key={type} value={type}>{type}</option>)}
                  </select>
                </label>
                <label className="field-control"><span>Power source <small>Optional</small></span><input className="text-input" value={form.powerSource} maxLength={100} onChange={event => updateForm('powerSource', event.target.value)} placeholder="Grid, diesel, solar…" /></label>
                <label className="field-control"><span>Condition</span>
                  <select className="text-input" value={form.condition} onChange={event => updateForm('condition', event.target.value)}>
                    {CONDITIONS.map(condition => <option key={condition} value={condition}>{condition}</option>)}
                  </select>
                </label>
                <label className="field-control"><span>Installation date <small>Optional</small></span><input className="text-input" type="date" value={form.installationDate} onChange={event => updateForm('installationDate', event.target.value)} /></label>
                <label className="field-control full-span"><span>Notes <small>Optional</small></span><textarea className="text-input equipment-notes-input" maxLength={5000} value={form.notes} onChange={event => updateForm('notes', event.target.value)} placeholder="Additional equipment information" /></label>
              </div>
              {error && <div className="form-alert" role="alert">{error}</div>}
              <div className="modal-actions">
                <button className="secondary-button" type="button" onClick={() => setFormOpen(false)}>Cancel</button>
                <button className="primary-button" type="submit" disabled={saving}>{saving ? 'Saving…' : editingEquipment ? 'Save changes' : 'Add equipment'}</button>
              </div>
            </form>
          </section>
        </div>
      )}

      {detail && (
        <div className="modal-backdrop" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) setDetail(null); }}>
          <section className="equipment-modal equipment-detail-modal" role="dialog" aria-modal="true" aria-labelledby="equipment-detail-title">
            <div className="modal-heading">
              <div><div className="eyebrow">REGISTERED EQUIPMENT</div><h2 id="equipment-detail-title">{detail.loading ? 'Loading equipment…' : detail.equipment.name}</h2></div>
              <button type="button" className="icon-button" aria-label="Close details" onClick={() => setDetail(null)}><X size={20} /></button>
            </div>
            {detail.loading ? <div className="scheme-detail-loading">Loading equipment details…</div> : (
              <>
                <div className="equipment-detail-status">
                  <span className={conditionClass(detail.equipment.condition)}><span />{detail.equipment.condition}</span>
                  <span>{detail.equipment.type}</span>
                </div>
                <div className="equipment-detail-grid">
                  <DetailItem label="Scheme" value={detail.equipment.scheme?.name} />
                  <DetailItem label="District" value={detail.equipment.scheme?.district?.name} />
                  <DetailItem label="Province" value={detail.equipment.scheme?.district?.province?.name} />
                  <DetailItem label="Power source" value={detail.equipment.powerSource} />
                  <DetailItem label="Installation date" value={detail.equipment.installationDate} />
                  <DetailItem label="Notes" value={detail.equipment.notes} />
                </div>

                <div className="equipment-service-heading">
                  <div><h3>Service history</h3><span>{detail.services.length} recorded activities</span></div>
                  {canEdit && !serviceFormOpen && <button className="secondary-button" type="button" onClick={() => { setServiceError(''); setServiceFormOpen(true); }}><Plus size={15} /> Record service</button>}
                </div>
                {serviceFormOpen && canEdit && (
                  <form className="equipment-service-form" onSubmit={submitService}>
                    <label className="field-control"><span>Service date</span><input className="text-input" type="date" max={new Date().toISOString().slice(0, 10)} value={serviceDate} required onChange={event => setServiceDate(event.target.value)} /></label>
                    <label className="field-control"><span>Work performed</span><textarea className="text-input equipment-notes-input" value={serviceDescription} minLength={3} maxLength={2000} required onChange={event => setServiceDescription(event.target.value)} placeholder="Describe the service activity" /></label>
                    <div className="equipment-service-actions">
                      <button className="secondary-button" type="button" onClick={() => setServiceFormOpen(false)}>Cancel</button>
                      <button className="primary-button" type="submit" disabled={serviceSaving}>{serviceSaving ? 'Saving…' : 'Save service record'}</button>
                    </div>
                  </form>
                )}
                {serviceError && <div className="form-alert" role="alert">{serviceError}</div>}
                {detail.services.length ? (
                  <div className="equipment-service-list">
                    {detail.services.map(service => (
                      <article className="equipment-service-item" key={service.id}>
                        <span className="equipment-service-icon"><Settings2 size={15} /></span>
                        <div><strong>{service.description}</strong><span><CalendarDays size={13} /> {service.serviceDate} · {service.performedBy || 'Staff not recorded'}</span></div>
                      </article>
                    ))}
                  </div>
                ) : !serviceFormOpen && <div className="equipment-service-empty">No service activities have been recorded for this equipment.</div>}
                {canEdit && <div className="modal-actions"><button className="secondary-button" type="button" onClick={() => { const item = detail.equipment; setDetail(null); openEdit(item); }}><Pencil size={15} /> Edit equipment</button></div>}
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
