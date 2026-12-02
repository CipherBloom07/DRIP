// Internal role keys remain stable while display labels may change.
const PERMISSIONS = {
  Admin: '*',
  Manager: [
    'audit:view', 'scheme:view', 'scheme:edit', 'equipment:view', 'equipment:edit',
    'inspection:view', 'inspection:create', 'fault:view', 'fault:report', 'fault:assign',
    'fault:update', 'fault:close', 'maintenance:view', 'maintenance:create', 'maintenance:complete',
    'dashboard:view', 'report:export', 'notification:view',
  ],
  Officer: [
    'scheme:view', 'scheme:edit', 'equipment:view', 'equipment:edit',
    'inspection:view', 'inspection:create', 'fault:view', 'fault:report', 'fault:assign',
    'fault:update', 'fault:close', 'maintenance:view', 'maintenance:create', 'maintenance:complete',
    'dashboard:view', 'report:export', 'notification:view',
  ],
  FieldOfficer: [
    'scheme:view', 'equipment:view', 'inspection:view', 'inspection:create',
    'fault:view', 'fault:report', 'fault:close', 'dashboard:view', 'notification:view',
  ],
  Technician: [
    'scheme:view', 'equipment:view', 'fault:view', 'fault:report',
    'fault:update', 'maintenance:view', 'maintenance:complete', 'dashboard:view', 'notification:view',
  ],
};

export function requirePermission(...perms) {
  return (req, res, next) => {
    const role = req.user?.role;
    if (!role) return res.status(401).json({ error: 'Unauthorized' });
    const allowed = PERMISSIONS[role];
    if (allowed === '*' || (Array.isArray(allowed) && perms.every(p => allowed.includes(p)))) return next();
    return res.status(403).json({ error: 'Forbidden: insufficient permissions' });
  };
}

export function requireRole(...roles) {
  return (req, res, next) => {
    if (roles.includes(req.user?.role)) return next();
    return res.status(403).json({ error: 'Forbidden' });
  };
}