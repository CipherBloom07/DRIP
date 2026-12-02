import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft, ArrowRight, Droplets, Eye, MapPin, Pencil, Plus, Search, X,
} from 'lucide-react';
import api from '../api.js';
import { useAuth } from '../../context/AuthContext.jsx';

const STATUSES = ['Functional', 'Partially functional', 'Non-functional'];
const EMPTY_FORM = {
  name: '',
  provinceId: '',
  districtId: '',
  ward: '',
  hectares: '',
  farmerCount: '0',
  plotCount: '0',
  waterSource: '',
  yearEstablished: '',
  gpsLat: '',
  gpsLng: '',
  status: 'Functional',
};
const PAGE_SIZE = 25;

function formatNumber(value, digits = 0) {
  if (value == null || value === '') return '—';
  return new Intl.NumberFormat(undefined, { maximumFractionDigits: digits }).format(Number(value));
}

function statusClass(status) {
  if (status === 'Functional') return 'scheme-status-functional';
  if (status === 'Non-functional') return 'scheme-status-nonfunctional';
  return 'scheme-status-partial';
}

function buildPayload(form) {
  return {
    name: form.name.trim(),
    districtId: Number(form.districtId),
    ward: form.ward.trim() || null,
    hectares: form.hectares === '' ? null : Number(form.hectares),
    farmerCount: form.farmerCount === '' ? 0 : Number(form.farmerCount),
    plotCount: form.plotCount === '' ? 0 : Number(form.plotCount),
    waterSource: form.waterSource.trim() || null,
    yearEstablished: form.yearEstablished === '' ? null : Number(form.yearEstablished),
    gpsLat: form.gpsLat === '' ? null : Number(form.gpsLat),
    gpsLng: form.gpsLng === '' ? null : Number(form.gpsLng),
    status: form.status,
  };
}

