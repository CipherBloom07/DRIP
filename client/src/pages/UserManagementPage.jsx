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

function roleBadgeTone(roleKey) {
  switch (roleKey) {
    case 'Admin': return 'rose';
    case 'Manager': return 'indigo';
    case 'Officer': return 'blue';
    default: return 'neutral';
  }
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

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-slate-200/80">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">
              User Directory & Permissions
            </h1>
            <Badge tone="blue" size="sm">{users.length} Users ({activeCount} Active)</Badge>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Manage administrative personnel, field officers, jurisdiction scope, and RBAC policies.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="primary"
            size="sm"
            icon={Plus}
            onClick={openCreate}
          >
            Create User Account
          </Button>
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
            {/* Search Input */}
            <div className="relative flex-1 min-w-[200px]">
              <Search className="absolute left-3 top-2.5 w-4 h-4 text-slate-400" />
              <input
                type="search"
                value={search}
                onChange={e => setSearch(e.target.value)}
                placeholder="Search by name, username or email..."
                className="w-full pl-9 pr-4 py-2 bg-white border border-slate-300 rounded-lg text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500"
              />
            </div>

            {/* Role Filter */}
            <select
              value={roleFilter}
              onChange={e => setRoleFilter(e.target.value)}
              className="px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500"
            >
              <option value="">All Roles</option>
              {roles.map(r => <option key={r.id} value={r.id}>{r.name}</option>)}
            </select>

            {/* Status Filter */}
            <select
              value={statusFilter}
              onChange={e => setStatusFilter(e.target.value)}
              className="px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500"
            >
              <option value="">All Statuses</option>
              <option value="active">Active Only</option>
              <option value="inactive">Inactive Only</option>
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
              <tr className="bg-slate-50/50 border-b border-slate-200 text-slate-500 font-bold uppercase tracking-wider">
                <th className="px-6 py-3">Personnel</th>
                <th className="px-6 py-3">Assigned Role</th>
                <th className="px-6 py-3">Jurisdiction</th>
                <th className="px-6 py-3">Account Status</th>
                <th className="px-6 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan="5" className="p-12 text-center text-slate-400">
                    <RefreshCw className="w-5 h-5 animate-spin mx-auto mb-2 text-brand-600" />
                    <span>Loading user accounts...</span>
                  </td>
                </tr>
              ) : users.length === 0 ? (
                <tr>
                  <td colSpan="5" className="p-8">
                    <EmptyState
                      icon={Users}
                      title="No personnel found"
                      description="No user accounts match the current filter criteria."
                      actionLabel="Create Account"
                      onAction={openCreate}
                    />
                  </td>
                </tr>
              ) : (
                users.map((u) => {
                  const roleObj = roles.find(r => r.id === u.roleId);
                  const isCurrent = currentUser?.id === u.id;
                  return (
                    <tr key={u.id} className="hover:bg-slate-50/70 transition-colors group">
                      <td className="px-6 py-3.5">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-full bg-slate-100 text-slate-700 border border-slate-200 flex items-center justify-center font-bold text-xs uppercase shrink-0">
                            {u.fullName?.slice(0, 2) || u.username?.slice(0, 2) || 'US'}
                          </div>
                          <div>
                            <div className="font-bold text-slate-900 group-hover:text-brand-600 transition-colors flex items-center gap-1.5">
                              <span>{u.fullName}</span>
                              {isCurrent && (
                                <span className="text-[10px] bg-slate-100 text-slate-500 px-1.5 py-0.5 rounded font-medium">You</span>
                              )}
                            </div>
                            <div className="text-[11px] text-slate-400 flex items-center gap-2 mt-0.5">
                              <span>@{u.username}</span>
                              <span>·</span>
                              <span className="flex items-center gap-1">
                                <Mail className="w-3 h-3 text-slate-400" />
                                {u.email}
                              </span>
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-3.5">
                        <Badge tone={roleBadgeTone(roleObj?.key)} size="sm">
                          {roleObj?.name || u.role?.name || 'Staff'}
                        </Badge>
                      </td>
                      <td className="px-6 py-3.5 text-slate-700">
                        {u.province ? (
                          <div className="flex items-center gap-1.5">
                            <MapPin className="w-3.5 h-3.5 text-brand-500 shrink-0" />
                            <span className="font-medium">{u.province.name}</span>
                            {u.district && <span className="text-slate-400">({u.district.name})</span>}
                          </div>
                        ) : (
                          <span className="text-slate-400 italic">National Scope</span>
                        )}
                      </td>
                      <td className="px-6 py-3.5">
                        <Badge tone={u.isActive ? 'emerald' : 'neutral'} size="sm">
                          {u.isActive ? 'Active' : 'Inactive'}
                        </Badge>
                      </td>
                      <td className="px-6 py-3.5 text-right">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => requestReset(u)}
                            className="p-1.5 text-slate-400 hover:text-amber-600 hover:bg-amber-50 rounded-lg transition-colors"
                            title="Send Password Reset"
                          >
                            <KeyRound className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => openEdit(u)}
                            className="p-1.5 text-slate-400 hover:text-brand-600 hover:bg-brand-50 rounded-lg transition-colors"
                            title="Edit User"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          {!isCurrent && (
                            <button
                              type="button"
                              onClick={() => toggleStatus(u)}
                              className={`p-1.5 rounded-lg transition-colors ${
                                u.isActive
                                  ? 'text-slate-400 hover:text-rose-600 hover:bg-rose-50'
                                  : 'text-slate-400 hover:text-emerald-600 hover:bg-emerald-50'
                              }`}
                              title={u.isActive ? 'Deactivate User' : 'Activate User'}
                            >
                              {u.isActive ? <UserRoundX className="w-4 h-4" /> : <UserCheck className="w-4 h-4" />}
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Add / Edit User Modal */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingUser ? `Edit Account: ${editingUser.fullName}` : 'Register New User'}
        description="Configure account credentials, department role, and geographical coverage."
      >
        <form onSubmit={submitUser} className="space-y-4">
          <Input
            label="Full Name"
            required
            value={form.fullName}
            onChange={e => setForm(c => ({ ...c, fullName: e.target.value }))}
            placeholder="e.g. Tendai Moyo"
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Username"
              required
              value={form.username}
              onChange={e => setForm(c => ({ ...c, username: e.target.value }))}
              placeholder="e.g. tmoyo"
            />
            <Input
              label="Email Address"
              type="email"
              required
              value={form.email}
              onChange={e => setForm(c => ({ ...c, email: e.target.value }))}
              placeholder="t.moyo@drip.gov"
            />
          </div>

          <Select
            label="Role & Access Tier"
            required
            value={form.roleId}
            onChange={e => setForm(c => ({ ...c, roleId: e.target.value }))}
          >
            <option value="">Select Role</option>
            {roles.map(r => <option key={r.id} value={r.id}>{r.name} — {r.description || r.key}</option>)}
          </Select>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Select
              label="Province (Optional)"
              value={form.provinceId}
              onChange={e => setForm(c => ({ ...c, provinceId: e.target.value, districtId: '' }))}
            >
              <option value="">National / Head Office</option>
              {provinces.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
            </Select>

            <Select
              label="District (Optional)"
              value={form.districtId}
              disabled={!form.provinceId}
              onChange={e => setForm(c => ({ ...c, districtId: e.target.value }))}
            >
              <option value="">All Districts in Province</option>
              {districts.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
            </Select>
          </div>

          {!editingUser && (
            <Input
              label="Initial Password"
              type="password"
              required
              value={form.password}
              onChange={e => setForm(c => ({ ...c, password: e.target.value }))}
              placeholder="Minimum 8 characters"
            />
          )}

          <div className="pt-4 flex items-center justify-end gap-3 border-t border-slate-100">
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
