import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  Clock,
  Eye,
  History,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Settings2,
  Droplets,
  Wrench,
  X,
  Zap,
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
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [editingEquipment, setEditingEquipment] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [detail, setDetail] = useState(null);
  const [serviceFormOpen, setServiceFormOpen] = useState(false);
  const [serviceDate, setServiceDate] = useState(new Date().toISOString().slice(0, 10));
  const [serviceDescription, setServiceDescription] = useState('');
  const [serviceSaving, setServiceSaving] = useState(false);
  const [serviceError, setServiceError] = useState('');

  useEffect(() => {
    let active = true;
    api.get('/schemes?page=1&pageSize=100')
      .then(res => { if (active) setSchemes(res.data.schemes || []); })
      .catch(err => { if (active) console.warn('Could not load scheme list:', err); });
    return () => { active = false; };
  }, []);

  const query = useMemo(() => {
    const params = new URLSearchParams({
      page: String(page),
      pageSize: String(PAGE_SIZE),
    });
    if (search.trim()) params.set('search', search.trim());
    if (schemeFilter) params.set('schemeId', schemeFilter);
    if (typeFilter) params.set('type', typeFilter);
    if (conditionFilter) params.set('condition', conditionFilter);
    return params.toString();
  }, [page, search, schemeFilter, typeFilter, conditionFilter]);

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
        if (active) setError(requestError.response?.data?.error || 'Could not load equipment catalog.');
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
        setNotice('Equipment details updated successfully.');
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
      setServiceError(requestError.response?.data?.error || 'Could not record service activity.');
      setServiceSaving(false);
      return;
    }

    setServiceDate(new Date().toISOString().slice(0, 10));
    setServiceDescription('');
    setServiceFormOpen(false);
    setNotice('Service activity logged.');
    try {
      const response = await api.get(`/equipment/${detail.equipment.id}`);
      setDetail(response.data);
    } catch {
      setServiceError('Service was saved, but history could not refresh.');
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
    <div className="space-y-6">
      {/* 1. Official Institutional Page Header */}
      <div className="bg-white p-5 rounded-lg border border-slate-200 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider font-mono">
              DEPARTMENT OF IRRIGATION DEVELOPMENT • ASSET INVENTORY
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
              Equipment Inventory &amp; Machinery Assets
            </h1>
            <Badge tone="navy" size="sm" uppercase>{pagination.totalItems} Assets On Record</Badge>
          </div>
          <p className="text-xs text-slate-600 mt-1 max-w-2xl leading-relaxed">
            Registry of mechanical pumps, electric motors, solar arrays, water delivery canal gates, and ongoing servicing logs.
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
              Register Equipment Asset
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

      {/* 2. Main Table Card with Government Filter Toolbar */}
      <Card>
        <div className="p-4 bg-slate-50 border-b border-slate-200 flex flex-col lg:flex-row items-stretch lg:items-center gap-3 justify-between">
          <div className="flex-1 flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            {/* Search Input */}
            <div className="relative flex-1 min-w-[200px]">
              <Search className="absolute left-3 top-2.5 w-4 h-4 text-slate-400" strokeWidth={1.75} />
              <input
                type="search"
                value={search}
                onChange={e => { setSearch(e.target.value); setPage(1); }}
                placeholder="Search equipment or serial..."
                className="w-full pl-9 pr-4 py-1.5 bg-white border border-slate-300 rounded-md text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#01275f]/20 focus:border-[#01275f]"
              />
            </div>

            {/* Scheme Filter */}
            <select
              value={schemeFilter}
              onChange={e => { setSchemeFilter(e.target.value); setPage(1); }}
              className="px-3 py-1.5 bg-white border border-slate-300 rounded-md text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#01275f]/20 focus:border-[#01275f] max-w-xs"
            >
              <option value="">All Schemes</option>
              {schemes.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>

            {/* Type Filter */}
            <select
              value={typeFilter}
              onChange={e => { setTypeFilter(e.target.value); setPage(1); }}
              className="px-3 py-1.5 bg-white border border-slate-300 rounded-md text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#01275f]/20 focus:border-[#01275f]"
            >
              <option value="">All Machinery Types</option>
              {TYPES.map(t => <option key={t} value={t}>{t}</option>)}
            </select>

            {/* Condition Filter */}
            <select
              value={conditionFilter}
              onChange={e => { setConditionFilter(e.target.value); setPage(1); }}
              className="px-3 py-1.5 bg-white border border-slate-300 rounded-md text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#01275f]/20 focus:border-[#01275f]"
            >
              <option value="">All Operating Conditions</option>
              {CONDITIONS.map(c => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>

          {(search || schemeFilter || typeFilter || conditionFilter) && (
            <Button variant="ghost" size="xs" onClick={resetFilters} icon={X}>
              Clear Filters
            </Button>
          )}
        </div>

        {/* Equipment Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-slate-100/90 border-b-2 border-slate-300 text-slate-700 font-bold uppercase tracking-wider text-[11px]">
                <th className="px-5 py-3">Asset Name &amp; Type</th>
                <th className="px-5 py-3">Assigned Scheme</th>
                <th className="px-5 py-3">Power Source</th>
                <th className="px-5 py-3">Operating Condition</th>
                <th className="px-5 py-3">Installed</th>
                <th className="px-5 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {loading ? (
                <tr>
                  <td colSpan="6" className="p-12 text-center text-slate-500">
                    <RefreshCw className="w-5 h-5 animate-spin mx-auto mb-2 text-[#01275f]" />
                    <span className="font-medium">Querying equipment database...</span>
                  </td>
                </tr>
              ) : equipment.length === 0 ? (
                <tr>
                  <td colSpan="6" className="p-8">
                    <EmptyState
                      icon={Wrench}
                      title="No equipment records found"
                      description="No assets match the selected filters or search keywords."
                      actionLabel={canEdit ? "Register Equipment Asset" : undefined}
                      onAction={openCreate}
                    />
                  </td>
                </tr>
              ) : (
                equipment.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50 transition-colors group">
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded bg-slate-100 border border-slate-200 text-slate-700 flex items-center justify-center shrink-0">
                          <Wrench className="w-4 h-4" strokeWidth={1.75} />
                        </div>
                        <div>
                          <div className="font-bold text-slate-900 group-hover:text-[#01275f] transition-colors">
                            {item.name}
                          </div>
                          <div className="text-[11px] text-slate-500 font-mono">
                            Type: {item.type}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-3.5 font-medium text-slate-700">
                      <div className="flex items-center gap-1.5 font-semibold text-slate-900">
                        <Droplets className="w-3.5 h-3.5 text-[#0d59a8] shrink-0" strokeWidth={1.75} />
                        <span>{item.scheme?.name || 'Unassigned'}</span>
                      </div>
                      <div className="text-[11px] text-slate-500 pl-5">
                        {item.scheme?.district?.name || 'District unassigned'}
                      </div>
                    </td>
                    <td className="px-5 py-3.5 text-slate-700">
                      {item.powerSource ? (
                        <span className="flex items-center gap-1 font-medium">
                          <Zap className="w-3.5 h-3.5 text-amber-600" />
                          <span>{item.powerSource}</span>
                        </span>
                      ) : '—'}
                    </td>
                    <td className="px-5 py-3.5">
                      <Badge tone={item.condition} size="sm">{item.condition}</Badge>
                    </td>
                    <td className="px-5 py-3.5 text-slate-700 font-mono text-[11px]">
                      {item.installationDate || '—'}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <Button
                          variant="secondary"
                          size="xs"
                          onClick={() => showDetails(item.id)}
                          icon={History}
                        >
                          Service Log
                        </Button>
                        {canEdit && (
                          <Button
                            variant="ghost"
                            size="xs"
                            onClick={() => openEdit(item)}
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

        <Pagination
          page={page}
          totalPages={pagination.totalPages}
          totalItems={pagination.totalItems}
          pageSize={PAGE_SIZE}
          onPageChange={setPage}
        />
      </Card>

      {/* Equipment Detail & Service History SlideOver */}
      <SlideOver
        isOpen={Boolean(detail)}
        onClose={() => setDetail(null)}
        title={detail?.equipment?.name || 'Equipment Technical Record'}
        subtitle={`Type: ${detail?.equipment?.type} · Scheme: ${detail?.equipment?.scheme?.name || '—'}`}
      >
        {detail?.equipment && (
          <div className="space-y-6">
            <div className="flex items-center justify-between pb-4 border-b border-slate-200">
              <span className="text-xs font-bold text-slate-500 uppercase tracking-wider font-mono">
                Assessed Condition
              </span>
              <Badge tone={detail.equipment.condition} size="md">{detail.equipment.condition}</Badge>
            </div>

            <div className="space-y-2.5 text-xs">
              <div className="flex justify-between py-2 border-b border-slate-100">
                <span className="text-slate-500 font-medium">Power Source:</span>
                <span className="font-semibold text-slate-900">{detail.equipment.powerSource || '—'}</span>
              </div>
              <div className="flex justify-between py-2 border-b border-slate-100">
                <span className="text-slate-500 font-medium">Installation Date:</span>
                <span className="font-mono text-slate-900">{detail.equipment.installationDate || '—'}</span>
              </div>
              {detail.equipment.notes && (
                <div className="py-2 border-b border-slate-100">
                  <span className="text-slate-500 block mb-1 font-medium">Asset Specifications / Notes:</span>
                  <p className="text-slate-800 bg-slate-50 p-2.5 rounded border border-slate-200 leading-relaxed">
                    {detail.equipment.notes}
                  </p>
                </div>
              )}
            </div>

            {/* Service Activity Timeline */}
            <div>
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider font-mono flex items-center gap-1.5">
                  <History className="w-4 h-4 text-[#01275f]" />
                  <span>Maintenance History Log</span>
                </h3>
                {canEdit && (
                  <Button
                    variant="secondary"
                    size="xs"
                    icon={Plus}
                    onClick={() => setServiceFormOpen(!serviceFormOpen)}
                  >
                    {serviceFormOpen ? 'Close Form' : 'Log Maintenance'}
                  </Button>
                )}
              </div>

              {serviceFormOpen && (
                <form onSubmit={submitService} className="p-4 bg-slate-50 rounded-md border border-slate-200 space-y-3 mb-4">
                  <Input
                    label="Maintenance / Service Date"
                    type="date"
                    required
                    value={serviceDate}
                    onChange={e => setServiceDate(e.target.value)}
                  />
                  <div>
                    <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5 font-mono">
                      Work Description &amp; Technicians Involved
                    </label>
                    <textarea
                      required
                      rows={3}
                      value={serviceDescription}
                      onChange={e => setServiceDescription(e.target.value)}
                      placeholder="Specify mechanical repairs, replaced seals/bearings, electrical tests..."
                      className="w-full bg-white border border-slate-300 rounded-md text-xs p-2.5 text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#01275f]/20 focus:border-[#01275f]"
                    />
                  </div>
                  {serviceError && <p className="text-xs text-[#991b1b] font-medium">{serviceError}</p>}
                  <div className="flex justify-end gap-2">
                    <Button variant="secondary" size="xs" onClick={() => setServiceFormOpen(false)}>
                      Cancel
                    </Button>
                    <Button variant="primary" size="xs" type="submit" loading={serviceSaving}>
                      Save Maintenance Record
                    </Button>
                  </div>
                </form>
              )}

              {detail.services && detail.services.length > 0 ? (
                <div className="space-y-3">
                  {detail.services.map((srv, index) => (
                    <div key={srv.id || index} className="p-3.5 bg-white rounded-md border border-slate-200 shadow-xs">
                      <div className="flex items-center justify-between text-xs mb-1">
                        <span className="font-bold text-slate-900 flex items-center gap-1.5 font-mono">
                          <Calendar className="w-3.5 h-3.5 text-slate-400" />
                          <span>{srv.serviceDate}</span>
                        </span>
                        <span className="text-[10px] text-slate-500 uppercase font-mono">Official Entry</span>
                      </div>
                      <p className="text-xs text-slate-700 leading-relaxed">{srv.description}</p>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="py-6 text-center text-xs text-slate-500 bg-slate-50 rounded-md border border-dashed border-slate-200">
                  No routine maintenance or repairs recorded for this unit yet.
                </div>
              )}
            </div>
          </div>
        )}
      </SlideOver>

      {/* Add / Edit Equipment Modal */}
      <Modal
        isOpen={formOpen}
        onClose={() => setFormOpen(false)}
        title={editingEquipment ? `Update Asset: ${editingEquipment.name}` : 'Register Machinery Asset'}
        description="Catalog asset details, power ratings, and deployment scheme."
      >
        <form onSubmit={submitEquipment} className="space-y-4">
          <Select
            label="Irrigation Scheme"
            required
            value={form.schemeId}
            onChange={e => updateForm('schemeId', e.target.value)}
          >
            <option value="">Select Scheme</option>
            {schemes.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
          </Select>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Asset Name / Machinery Tag"
              required
              value={form.name}
              onChange={e => updateForm('name', e.target.value)}
              placeholder="e.g. Centrifugal Pump Unit 1"
            />
            <Select
              label="Equipment Type"
              value={form.type}
              onChange={e => updateForm('type', e.target.value)}
            >
              {TYPES.map(t => <option key={t} value={t}>{t}</option>)}
            </Select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Power Source"
              value={form.powerSource}
              onChange={e => updateForm('powerSource', e.target.value)}
              placeholder="e.g. Solar 15kW, Grid Electric, Diesel"
            />
            <Select
              label="Operating Condition"
              value={form.condition}
              onChange={e => updateForm('condition', e.target.value)}
            >
              {CONDITIONS.map(c => <option key={c} value={c}>{c}</option>)}
            </Select>
          </div>

          <Input
            label="Commissioning / Installation Date"
            type="date"
            value={form.installationDate}
            onChange={e => updateForm('installationDate', e.target.value)}
          />

          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5 font-mono">
              Technical Specifications &amp; Serial Data
            </label>
            <textarea
              rows={3}
              value={form.notes}
              onChange={e => updateForm('notes', e.target.value)}
              placeholder="Model number, manufacturer, rated discharge capacity, warranty info..."
              className="w-full bg-white border border-slate-300 rounded-md text-xs p-2.5 text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#01275f]/20 focus:border-[#01275f]"
            />
          </div>

          <div className="pt-4 flex items-center justify-end gap-3 border-t border-slate-200">
            <Button variant="secondary" onClick={() => setFormOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" type="submit" loading={saving}>
              {editingEquipment ? 'Save Changes' : 'Register Equipment'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
