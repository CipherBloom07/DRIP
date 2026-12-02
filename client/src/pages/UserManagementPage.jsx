import { useEffect, useMemo, useState } from 'react';
import { KeyRound, Pencil, Plus, Search, UserCheck, UserRoundX, UsersRound, X } from 'lucide-react';
import api from '../api.js';
import { useAuth } from '../../context/AuthContext.jsx';

const blankForm = {
  fullName: '',
  username: '',
  email: '',
  roleId: '',
  provinceId: '',
  districtId: '',
  password: '',
};

function roleName(roles, roleKey) {
  return roles.find(role => role.key === roleKey)?.name || roleKey;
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
        setNotice('User details updated.');
      } else {
        await api.post('/users', { ...body, password: form.password });
        setNotice('User created. Share the temporary password through your approved secure channel.');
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
      setNotice(`${response.data.message}. In local development, check the API terminal for the one-time link.`);
    } catch (requestError) {
      setError(requestError.response?.data?.error || 'Could not send password-reset instructions.');
    }
  }

  const activeCount = users.filter(item => item.isActive).length;

  return (
    <div className="page-stack">
      <div className="page-heading">
        <div>
          <div className="eyebrow">ADMINISTRATION</div>
          <h1>User management</h1>
          <p>Create accounts, assign roles and manage access to DRIP.</p>
        </div>
        <button className="primary-button" type="button" onClick={openCreate}><Plus size={17} /> Add user</button>
      </div>

      {notice && <div className="success-banner" role="status">{notice}<button type="button" aria-label="Dismiss message" onClick={() => setNotice('')}><X size={16} /></button></div>}
      {error && <div className="form-alert page-alert" role="alert">{error}</div>}

      <section className="directory-summary">
        <div className="summary-icon"><UsersRound size={20} /></div>
        <div><strong>{loading ? '—' : users.length}</strong><span>Accounts shown</span></div>
        <span className="summary-divider" />
        <div><strong>{loading ? '—' : activeCount}</strong><span>Active in this view</span></div>
        <span className="summary-limit">Directory results capped at 200</span>
      </section>

      <section className="content-card directory-card">
        <div className="directory-toolbar">
          <label className="search-control">
            <Search size={17} />
            <input aria-label="Search users" type="search" placeholder="Search name, username or email" value={search} onChange={event => setSearch(event.target.value)} />
          </label>
          <label className="filter-control"><span>Role</span>
            <select aria-label="Filter users by role" value={roleFilter} onChange={event => setRoleFilter(event.target.value)}>
              <option value="">All roles</option>
              {roles.map(role => <option value={role.id} key={role.id}>{role.name}</option>)}
            </select>
          </label>
          <label className="filter-control"><span>Status</span>
            <select aria-label="Filter users by account status" value={statusFilter} onChange={event => setStatusFilter(event.target.value)}>
              <option value="">All statuses</option>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </select>
          </label>
        </div>
        <div className="table-scroll">
          <table className="data-table users-table">
            <thead>
              <tr><th>User</th><th>Username</th><th>Role</th><th>Location</th><th>Status</th><th>Last sign-in</th><th><span className="sr-only">Actions</span></th></tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td className="table-message" colSpan="7">Loading accounts…</td></tr>
              ) : users.length === 0 ? (
                <tr><td className="table-message" colSpan="7">No users match these filters.</td></tr>
              ) : users.map(item => (
                <tr key={item.id}>
                  <td><div className="table-user"><span className="table-avatar">{item.fullName.slice(0, 1).toUpperCase()}</span><span><strong>{item.fullName}</strong><small>{item.email}</small></span></div></td>
                  <td className="username-cell">{item.username}</td>
                  <td><span className="role-pill">{roleName(roles, item.role)}</span></td>
                  <td>{[item.districtName, item.provinceName].filter(Boolean).join(', ') || <span className="muted-cell">Not assigned</span>}</td>
                  <td><span className={`status-pill ${item.isActive ? 'status-active' : 'status-inactive'}`}><span />{item.isActive ? 'Active' : 'Inactive'}</span></td>
                  <td>{item.lastLoginAt ? new Date(item.lastLoginAt).toLocaleDateString() : <span className="muted-cell">Never</span>}</td>
                  <td>
                    <div className="row-actions">
                      <button type="button" className="row-action" title="Edit user" aria-label={`Edit ${item.fullName}`} onClick={() => openEdit(item)}><Pencil size={16} /></button>
                      <button type="button" className="row-action" title="Send password reset link" aria-label={`Reset password for ${item.fullName}`} disabled={!item.isActive} onClick={() => requestReset(item)}><KeyRound size={16} /></button>
                      <button type="button" className={`row-action ${item.isActive ? 'action-deactivate' : 'action-activate'}`} title={item.isActive ? 'Deactivate user' : 'Activate user'} aria-label={`${item.isActive ? 'Deactivate' : 'Activate'} ${item.fullName}`} disabled={item.id === currentUser?.id && item.isActive} onClick={() => toggleStatus(item)}>
                        {item.isActive ? <UserRoundX size={16} /> : <UserCheck size={16} />}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="table-footer">{users.length} account{users.length === 1 ? '' : 's'} in current results</div>
      </section>

      {modalOpen && (
        <div className="modal-backdrop" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) setModalOpen(false); }}>
          <section className="user-modal" role="dialog" aria-modal="true" aria-labelledby="user-modal-title">
            <div className="modal-heading">
              <div><div className="eyebrow">{editingUser ? 'EDIT ACCOUNT' : 'NEW ACCOUNT'}</div><h2 id="user-modal-title">{editingUser ? 'Update user details' : 'Create a user'}</h2></div>
              <button type="button" className="icon-button" aria-label="Close dialog" onClick={() => setModalOpen(false)}><X size={20} /></button>
            </div>
            <form onSubmit={submitUser}>
              <div className="form-grid">
                <label className="field-control full-span"><span>Full name</span><input className="text-input" value={form.fullName} required maxLength={100} onChange={event => setForm({ ...form, fullName: event.target.value })} /></label>
                <label className="field-control"><span>Username</span><input className="text-input" value={form.username} required minLength={3} maxLength={50} pattern="[a-zA-Z0-9._-]+" onChange={event => setForm({ ...form, username: event.target.value })} /></label>
                <label className="field-control"><span>Email</span><input className="text-input" type="email" value={form.email} required maxLength={100} onChange={event => setForm({ ...form, email: event.target.value })} /></label>
                <label className="field-control"><span>Role</span>
                  <select className="text-input" value={form.roleId} required onChange={event => setForm({ ...form, roleId: event.target.value })}>
                    <option value="">Choose a role</option>
                    {roles.map(role => <option value={role.id} key={role.id}>{role.name}</option>)}
                  </select>
                </label>
                <label className="field-control"><span>Province <small>Optional</small></span>
                  <select className="text-input" value={form.provinceId} onChange={event => setForm({ ...form, provinceId: event.target.value, districtId: '' })}>
                    <option value="">No province assigned</option>
                    {provinces.map(province => <option value={province.id} key={province.id}>{province.name}</option>)}
                  </select>
                </label>
                <label className="field-control"><span>District <small>Optional</small></span>
                  <select className="text-input" value={form.districtId} disabled={!form.provinceId} onChange={event => setForm({ ...form, districtId: event.target.value })}>
                    <option value="">No district assigned</option>
                    {districts.map(district => <option value={district.id} key={district.id}>{district.name}</option>)}
                  </select>
                </label>
                {!editingUser && (
                  <label className="field-control full-span"><span>Temporary password</span>
                    <input className="text-input" type="password" autoComplete="new-password" required minLength={8} maxLength={128} value={form.password} onChange={event => setForm({ ...form, password: event.target.value })} />
                    <small className="field-hint">At least 8 characters and include both letters and numbers. Share it through an approved secure channel.</small>
                  </label>
                )}
              </div>
              {error && <div className="form-alert" role="alert">{error}</div>}
              <div className="modal-actions">
                <button className="secondary-button" type="button" onClick={() => setModalOpen(false)}>Cancel</button>
                <button className="primary-button" type="submit" disabled={saving}>{saving ? 'Saving…' : editingUser ? 'Save changes' : 'Create account'}</button>
              </div>
            </form>
          </section>
        </div>
      )}
    </div>
  );
}
