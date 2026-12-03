export function validateProductionEnvironment(env = process.env) {
  if (env.NODE_ENV !== 'production') return;
  const fail = message => { throw new Error(message); };
  let url;
  try { url = new URL(env.CLIENT_URL); } catch { fail('CLIENT_URL must be the public HTTPS origin'); }
  if (url.protocol !== 'https:' || url.origin !== env.CLIENT_URL || ['localhost','127.0.0.1','[::1]'].includes(url.hostname)) fail('CLIENT_URL must be the public HTTPS origin without a trailing slash');
  for (const key of ['JWT_ACCESS_SECRET','JWT_REFRESH_SECRET']) {
    if (!env[key] || env[key].length < 32 || /change_me|replace_with|example|test-secret/i.test(env[key])) fail(key + ' requires a strong unique secret');
  }
  if (env.JWT_ACCESS_SECRET === env.JWT_REFRESH_SECRET) fail('JWT secrets must be distinct');
  if (!env.DATABASE_URL && (!env.DB_NAME || !env.DB_USER || !env.DB_PASSWORD)) fail('Database credentials are required');
  if (!env.SMTP_HOST || !env.SMTP_FROM) fail('SMTP_HOST and SMTP_FROM are required for password recovery');
  if (env.RESET_TOKEN_OUTPUT === 'console') fail('Console password recovery is not allowed in production');
  if (env.DRIP_ADMIN_PASSWORD === 'Admin123') fail('Development administrator password is prohibited');
  if (env.TRUST_PROXY !== '0' && env.TRUST_PROXY !== '1') fail('Set TRUST_PROXY to 0 (direct) or 1 (one trusted reverse proxy)');
}