export default function SchemeRegisterPage() {
  const { user } = useAuth();
  const canEdit = ['Admin', 'Manager', 'Officer'].includes(user?.role);
  const [schemes, setSchemes] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, pageSize: PAGE_SIZE, totalItems: 0, totalPages: 0 });
  const [provinces, setProvinces] = useState([]);
  const [districts, setDistricts] = useState([]);
  const [search, setSearch] = useState('');
  const [provinceFilter, setProvinceFilter] = useState('');
  const [districtFilter, setDistrictFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [editingScheme, setEditingScheme] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [detail, setDetail] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);

  const query = useMemo(() => {
    const params = new URLSearchParams({ page: String(page), pageSize: String(PAGE_SIZE) });
    if (search.trim()) params.set('q', search.trim());
    if (provinceFilter) params.set('provinceId', provinceFilter);
    if (districtFilter) params.set('districtId', districtFilter);
    if (statusFilter) params.set('status', statusFilter);
    return params.toString();
  }, [page, search, provinceFilter, districtFilter, statusFilter]);

  useEffect(() => {
    let active = true;
    api.get('/locations/provinces')
      .then(response => { if (active) setProvinces(response.data.provinces); })
      .catch(requestError => {
        if (active) setError(requestError.response?.data?.error || 'Could not load province filters.');
      });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    let active = true;
    if (!provinceFilter) {
      setDistricts([]);
      return () => { active = false; };
    }
    api.get(`/locations/provinces/${provinceFilter}/districts`)
      .then(response => { if (active) setDistricts(response.data.districts); })
      .catch(requestError => {
        if (active) setError(requestError.response?.data?.error || 'Could not load district filters.');
      });
    return () => { active = false; };
  }, [provinceFilter]);

  useEffect(() => {
    let active = true;
    const timer = setTimeout(async () => {
      setLoading(true);
      setError('');
      try {
        const response = await api.get(`/schemes?${query}`);
        if (!active) return;
        setSchemes(response.data.schemes);
        setPagination(response.data.pagination);
      } catch (requestError) {
        if (active) setError(requestError.response?.data?.error || 'Could not load the scheme register.');
      } finally {
        if (active) setLoading(false);
      }
    }, search ? 180 : 0);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [query, search]);

  useEffect(() => {
    let active = true;
    if (!formOpen || !form.provinceId) {
      setDistricts([]);
      return () => { active = false; };
    }
    api.get(`/locations/provinces/${form.provinceId}/districts`)
      .then(response => { if (active) setDistricts(response.data.districts); })
      .catch(requestError => {
        if (active) setError(requestError.response?.data?.error || 'Could not load districts.');
      });
    return () => { active = false; };
  }, [formOpen, form.provinceId]);

  async function reloadSchemes(pageOverride = page) {
    const params = new URLSearchParams(query);
    params.set('page', String(pageOverride));
    const response = await api.get(`/schemes?${params.toString()}`);
    setSchemes(response.data.schemes);
    setPagination(response.data.pagination);
  }

  function openCreate() {
    setEditingScheme(null);
    setForm({ ...EMPTY_FORM, provinceId: provinceFilter });
    setError('');
    setNotice('');
    setFormOpen(true);
  }

  function openEdit(scheme) {
    setEditingScheme(scheme);
    setForm({
      name: scheme.name,
      provinceId: scheme.district?.provinceId ? String(scheme.district.provinceId) : '',
      districtId: String(scheme.districtId),
      ward: scheme.ward || '',
      hectares: scheme.hectares == null ? '' : String(scheme.hectares),
      farmerCount: String(scheme.farmerCount ?? 0),
      plotCount: String(scheme.plotCount ?? 0),
      waterSource: scheme.waterSource || '',
      yearEstablished: scheme.yearEstablished == null ? '' : String(scheme.yearEstablished),
      gpsLat: scheme.gpsLat == null ? '' : String(scheme.gpsLat),
      gpsLng: scheme.gpsLng == null ? '' : String(scheme.gpsLng),
      status: scheme.status,
    });
    setError('');
    setNotice('');
    setFormOpen(true);
  }

  async function showDetails(schemeId) {
    setError('');
    setDetailLoading(true);
    setDetail({ loading: true });
    try {
      const response = await api.get(`/schemes/${schemeId}`);
      setDetail(response.data);
    } catch (requestError) {
      setDetail(null);
      setError(requestError.response?.data?.error || 'Could not load scheme details.');
    } finally {
      setDetailLoading(false);
    }
  }

  async function submitScheme(event) {
    event.preventDefault();
    setError('');
    setNotice('');
    if (!form.provinceId || !form.districtId) {
      setError('Choose a province and district for this scheme.');
      return;
    }
    setSaving(true);
    try {
      const body = buildPayload(form);
      const creating = !editingScheme;
      if (editingScheme) {
        await api.put(`/schemes/${editingScheme.id}`, body);
        setNotice('Scheme details updated.');
      } else {
        await api.post('/schemes', body);
        setNotice('Scheme added to the register.');
      }
      setFormOpen(false);
      if (creating && page !== 1) setPage(1);
      else await reloadSchemes(creating ? 1 : page);
    } catch (requestError) {
      setError(requestError.response?.data?.error || 'Could not save this scheme.');
    } finally {
      setSaving(false);
    }
  }

  function updateForm(field, value) {
    setForm(current => ({
      ...current,
      [field]: value,
      ...(field === 'provinceId' ? { districtId: '' } : {}),
    }));
  }

  function resetFilters() {
    setSearch('');
    setProvinceFilter('');
    setDistrictFilter('');
    setStatusFilter('');
    setPage(1);
  }

  return (
    <div className="page-stack">
      <div className="page-heading">
        <div>
          <div className="eyebrow">IRRIGATION ASSETS</div>
          <h1>Scheme Register</h1>
          <p>Search and manage registered irrigation schemes and their locations.</p>
        </div>
        {canEdit && <button className="primary-button" type="button" onClick={openCreate}><Plus size={17} /> Add scheme</button>}
      </div>

      {notice && <div className="success-banner" role="status">{notice}<button type="button" aria-label="Dismiss message" onClick={() => setNotice('')}><X size={16} /></button></div>}
      {error && <div className="form-alert page-alert" role="alert">{error}</div>}

      <section className="scheme-summary">
        <div className="scheme-summary-icon"><Droplets size={20} /></div>
        <div><strong>{loading ? '—' : formatNumber(pagination.totalItems)}</strong><span>Schemes in current results</span></div>
        <span className="summary-limit">Live register · page {pagination.page} of {Math.max(pagination.totalPages, 1)}</span>
      </section>

      <section className="content-card scheme-register-card">
        <div className="scheme-toolbar">
          <label className="search-control">
            <Search size={17} />
            <input aria-label="Search schemes" type="search" placeholder="Search scheme name" value={search} onChange={event => { setSearch(event.target.value); setPage(1); }} />
          </label>
          <label className="filter-control"><span>Province</span>
            <select aria-label="Filter schemes by province" value={provinceFilter} onChange={event => { setProvinceFilter(event.target.value); setDistrictFilter(''); setPage(1); }}>
              <option value="">All provinces</option>
              {provinces.map(province => <option value={province.id} key={province.id}>{province.name}</option>)}
            </select>
          </label>
          <label className="filter-control"><span>District</span>
            <select aria-label="Filter schemes by district" value={districtFilter} disabled={!provinceFilter} onChange={event => { setDistrictFilter(event.target.value); setPage(1); }}>
              <option value="">All districts</option>
              {districts.map(district => <option value={district.id} key={district.id}>{district.name}</option>)}
            </select>
          </label>
          <label className="filter-control"><span>Status</span>
            <select aria-label="Filter schemes by status" value={statusFilter} onChange={event => { setStatusFilter(event.target.value); setPage(1); }}>
              <option value="">All statuses</option>
              {STATUSES.map(status => <option key={status} value={status}>{status}</option>)}
            </select>
          </label>
          {(search || provinceFilter || districtFilter || statusFilter) && (
            <button type="button" className="clear-filters" onClick={resetFilters}>Clear filters</button>
          )}
        </div>

        <div className="table-scroll">
          <table className="data-table schemes-table">
            <thead>
              <tr><th>Scheme</th><th>District / province</th><th>Area</th><th>Farmers</th><th>Status</th><th><span className="sr-only">Actions</span></th></tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td className="table-message" colSpan="6">Loading scheme register…</td></tr>
              ) : schemes.length === 0 ? (
                <tr><td colSpan="6">
                  <div className="scheme-empty">
                    <span className="empty-icon"><Droplets size={23} /></span>
                    <strong>{search || provinceFilter || statusFilter ? 'No matching schemes' : 'No schemes registered yet'}</strong>
                    <span>{search || provinceFilter || statusFilter ? 'Try another search or clear the current filters.' : 'Add a scheme to begin the register.'}</span>
                    {canEdit && !search && !provinceFilter && !statusFilter && <button className="secondary-button" type="button" onClick={openCreate}><Plus size={15} /> Add the first scheme</button>}
                  </div>
                </td></tr>
              ) : schemes.map(scheme => (
                <tr key={scheme.id}>
                  <td>
                    <div className="scheme-name-cell">
                      <span className="scheme-row-icon"><Droplets size={15} /></span>
                      <span><strong>{scheme.name}</strong><small>{scheme.ward || `Scheme #${scheme.id}`}</small></span>
                    </div>
                  </td>
                  <td><span className="scheme-location"><MapPin size={13} />{scheme.district?.name || 'District unavailable'}</span><small className="province-subline">{scheme.district?.province?.name || 'Province unavailable'}</small></td>
                  <td>{scheme.hectares == null ? '—' : `${formatNumber(scheme.hectares, 2)} ha`}</td>
                  <td>{formatNumber(scheme.farmerCount)}</td>
                  <td><span className={`scheme-status ${statusClass(scheme.status)}`}><span />{scheme.status}</span></td>
                  <td>
                    <div className="row-actions">
                      <button type="button" className="row-action" aria-label={`View ${scheme.name}`} title="View scheme" onClick={() => showDetails(scheme.id)}><Eye size={16} /></button>
                      {canEdit && <button type="button" className="row-action" aria-label={`Edit ${scheme.name}`} title="Edit scheme" onClick={() => openEdit(scheme)}><Pencil size={16} /></button>}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="scheme-table-footer">
          <span>{loading ? 'Loading…' : `${schemes.length} shown · ${formatNumber(pagination.totalItems)} total`}</span>
          <div className="pagination-controls">
            <button className="secondary-button" type="button" aria-label="Previous page" disabled={page <= 1 || loading} onClick={() => setPage(current => current - 1)}><ArrowLeft size={15} /> Previous</button>
            <span>Page {page} / {Math.max(pagination.totalPages, 1)}</span>
            <button className="secondary-button" type="button" aria-label="Next page" disabled={loading || page >= pagination.totalPages} onClick={() => setPage(current => current + 1)}>Next <ArrowRight size={15} /></button>
          </div>
        </div>
      </section>

      {formOpen && (
        <div className="modal-backdrop" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) setFormOpen(false); }}>
          <section className="scheme-modal" role="dialog" aria-modal="true" aria-labelledby="scheme-modal-title">
            <div className="modal-heading">
              <div><div className="eyebrow">{editingScheme ? 'UPDATE REGISTER' : 'NEW REGISTER ENTRY'}</div><h2 id="scheme-modal-title">{editingScheme ? 'Edit scheme' : 'Add an irrigation scheme'}</h2></div>
              <button type="button" className="icon-button" aria-label="Close dialog" onClick={() => setFormOpen(false)}><X size={20} /></button>
            </div>
            <form onSubmit={submitScheme}>
              <div className="form-grid scheme-form-grid">
                <label className="field-control full-span"><span>Scheme name</span><input className="text-input" value={form.name} required minLength={2} maxLength={150} onChange={event => updateForm('name', event.target.value)} placeholder="e.g. Riverside Irrigation Scheme" /></label>
                <label className="field-control"><span>Province</span>
                  <select className="text-input" value={form.provinceId} required onChange={event => updateForm('provinceId', event.target.value)}>
                    <option value="">Select province</option>
                    {provinces.map(province => <option value={province.id} key={province.id}>{province.name}</option>)}
                  </select>
                </label>
                <label className="field-control"><span>District</span>
                  <select className="text-input" value={form.districtId} required disabled={!form.provinceId} onChange={event => updateForm('districtId', event.target.value)}>
                    <option value="">Select district</option>
                    {districts.map(district => <option value={district.id} key={district.id}>{district.name}</option>)}
                  </select>
                </label>
                <label className="field-control"><span>Ward <small>Optional</small></span><input className="text-input" value={form.ward} maxLength={50} onChange={event => updateForm('ward', event.target.value)} placeholder="Ward or local area" /></label>
                <label className="field-control"><span>Water source <small>Optional</small></span><input className="text-input" value={form.waterSource} maxLength={100} onChange={event => updateForm('waterSource', event.target.value)} placeholder="River, dam, borehole…" /></label>
                <label className="field-control"><span>Area (hectares) <small>Optional</small></span><input className="text-input" type="number" min="0" max="99999999.99" step="0.01" value={form.hectares} onChange={event => updateForm('hectares', event.target.value)} /></label>
                <label className="field-control"><span>Year established <small>Optional</small></span><input className="text-input" type="number" min="1800" max={new Date().getFullYear()} step="1" value={form.yearEstablished} onChange={event => updateForm('yearEstablished', event.target.value)} /></label>
                <label className="field-control"><span>Farmers</span><input className="text-input" type="number" min="0" step="1" value={form.farmerCount} onChange={event => updateForm('farmerCount', event.target.value)} /></label>
                <label className="field-control"><span>Plots</span><input className="text-input" type="number" min="0" step="1" value={form.plotCount} onChange={event => updateForm('plotCount', event.target.value)} /></label>
                <label className="field-control"><span>Latitude <small>Optional</small></span><input className="text-input" type="number" min="-90" max="90" step="0.000001" value={form.gpsLat} onChange={event => updateForm('gpsLat', event.target.value)} placeholder="-17.8252" /></label>
                <label className="field-control"><span>Longitude <small>Optional</small></span><input className="text-input" type="number" min="-180" max="180" step="0.000001" value={form.gpsLng} onChange={event => updateForm('gpsLng', event.target.value)} placeholder="31.0530" /></label>
                <label className="field-control"><span>Operational status</span>
                  <select className="text-input" value={form.status} onChange={event => updateForm('status', event.target.value)}>
                    {STATUSES.map(status => <option key={status} value={status}>{status}</option>)}
                  </select>
                </label>
              </div>
              <p className="scheme-form-hint">Latitude and longitude must be entered together. Coordinates and area are optional.</p>
              {error && <div className="form-alert" role="alert">{error}</div>}
              <div className="modal-actions">
                <button className="secondary-button" type="button" onClick={() => setFormOpen(false)}>Cancel</button>
                <button className="primary-button" type="submit" disabled={saving}>{saving ? 'Saving…' : editingScheme ? 'Save changes' : 'Add scheme'}</button>
              </div>
            </form>
          </section>
        </div>
      )}

      {detail && (
        <div className="modal-backdrop" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) setDetail(null); }}>
          <section className="scheme-modal scheme-detail-modal" role="dialog" aria-modal="true" aria-labelledby="scheme-detail-title">
            <div className="modal-heading">
              <div><div className="eyebrow">REGISTERED SCHEME</div><h2 id="scheme-detail-title">{detail.loading ? 'Loading scheme…' : detail.scheme.name}</h2></div>
              <button type="button" className="icon-button" aria-label="Close details" onClick={() => setDetail(null)}><X size={20} /></button>
            </div>
            {detail.loading ? <div className="scheme-detail-loading">Loading scheme details…</div> : (
              <>
                <div className="scheme-detail-status"><span className={`scheme-status ${statusClass(detail.scheme.status)}`}><span />{detail.scheme.status}</span></div>
                <div className="scheme-detail-grid">
                  <DetailItem label="Province" value={detail.scheme.district?.province?.name} />
                  <DetailItem label="District" value={detail.scheme.district?.name} />
                  <DetailItem label="Ward" value={detail.scheme.ward} />
                  <DetailItem label="Water source" value={detail.scheme.waterSource} />
                  <DetailItem label="Area" value={detail.scheme.hectares == null ? null : `${formatNumber(detail.scheme.hectares, 2)} ha`} />
                  <DetailItem label="Year established" value={detail.scheme.yearEstablished} />
                  <DetailItem label="Farmers" value={formatNumber(detail.scheme.farmerCount)} />
                  <DetailItem label="Plots" value={formatNumber(detail.scheme.plotCount)} />
                  <DetailItem label="Coordinates" value={detail.scheme.gpsLat == null ? null : `${detail.scheme.gpsLat}, ${detail.scheme.gpsLng}`} />
                </div>
                <div className="scheme-related-counts">
                  <span><strong>{detail.relatedRecords.equipmentCount}</strong> Equipment</span>
                  <span><strong>{detail.relatedRecords.inspectionCount}</strong> Inspections</span>
                  <span><strong>{detail.relatedRecords.faultCount}</strong> Faults</span>
                </div>
                {canEdit && <div className="modal-actions"><button className="secondary-button" type="button" onClick={() => { const scheme = detail.scheme; setDetail(null); openEdit(scheme); }}><Pencil size={15} /> Edit scheme</button></div>}
              </>
            )}
          </section>
        </div>
      )}
      {detailLoading && <span className="sr-only" role="status">Loading scheme detail.</span>}
    </div>
  );
}

function DetailItem({ label, value }) {
  return <div className="scheme-detail-item"><span>{label}</span><strong>{value == null || value === '' ? '—' : value}</strong></div>;
}
