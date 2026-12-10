import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  KeyRound,
  Mail,
  MapPin,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Shield,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
  UserRoundX,
  Users,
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
import EmptyState from '../components/ui/EmptyState.jsx';

const blankForm = {
  fullName: '',
  username: '',
  email: '',
  roleId: '',
  provinceId: '',
  districtId: '',
  password: '',
};

function roleBadgeTone(roleName) {
  switch (roleName) {
    case 'Admin': return 'rose';
    case 'Manager': return 'indigo';
    case 'Officer': return 'blue';
    default: return 'neutral';
  }
}

function registrationReadyForActivation(item) {
  return !item.registrationPending || (item.role !== 'Admin' && Boolean(item.provinceId));
}

export default function UserManagementPage() {
  const { user: currentUser } = useAuth();
  const [users, setUsers] = useState([]);
  const [roles, setRoles] = useState([]);
  const [provinces, setProvinces] = useState([]);
  const [districts, setDistricts] = useState([]);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [form, setForm] = useState(blankForm);
  const [editingUser, setEditingUser] = useState(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const query = useMemo(() => {
    const params = new URLSearchParams();
    if (search.trim()) params.set('search', search.trim());
    if (roleFilter) params.set('roleId', roleFilter);
    if (statusFilter) params.set('status', statusFilter);
    return params.toString();
  }, [search, roleFilter, statusFilter]);

  useEffect(() => {
    let active = true;
    const timer = setTimeout(async () => {
      setLoading(true);
      setError('');
      try {
        const [usersResult, rolesResult, provincesResult] = await Promise.all([
          api.get(`/users${query ? `?${query}` : ''}`),
          api.get('/roles'),
          api.get('/locations/provinces'),
        ]);
        if (!active) return;
        setUsers(usersResult.data.users);
        setRoles(rolesResult.data.roles);
        setProvinces(provincesResult.data.provinces);
      } catch (requestError) {
        if (active) setError(requestError.response?.data?.error || 'Could not load user directory.');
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
    if (!modalOpen || !form.provinceId) {
      setDistricts([]);
      return () => { active = false; };
    }
    api.get(`/locations/provinces/${form.provinceId}/districts`)
      .then(response => { if (active) setDistricts(response.data.districts); })
      .catch(requestError => {
        if (active) setError(requestError.response?.data?.error || 'Could not load districts.');
      });
    return () => { active = false; };
  }, [modalOpen, form.provinceId]);

  function openCreate() {
    setEditingUser(null);
    setForm({ ...blankForm, roleId: roles.find(role => role.key === 'FieldOfficer')?.id?.toString() || '' });
    setError('');
    setModalOpen(true);
  }

  function openEdit(item) {
    setEditingUser(item);
    setForm({
      fullName: item.fullName,
      username: item.username,
      email: item.email,
      roleId: String(item.roleId),
      provinceId: item.provinceId ? String(item.provinceId) : '',
      districtId: item.districtId ? String(item.districtId) : '',
      password: '',
    });
    setError('');
    setModalOpen(true);
  }

  async function refreshUsers() {
    const response = await api.get(`/users${query ? `?${query}` : ''}`);
    setUsers(response.data.users);
  }

  async function submitUser(event) {
    event.preventDefault();
    setSaving(true);
    setError('');
    setNotice('');
    const body = {
      fullName: form.fullName,
      username: form.username,
      email: form.email,
      roleId: Number(form.roleId),
      provinceId: form.provinceId ? Number(form.provinceId) : null,
      districtId: form.districtId ? Number(form.districtId) : null,
    };
    try {
      if (editingUser) {
        await api.put(`/users/${editingUser.id}`, body);
        setNotice('User account details updated successfully.');
      } else {
        await api.post('/users', { ...body, password: form.password });
        setNotice('User created. Share temporary credentials through approved secure channels.');
      }
      setModalOpen(false);
      await refreshUsers();
    } catch (requestError) {
      setError(requestError.response?.data?.error || 'Could not save this user.');
    } finally {
      setSaving(false);
    }
  }

  async function toggleStatus(item) {
    const nextActive = !item.isActive;
    if(nextActive&&item.registrationPending&&!window.confirm('Confirm you have verified this applicant and assigned the correct role and province. Approve registration?'))return;
    if (!nextActive && !window.confirm(`Deactivate ${item.fullName}? Their active sessions will be revoked.`)) return;
    setError('');
    setNotice('');
    try {
      await api.patch(`/users/${item.id}/status`, { isActive: nextActive });
      setNotice(`${item.fullName} ${nextActive ? 'activated' : 'deactivated'}.`);
      await refreshUsers();
    } catch (requestError) {
      setError(requestError.response?.data?.error || 'Could not update account status.');
    }
  }

  async function requestReset(item) {
    if (!window.confirm(`Send a secure password-reset link to ${item.email}?`)) return;
    setError('');
    setNotice('');
    try {
      const response = await api.post(`/users/${item.id}/reset-password`);
      setNotice(`${response.data.message}. Check terminal/logs in local environments.`);
    } catch (requestError) {
      setError(requestError.response?.data?.error || 'Could not send password-reset instructions.');
    }
  }

  const activeCount = users.filter(item => item.isActive).length;
  const pendingCount=users.filter(item=>item.registrationPending).length;

  return (
    <div className="space-y-6">
      {pendingCount>0&&<div className="border border-amber-200 bg-amber-50 p-3 rounded-lg text-sm text-slate-800"><strong>{pendingCount} pending registration(s) in this view.</strong> Verify identity, edit role and province/district, then activate the account. Do not approve unverified applicants.</div>}
      {/* 1. Official Institutional Page Header */}
      <div className="bg-white p-5 rounded-lg border border-slate-200 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider font-mono">
              DEPARTMENT OF IRRIGATION DEVELOPMENT • SECURITY &amp; ACCESS CONTROL
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
              User Directory &amp; RBAC Permissions
            </h1>
            <Badge tone="navy" size="sm" uppercase>{users.length} Accounts ({activeCount} Active)</Badge>
          </div>
          <p className="text-xs text-slate-600 mt-1 max-w-2xl leading-relaxed">
            Manage government administrative personnel, technical field officers, geographic jurisdiction scopes, and system access rights.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="primary"
            size="sm"
            icon={Plus}
            onClick={openCreate}
          >
            Create Personnel Account
          </Button>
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
            {/* Search Input */}
            <div className="relative flex-1 min-w-[200px]">
              <Search className="absolute left-3 top-2.5 w-4 h-4 text-slate-400" strokeWidth={1.75} />
              <input
                type="search"
                value={search}
                onChange={e => setSearch(e.target.value)}
                placeholder="Search by name, username or email..."
                className="w-full pl-9 pr-4 py-1.5 bg-white border border-slate-300 rounded-md text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#01275f]/20 focus:border-[#01275f]"
              />
            </div>

            {/* Role Filter */}
            <select
              value={roleFilter}
              onChange={e => setRoleFilter(e.target.value)}
              className="px-3 py-1.5 bg-white border border-slate-300 rounded-md text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#01275f]/20 focus:border-[#01275f]"
            >
              <option value="">All Security Roles</option>
              {roles.map(r => <option key={r.id} value={r.id}>{r.name}</option>)}
            </select>

            {/* Status Filter */}
            <select
              value={statusFilter}
              onChange={e => setStatusFilter(e.target.value)}
              className="px-3 py-1.5 bg-white border border-slate-300 rounded-md text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#01275f]/20 focus:border-[#01275f]"
            >
              <option value="">All Account Statuses</option>
              <option value="active">Active Accounts Only</option>
              <option value="inactive">Inactive / Suspended Only</option>
            </select>
          </div>

          {(search || roleFilter || statusFilter) && (
            <Button
              variant="ghost"
              size="xs"
              onClick={() => { setSearch(''); setRoleFilter(''); setStatusFilter(''); }}
              icon={X}
            >
              Clear Filters
            </Button>
          )}
        </div>

        {/* Users Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-slate-100/90 border-b-2 border-slate-300 text-slate-700 font-bold uppercase tracking-wider text-[11px]">
                <th className="px-5 py-3">Government Personnel</th>
                <th className="px-5 py-3">Assigned Role</th>
                <th className="px-5 py-3">Jurisdiction Scope</th>
                <th className="px-5 py-3">Account Status</th>
                <th className="px-5 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {loading ? (
                <tr>
                  <td colSpan="5" className="p-12 text-center text-slate-500">
                    <RefreshCw className="w-5 h-5 animate-spin mx-auto mb-2 text-[#01275f]" />
                    <span className="font-medium">Querying personnel directory...</span>
                  </td>
                </tr>
              ) : users.length === 0 ? (
                <tr>
                  <td colSpan="5" className="p-8">
                    <EmptyState
                      icon={Users}
                      title="No personnel accounts found"
                      description="No users match the search query or role filter criteria."
                      actionLabel="Create Personnel Account"
                      onAction={openCreate}
                    />
                  </td>
                </tr>
              ) : (
                users.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50 transition-colors group">
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded bg-slate-100 border border-slate-200 text-slate-700 flex items-center justify-center font-bold text-xs uppercase font-mono">
                          {item.fullName ? item.fullName.slice(0, 2) : 'DR'}
                        </div>
                        <div>
                          <div className="font-bold text-slate-900 flex items-center gap-2">
                            <span>{item.fullName}</span>
                            {item.id === currentUser?.id && (
                              <Badge tone="navy" size="xs">Current Session</Badge>
                            )}
                          </div>
                          <div className="text-[11px] text-slate-500 font-mono">
                            @{item.username} · {item.email}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-3.5">
                      <Badge tone={roleBadgeTone(item.role)} size="sm">
                        {item.role || 'Unassigned'}
                      </Badge>
                    </td>
                    <td className="px-5 py-3.5 text-slate-700">
                      {item.districtName ? (
                        <div className="flex items-center gap-1.5 font-medium">
                          <MapPin className="w-3.5 h-3.5 text-slate-400" />
                          <span>{item.districtName}, {item.provinceName}</span>
                        </div>
                      ) : item.provinceName ? (
                        <div className="flex items-center gap-1.5 font-medium">
                          <MapPin className="w-3.5 h-3.5 text-slate-400" />
                          <span>{item.provinceName} (Provincial Scope)</span>
                        </div>
                      ) : (
                        <span className="text-slate-600 font-medium">National Jurisdiction</span>
                      )}
                    </td>
                    <td className="px-5 py-3.5">
                      <Badge tone={item.isActive ? 'functional' : 'non-functional'} size="sm">
                        {item.isActive ? 'Active' : 'Suspended'}
                      </Badge>
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <Button
                          variant="secondary"
                          size="xs"
                          onClick={() => openEdit(item)}
                          icon={Pencil}
                        >
                          Edit
                        </Button>
                        <Button
                          variant="ghost"
                          size="xs"
                          onClick={() => requestReset(item)}
                          icon={KeyRound}
                        >
                          Reset
                        </Button>
                        {item.id !== currentUser?.id && (
                          <Button
                            variant="ghost"
                            size="xs"
                            onClick={() => toggleStatus(item)}
                            disabled={!registrationReadyForActivation(item)}
                            title={item.registrationPending && !registrationReadyForActivation(item)
                              ? 'Edit this account and assign a non-administrator role and province before activation'
                              : undefined}
                            className={item.isActive ? 'text-[#991b1b] hover:bg-[#fef2f2]' : 'text-[#02502a] hover:bg-[#ecfdf5]'}
                          >
                            {item.isActive ? 'Deactivate' : 'Activate'}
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
      </Card>

      {/* Add / Edit User Modal */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingUser ? `Update Account: ${editingUser.fullName}` : 'Create Official Personnel Account'}
        description="Provision administrative credentials and assign geographic oversight."
      >
        <form onSubmit={submitUser} className="space-y-4">
          <Input
            label="Full Name"
            required
            value={form.fullName}
            onChange={e => setForm(f => ({ ...f, fullName: e.target.value }))}
            placeholder="e.g. Farai Moyo"
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Username"
              required
              value={form.username}
              onChange={e => setForm(f => ({ ...f, username: e.target.value }))}
              placeholder="e.g. fmoyo"
            />
            <Input
              label="Official Email Address"
              type="email"
              required
              value={form.email}
              onChange={e => setForm(f => ({ ...f, email: e.target.value }))}
              placeholder="e.g. fmoyo@drip.gov"
            />
          </div>

          <Select
            label="Role &amp; Privilege Level"
            required
            value={form.roleId}
            onChange={e => setForm(f => ({ ...f, roleId: e.target.value }))}
          >
            <option value="">Select Role</option>
            {roles.map(r => (
              <option key={r.id} value={r.id}>
                {r.name} — {r.description}
              </option>
            ))}
          </Select>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Select
              label={editingUser?.registrationPending ? 'Province Scope (Required for Activation)' : 'Province Scope (Optional)'}
              required={Boolean(editingUser?.registrationPending)}
              value={form.provinceId}
              onChange={e => setForm(f => ({ ...f, provinceId: e.target.value, districtId: '' }))}
            >
              <option value="">National Scope</option>
              {provinces.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
            </Select>

            <Select
              label="District Scope (Optional)"
              value={form.districtId}
              disabled={!form.provinceId}
              onChange={e => setForm(f => ({ ...f, districtId: e.target.value }))}
            >
              <option value="">Whole Province</option>
              {districts.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
            </Select>
          </div>

          {!editingUser && (
            <Input
              label="Initial Password"
              type="password"
              required
              value={form.password}
              onChange={e => setForm(f => ({ ...f, password: e.target.value }))}
              placeholder="Temporary secure password"
            />
          )}

          <div className="pt-4 flex items-center justify-end gap-3 border-t border-slate-200">
            <Button variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" type="submit" loading={saving}>
              {editingUser ? 'Save Changes' : 'Create User'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
