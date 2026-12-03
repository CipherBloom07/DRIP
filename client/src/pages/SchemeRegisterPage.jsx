import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpDown,
  CheckCircle2,
  Droplets,
  ExternalLink,
  Eye,
  FileSpreadsheet,
  Filter,
  MapPin,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Wrench,
  X,
} from 'lucide-react';
import api from '../api.js';
import { useAuth } from '../../context/AuthContext.jsx';
import Button from '../components/ui/Button.jsx';
import Badge from '../components/ui/Badge.jsx';
import { Card, CardContent } from '../components/ui/Card.jsx';
import Input from '../components/ui/Input.jsx';
import Select from '../components/ui/Select.jsx';
import Modal from '../components/ui/Modal.jsx';
import SlideOver from '../components/ui/SlideOver.jsx';
import Pagination from '../components/ui/Pagination.jsx';
import EmptyState from '../components/ui/EmptyState.jsx';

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
    if (search.trim()) params.set('search', search.trim());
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
    }, search ? 200 : 0);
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
        setNotice('Scheme details updated successfully.');
      } else {
        await api.post('/schemes', body);
        setNotice('New scheme added to the national register.');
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
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-slate-200/80">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">
              Irrigation Scheme Register
            </h1>
            <Badge tone="blue" size="sm">{formatNumber(pagination.totalItems)} Schemes</Badge>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Search, filter, and inspect registered schemes, agricultural acreage, and operational readiness.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {canEdit && (
            <Button
              variant="primary"
              size="sm"
              icon={Plus}
              onClick={openCreate}
            >
              Add New Scheme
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
        {/* Search & Filter Toolbar */}
        <div className="p-4 bg-slate-50/75 border-b border-slate-200/80 flex flex-col lg:flex-row items-stretch lg:items-center gap-3 justify-between">
          <div className="flex-1 flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            {/* Search Input */}
            <div className="relative flex-1 min-w-[220px]">
              <Search className="absolute left-3 top-2.5 w-4 h-4 text-slate-400" />
              <input
                type="search"
                value={search}
                onChange={e => { setSearch(e.target.value); setPage(1); }}
                placeholder="Search scheme name or ward..."
                className="w-full pl-9 pr-4 py-2 bg-white border border-slate-300 rounded-lg text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 transition-colors placeholder:text-slate-400"
              />
            </div>

            {/* Province Filter */}
            <select
              value={provinceFilter}
              onChange={e => { setProvinceFilter(e.target.value); setDistrictFilter(''); setPage(1); }}
              className="px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500"
            >
              <option value="">All Provinces</option>
              {provinces.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>

            {/* District Filter */}
            <select
              value={districtFilter}
              disabled={!provinceFilter}
              onChange={e => { setDistrictFilter(e.target.value); setPage(1); }}
              className="px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 disabled:bg-slate-100 disabled:text-slate-400"
            >
              <option value="">All Districts</option>
              {districts.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
            </select>

            {/* Status Filter */}
            <select
              value={statusFilter}
              onChange={e => { setStatusFilter(e.target.value); setPage(1); }}
              className="px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500"
            >
              <option value="">All Statuses</option>
              {STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>

          {(search || provinceFilter || districtFilter || statusFilter) && (
            <Button variant="ghost" size="xs" onClick={resetFilters} icon={X}>
              Clear Filters
            </Button>
          )}
        </div>

        {/* Data Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-slate-50/50 border-b border-slate-200 text-slate-500 font-bold uppercase tracking-wider">
                <th className="px-6 py-3">Scheme Name</th>
                <th className="px-6 py-3">District & Province</th>
                <th className="px-6 py-3">Irrigated Area</th>
                <th className="px-6 py-3">Farmers</th>
                <th className="px-6 py-3">Water Source</th>
                <th className="px-6 py-3">Status</th>
                <th className="px-6 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan="7" className="p-12 text-center text-slate-400">
                    <RefreshCw className="w-5 h-5 animate-spin mx-auto mb-2 text-brand-600" />
                    <span>Loading scheme records...</span>
                  </td>
                </tr>
              ) : schemes.length === 0 ? (
                <tr>
                  <td colSpan="7" className="p-8">
                    <EmptyState
                      icon={Droplets}
                      title="No matching irrigation schemes found"
                      description={search || provinceFilter ? "Try adjusting your search filters to find what you're looking for." : "Get started by registering the first scheme into the system."}
                      actionLabel={canEdit && !search && !provinceFilter ? "Register First Scheme" : undefined}
                      onAction={openCreate}
                    />
                  </td>
                </tr>
              ) : (
                schemes.map((scheme) => (
                  <tr key={scheme.id} className="hover:bg-slate-50/70 transition-colors group">
                    <td className="px-6 py-3.5">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-lg bg-brand-50 text-brand-600 flex items-center justify-center shrink-0">
                          <Droplets className="w-4 h-4" />
                        </div>
                        <div>
                          <div className="font-bold text-slate-900 group-hover:text-brand-600 transition-colors">
                            {scheme.name}
                          </div>
                          <div className="text-[11px] text-slate-400">
                            {scheme.ward ? `Ward: ${scheme.ward}` : `Scheme #${scheme.id}`}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-3.5">
                      <div className="flex items-center gap-1.5 text-slate-700 font-medium">
                        <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span>{scheme.district?.name || 'District unavailable'}</span>
                      </div>
                      <div className="text-[11px] text-slate-400 pl-5">
                        {scheme.district?.province?.name || 'Province unavailable'}
                      </div>
                    </td>
                    <td className="px-6 py-3.5 font-semibold text-slate-800">
                      {scheme.hectares == null ? '—' : `${formatNumber(scheme.hectares, 1)} ha`}
                    </td>
                    <td className="px-6 py-3.5 font-semibold text-slate-800">
                      {formatNumber(scheme.farmerCount)}
                    </td>
                    <td className="px-6 py-3.5 text-slate-600">
                      {scheme.waterSource || '—'}
                    </td>
                    <td className="px-6 py-3.5">
                      <Badge tone={scheme.status}>{scheme.status}</Badge>
                    </td>
                    <td className="px-6 py-3.5 text-right">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => showDetails(scheme.id)}
                          className="p-1.5 text-slate-400 hover:text-brand-600 hover:bg-brand-50 rounded-lg transition-colors"
                          title="Inspect Scheme"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        {canEdit && (
                          <button
                            type="button"
                            onClick={() => openEdit(scheme)}
                            className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg transition-colors"
                            title="Edit Scheme"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <Pagination
          page={page}
          totalPages={pagination.totalPages}
          totalItems={pagination.totalItems}
          pageSize={PAGE_SIZE}
          onPageChange={setPage}
        />
      </Card>

      {/* SlideOver Scheme Detail Inspector */}
      <SlideOver
        isOpen={Boolean(detail)}
        onClose={() => setDetail(null)}
        title={detail?.scheme?.name || 'Scheme Inspector'}
        subtitle={`Registered in ${detail?.scheme?.district?.name || 'District'}, ${detail?.scheme?.district?.province?.name || 'Province'}`}
      >
        {detail?.scheme && (
          <div className="space-y-6">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100">
              <span className="text-xs font-bold text-slate-400 uppercase">Operational Status</span>
              <Badge tone={detail.scheme.status}>{detail.scheme.status}</Badge>
            </div>

            {/* Quick Metrics */}
            <div className="grid grid-cols-3 gap-3">
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-100 text-center">
                <div className="text-[10px] font-bold text-slate-400 uppercase">Hectares</div>
                <div className="text-base font-extrabold text-slate-900 mt-0.5">
                  {detail.scheme.hectares ? `${formatNumber(detail.scheme.hectares, 1)} ha` : '—'}
                </div>
              </div>
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-100 text-center">
                <div className="text-[10px] font-bold text-slate-400 uppercase">Farmers</div>
                <div className="text-base font-extrabold text-slate-900 mt-0.5">
                  {formatNumber(detail.scheme.farmerCount)}
                </div>
              </div>
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-100 text-center">
                <div className="text-[10px] font-bold text-slate-400 uppercase">Plots</div>
                <div className="text-base font-extrabold text-slate-900 mt-0.5">
                  {formatNumber(detail.scheme.plotCount)}
                </div>
              </div>
            </div>

            {/* Metadata Fields */}
            <div className="space-y-3 text-xs">
              <div className="flex justify-between py-2 border-b border-slate-100">
                <span className="text-slate-500">Ward:</span>
                <span className="font-semibold text-slate-800">{detail.scheme.ward || '—'}</span>
              </div>
              <div className="flex justify-between py-2 border-b border-slate-100">
                <span className="text-slate-500">Water Source:</span>
                <span className="font-semibold text-slate-800">{detail.scheme.waterSource || '—'}</span>
              </div>
              <div className="flex justify-between py-2 border-b border-slate-100">
                <span className="text-slate-500">Year Established:</span>
                <span className="font-semibold text-slate-800">{detail.scheme.yearEstablished || '—'}</span>
              </div>
              <div className="flex justify-between py-2 border-b border-slate-100">
                <span className="text-slate-500">GPS Coordinates:</span>
                <span className="font-mono text-slate-800">
                  {detail.scheme.gpsLat && detail.scheme.gpsLng
                    ? `${detail.scheme.gpsLat}, ${detail.scheme.gpsLng}`
                    : 'Not recorded'}
                </span>
              </div>
            </div>

            {/* Related Modules Summary */}
            <div className="p-4 bg-brand-50/50 rounded-xl border border-brand-100 space-y-2">
              <div className="text-xs font-bold text-brand-900 uppercase tracking-wider">Related Asset Records</div>
              <div className="grid grid-cols-3 gap-2 pt-1">
                <div className="p-2 bg-white rounded-lg border border-brand-100 text-center">
                  <div className="text-lg font-bold text-brand-700">{detail.relatedRecords?.equipmentCount ?? 0}</div>
                  <div className="text-[10px] text-slate-500">Equipment</div>
                </div>
                <div className="p-2 bg-white rounded-lg border border-brand-100 text-center">
                  <div className="text-lg font-bold text-emerald-700">{detail.relatedRecords?.inspectionCount ?? 0}</div>
                  <div className="text-[10px] text-slate-500">Inspections</div>
                </div>
                <div className="p-2 bg-white rounded-lg border border-brand-100 text-center">
                  <div className="text-lg font-bold text-rose-700">{detail.relatedRecords?.faultCount ?? 0}</div>
                  <div className="text-[10px] text-slate-500">Faults</div>
                </div>
              </div>
            </div>

            {canEdit && (
              <div className="pt-2">
                <Button
                  variant="secondary"
                  size="sm"
                  className="w-full"
                  icon={Pencil}
                  onClick={() => {
                    const sc = detail.scheme;
                    setDetail(null);
                    openEdit(sc);
                  }}
                >
                  Edit Scheme Record
                </Button>
              </div>
            )}
          </div>
        )}
      </SlideOver>

      {/* Add / Edit Scheme Modal */}
      <Modal
        isOpen={formOpen}
        onClose={() => setFormOpen(false)}
        title={editingScheme ? `Edit Scheme: ${editingScheme.name}` : 'Register New Irrigation Scheme'}
        description="Fill in geographic location, agricultural scale, and operational status."
      >
        <form onSubmit={submitScheme} className="space-y-4">
          <Input
            label="Scheme Name"
            required
            value={form.name}
            onChange={e => updateForm('name', e.target.value)}
            placeholder="e.g. Nyanyadzi Irrigation Scheme"
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Select
              label="Province"
              required
              value={form.provinceId}
              onChange={e => updateForm('provinceId', e.target.value)}
            >
              <option value="">Select Province</option>
              {provinces.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
            </Select>

            <Select
              label="District"
              required
              disabled={!form.provinceId}
              value={form.districtId}
              onChange={e => updateForm('districtId', e.target.value)}
            >
              <option value="">Select District</option>
              {districts.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
            </Select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Ward (Optional)"
              value={form.ward}
              onChange={e => updateForm('ward', e.target.value)}
              placeholder="e.g. Ward 12"
            />
            <Input
              label="Water Source (Optional)"
              value={form.waterSource}
              onChange={e => updateForm('waterSource', e.target.value)}
              placeholder="e.g. Save River, Dam, Borehole"
            />
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <Input
              label="Area (Hectares)"
              type="number"
              step="0.1"
              value={form.hectares}
              onChange={e => updateForm('hectares', e.target.value)}
              placeholder="0.0"
            />
            <Input
              label="Farmers"
              type="number"
              value={form.farmerCount}
              onChange={e => updateForm('farmerCount', e.target.value)}
              placeholder="0"
            />
            <Input
              label="Plots"
              type="number"
              value={form.plotCount}
              onChange={e => updateForm('plotCount', e.target.value)}
              placeholder="0"
            />
            <Input
              label="Est. Year"
              type="number"
              value={form.yearEstablished}
              onChange={e => updateForm('yearEstablished', e.target.value)}
              placeholder="2018"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="GPS Latitude"
              type="number"
              step="0.000001"
              value={form.gpsLat}
              onChange={e => updateForm('gpsLat', e.target.value)}
              placeholder="-19.0154"
            />
            <Input
              label="GPS Longitude"
              type="number"
              step="0.000001"
              value={form.gpsLng}
              onChange={e => updateForm('gpsLng', e.target.value)}
              placeholder="29.1549"
            />
          </div>

          <Select
            label="Operational Status"
            value={form.status}
            onChange={e => updateForm('status', e.target.value)}
          >
            {STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
          </Select>

          <div className="pt-4 flex items-center justify-end gap-3 border-t border-slate-100">
            <Button variant="secondary" onClick={() => setFormOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" type="submit" loading={saving}>
              {editingScheme ? 'Save Changes' : 'Register Scheme'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
