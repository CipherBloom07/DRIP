import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpDown,
  CheckCircle2,
  Download,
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
import SchemeCandidatesPanel from '../components/SchemeCandidatesPanel.jsx';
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
  equippedHa:'',functionalHa:'',irrigationMethod:'',powerSource:'',measurementSource:'',measuredOn:'',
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
    equippedHa:form.equippedHa===''?null:Number(form.equippedHa),functionalHa:form.functionalHa===''?null:Number(form.functionalHa),irrigationMethod:form.irrigationMethod||null,powerSource:form.powerSource||null,measurementSource:form.measurementSource||null,measuredOn:form.measuredOn||null,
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
  const [provinces, setProvinces] = useState([]);
  const [districts, setDistricts] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, pageSize: PAGE_SIZE, totalItems: 0, totalPages: 0 });
  const [search, setSearch] = useState('');
  const [provinceFilter, setProvinceFilter] = useState('');
  const [districtFilter, setDistrictFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [editingScheme, setEditingScheme] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [detail, setDetail] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);

  useEffect(() => {
    let active = true;
    api.get('/locations/provinces')
      .then(response => { if (active) setProvinces(response.data.provinces); })
      .catch(requestError => {
        if (active) setError(requestError.response?.data?.error || 'Could not load provinces.');
      });
    return () => { active = false; };
  }, []);

  const query = useMemo(() => {
    const params = new URLSearchParams({
      page: String(page),
      pageSize: String(PAGE_SIZE),
    });
    if (search.trim()) params.set('q', search.trim());
    if (provinceFilter) params.set('provinceId', provinceFilter);
    if (districtFilter) params.set('districtId', districtFilter);
    if (statusFilter) params.set('status', statusFilter);
    return params.toString();
  }, [page, search, provinceFilter, districtFilter, statusFilter]);

  useEffect(() => {
    let active = true;
    if (!provinceFilter) {
      setDistricts([]);
      setDistrictFilter('');
      return () => { active = false; };
    }
    api.get(`/locations/provinces/${provinceFilter}/districts`)
      .then(response => { if (active) setDistricts(response.data.districts); })
      .catch(requestError => {
        if (active) setError(requestError.response?.data?.error || 'Could not load districts for this province.');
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
      equippedHa:String(scheme.equippedHa??''),functionalHa:String(scheme.functionalHa??''),irrigationMethod:scheme.irrigationMethod||'',powerSource:scheme.powerSource||'',measurementSource:scheme.measurementSource||'',measuredOn:scheme.measuredOn||'',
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

  // Official Government CSV Export
  function exportSchemesCSV() {
    const headers = ['Scheme ID', 'Scheme Name', 'Province', 'District', 'Ward', 'Irrigated Area (ha)', 'Beneficiaries', 'Water Source', 'Status'];
    const rows = schemes.map(s => [
      `SCH-${String(s.id).padStart(4, '0')}`,
      `"${(s.name || '').replace(/"/g, '""')}"`,
      `"${(s.district?.province?.name || '').replace(/"/g, '""')}"`,
      `"${(s.district?.name || '').replace(/"/g, '""')}"`,
      `"${(s.ward || '').replace(/"/g, '""')}"`,
      s.hectares || 0,
      s.farmerCount || 0,
      `"${(s.waterSource || '').replace(/"/g, '""')}"`,
      s.status || '',
    ]);
    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `DRIP_National_Schemes_Register_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }

  return (
    <div className="space-y-6">
      {user?.role === 'Admin' && <SchemeCandidatesPanel onVerified={() => reloadSchemes()} />}
      {/* 1. Official Institutional Page Header */}
      <div className="bg-white p-5 rounded-lg border border-slate-200 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider font-mono">
              DEPARTMENT OF IRRIGATION DEVELOPMENT • CENTRAL RECORD
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
              National Irrigation Scheme Register
            </h1>
            <Badge tone="navy" size="sm" uppercase>{formatNumber(pagination.totalItems)} Schemes On Record</Badge>
          </div>
          <p className="text-xs text-slate-600 mt-1 max-w-2xl leading-relaxed">
            Statutory registry of public, communal, and commercial irrigation schemes across Zimbabwean provinces. Records include spatial boundaries, water sources, and operational ratings.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <Button
            variant="secondary"
            size="sm"
            onClick={exportSchemesCSV}
            icon={Download}
          >
            Export Register (CSV)
          </Button>
          {canEdit && (
            <Button
              variant="primary"
              size="sm"
              icon={Plus}
              onClick={openCreate}
            >
              Register New Scheme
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

      {/* 2. Main Scheme Table with Institutional Filter Toolbar */}
      <Card>
        {/* Government Filter Toolbar */}
        <div className="p-4 bg-slate-50 border-b border-slate-200 flex flex-col lg:flex-row items-stretch lg:items-center gap-3 justify-between">
          <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {/* Search Input */}
            <div className="relative">
              <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1 font-mono">
                Search Name or Ward
              </label>
              <div className="relative">
                <Search className="absolute left-3 top-2.5 w-4 h-4 text-slate-400" strokeWidth={1.75} />
                <input
                  type="search"
                  value={search}
                  onChange={e => { setSearch(e.target.value); setPage(1); }}
                  placeholder="e.g. Nyanyadzi..."
                  className="w-full pl-9 pr-3 py-1.5 bg-white border border-slate-300 rounded-md text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#01275f]/20 focus:border-[#01275f]"
                />
              </div>
            </div>

            {/* Province Filter */}
            <div>
              <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1 font-mono">
                Filter Province
              </label>
              <select
                value={provinceFilter}
                onChange={e => { setProvinceFilter(e.target.value); setDistrictFilter(''); setPage(1); }}
                className="w-full px-3 py-1.5 bg-white border border-slate-300 rounded-md text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#01275f]/20 focus:border-[#01275f]"
              >
                <option value="">All Provinces (National)</option>
                {provinces.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </div>

            {/* District Filter */}
            <div>
              <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1 font-mono">
                Filter District
              </label>
              <select
                value={districtFilter}
                disabled={!provinceFilter}
                onChange={e => { setDistrictFilter(e.target.value); setPage(1); }}
                className="w-full px-3 py-1.5 bg-white border border-slate-300 rounded-md text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#01275f]/20 focus:border-[#01275f] disabled:bg-slate-100 disabled:text-slate-400"
              >
                <option value="">All Districts</option>
                {districts.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
              </select>
            </div>

            {/* Status Filter */}
            <div>
              <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1 font-mono">
                Operational Status
              </label>
              <select
                value={statusFilter}
                onChange={e => { setStatusFilter(e.target.value); setPage(1); }}
                className="w-full px-3 py-1.5 bg-white border border-slate-300 rounded-md text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#01275f]/20 focus:border-[#01275f]"
              >
                <option value="">All Operational Statuses</option>
                {STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
          </div>

          {(search || provinceFilter || districtFilter || statusFilter) && (
            <div className="flex items-end shrink-0 pt-2 lg:pt-5">
              <Button variant="ghost" size="xs" onClick={resetFilters} icon={X}>
                Reset Filters
              </Button>
            </div>
          )}
        </div>

        {/* Data Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-slate-100/90 border-b-2 border-slate-300 text-slate-700 font-bold uppercase tracking-wider text-[11px]">
                <th className="px-5 py-3">Scheme Code &amp; Name</th>
                <th className="px-5 py-3">Jurisdiction</th>
                <th className="px-5 py-3 text-right">Irrigated Area</th>
                <th className="px-5 py-3 text-right">Beneficiaries</th>
                <th className="px-5 py-3">Water Source</th>
                <th className="px-5 py-3">Operational Status</th>
                <th className="px-5 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {loading ? (
                <tr>
                  <td colSpan="7" className="p-12 text-center text-slate-500">
                    <RefreshCw className="w-5 h-5 animate-spin mx-auto mb-2 text-[#01275f]" />
                    <span className="font-medium">Querying central database records...</span>
                  </td>
                </tr>
              ) : schemes.length === 0 ? (
                <tr>
                  <td colSpan="7" className="p-8">
                    <EmptyState
                      icon={Droplets}
                      title="No matching irrigation schemes found in register"
                      description={search || provinceFilter ? "Adjust your jurisdiction or status filters to locate records." : "Get started by registering the first scheme into the system."}
                      actionLabel={canEdit && !search && !provinceFilter ? "Register Scheme" : undefined}
                      onAction={openCreate}
                    />
                  </td>
                </tr>
              ) : (
                schemes.map((scheme) => (
                  <tr key={scheme.id} className="hover:bg-slate-50 transition-colors group">
                    {/* Code & Name */}
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-2.5">
                        <span className="font-mono text-[10px] text-slate-600 bg-slate-100 px-1.5 py-0.5 rounded border border-slate-200 font-bold shrink-0">
                          SCH-{String(scheme.id).padStart(4, '0')}
                        </span>
                        <div>
                          <div className="font-bold text-slate-900 group-hover:text-[#01275f] transition-colors">
                            {scheme.name}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {scheme.ward ? `Ward: ${scheme.ward}` : 'Central Ward'}
                          </div>
                        </div>
                      </div>
                    </td>

                    {/* Jurisdiction */}
                    <td className="px-5 py-3.5">
                      <div className="text-slate-800 font-semibold">
                        {scheme.district?.name || 'District unassigned'}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {scheme.district?.province?.name || 'Province unassigned'}
                      </div>
                    </td>

                    {/* Area (ha) - Right aligned tabular */}
                    <td className="px-5 py-3.5 text-right font-mono font-semibold text-slate-900 tabular-nums">
                      {scheme.hectares == null ? '—' : `${formatNumber(scheme.hectares, 1)} ha`}
                    </td>

                    {/* Farmers - Right aligned tabular */}
                    <td className="px-5 py-3.5 text-right font-mono font-semibold text-slate-900 tabular-nums">
                      {formatNumber(scheme.farmerCount)}
                    </td>

                    {/* Water Source */}
                    <td className="px-5 py-3.5 text-slate-700">
                      {scheme.waterSource || '—'}
                    </td>

                    {/* Status Badge */}
                    <td className="px-5 py-3.5">
                      <Badge tone={scheme.status} size="sm">{scheme.status}</Badge>
                    </td>

                    {/* Actions */}
                    <td className="px-5 py-3.5 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <Button
                          variant="secondary"
                          size="xs"
                          onClick={() => showDetails(scheme.id)}
                          icon={Eye}
                        >
                          Inspect
                        </Button>
                        {canEdit && (
                          <Button
                            variant="ghost"
                            size="xs"
                            onClick={() => openEdit(scheme)}
                            icon={Pencil}
                          >
                            Edit
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Bar */}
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
        title={detail?.scheme?.name || 'Scheme Dossier'}
        subtitle={`Jurisdiction: ${detail?.scheme?.district?.name || 'District'}, ${detail?.scheme?.district?.province?.name || 'Province'}`}
      >
        {detail?.scheme && (
          <div className="space-y-6">
            <div className="flex items-center justify-between pb-4 border-b border-slate-200">
              <span className="text-xs font-bold text-slate-500 uppercase tracking-wider font-mono">
                Official Operational Status
              </span>
              <Badge tone={detail.scheme.status} size="md">{detail.scheme.status}</Badge>
            </div>

            {/* Quick Metrics */}
            <div className="grid grid-cols-3 gap-3">
              <div className="p-3 bg-slate-50 rounded-md border border-slate-200 text-center">
                <div className="text-[10px] font-bold text-slate-500 uppercase font-mono">Area</div>
                <div className="text-base font-bold text-slate-900 font-mono mt-0.5 tabular-nums">
                  {detail.scheme.hectares ? `${formatNumber(detail.scheme.hectares, 1)} ha` : '—'}
                </div>
              </div>
              <div className="p-3 bg-slate-50 rounded-md border border-slate-200 text-center">
                <div className="text-[10px] font-bold text-slate-500 uppercase font-mono">Farmers</div>
                <div className="text-base font-bold text-slate-900 font-mono mt-0.5 tabular-nums">
                  {formatNumber(detail.scheme.farmerCount)}
                </div>
              </div>
              <div className="p-3 bg-slate-50 rounded-md border border-slate-200 text-center">
                <div className="text-[10px] font-bold text-slate-500 uppercase font-mono">Plots</div>
                <div className="text-base font-bold text-slate-900 font-mono mt-0.5 tabular-nums">
                  {formatNumber(detail.scheme.plotCount)}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">{[['Equipped hectares',detail.scheme.equippedHa],['Functional hectares',detail.scheme.functionalHa],['Irrigation method',detail.scheme.irrigationMethod],['Power source',detail.scheme.powerSource],['Measurement source',detail.scheme.measurementSource],['Measurement date',detail.scheme.measuredOn]].map(([label,value])=><div key={label} className="border rounded-md p-3"><div className="text-xs text-slate-500">{label}</div><div className="font-semibold">{value??'Not recorded'}</div></div>)}</div>
            {/* Metadata Fields */}
            <div className="space-y-2.5 text-xs">
              <div className="flex justify-between py-2 border-b border-slate-100">
                <span className="text-slate-500 font-medium">Ward:</span>
                <span className="font-semibold text-slate-800">{detail.scheme.ward || '—'}</span>
              </div>
              <div className="flex justify-between py-2 border-b border-slate-100">
                <span className="text-slate-500 font-medium">Water Source:</span>
                <span className="font-semibold text-slate-800">{detail.scheme.waterSource || '—'}</span>
              </div>
              <div className="flex justify-between py-2 border-b border-slate-100">
                <span className="text-slate-500 font-medium">Year Commissioned:</span>
                <span className="font-mono text-slate-800">{detail.scheme.yearEstablished || '—'}</span>
              </div>
              <div className="flex justify-between py-2 border-b border-slate-100">
                <span className="text-slate-500 font-medium">GPS Coordinates:</span>
                <span className="font-mono text-slate-800">
                  {detail.scheme.gpsLat && detail.scheme.gpsLng
                    ? `${detail.scheme.gpsLat}, ${detail.scheme.gpsLng}`
                    : 'Not recorded'}
                </span>
              </div>
            </div>

            {/* Related Modules Summary */}
            <div className="p-4 bg-slate-50 rounded-md border border-slate-200 space-y-2">
              <div className="text-xs font-bold text-slate-700 uppercase tracking-wider font-mono">
                Associated Registry Records
              </div>
              <div className="grid grid-cols-3 gap-2 pt-1">
                <div className="p-2 bg-white rounded border border-slate-200 text-center">
                  <div className="text-lg font-bold font-mono text-[#01275f]">{detail.relatedRecords?.equipmentCount ?? 0}</div>
                  <div className="text-[10px] text-slate-500 uppercase font-mono">Equipment</div>
                </div>
                <div className="p-2 bg-white rounded border border-slate-200 text-center">
                  <div className="text-lg font-bold font-mono text-[#02502a]">{detail.relatedRecords?.inspectionCount ?? 0}</div>
                  <div className="text-[10px] text-slate-500 uppercase font-mono">Inspections</div>
                </div>
                <div className="p-2 bg-white rounded border border-slate-200 text-center">
                  <div className="text-lg font-bold font-mono text-[#991b1b]">{detail.relatedRecords?.faultCount ?? 0}</div>
                  <div className="text-[10px] text-slate-500 uppercase font-mono">Faults</div>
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
        title={editingScheme ? `Update Scheme: ${editingScheme.name}` : 'Register New Irrigation Scheme'}
        description="Formal entry into the Department of Irrigation Development national spatial database."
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
              label="Commission Year"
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

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">{[['Equipped hectares','equippedHa','number'],['Functional hectares','functionalHa','number'],['Irrigation method','irrigationMethod','text'],['Power source','powerSource','text'],['Measurement source','measurementSource','text'],['Measurement date','measuredOn','date']].map(([label,key,type])=><Input key={key} label={label} type={type} {...(type==='number'?{min:0,step:'0.01'}:{})} value={form[key]} onChange={e=>updateForm(key,e.target.value)}/>)}</div>
          <Select
            label="Operational Status"
            value={form.status}
            onChange={e => updateForm('status', e.target.value)}
          >
            {STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
          </Select>

          <div className="pt-4 flex items-center justify-end gap-3 border-t border-slate-200">
            <Button variant="secondary" onClick={() => setFormOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" type="submit" loading={saving}>
              {editingScheme ? 'Update Record' : 'Register Scheme'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
