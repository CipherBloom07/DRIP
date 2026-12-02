# DRIP authentication and authorization

## Sign-in

Users sign in with their username or email and password. Password verification uses bcrypt. Email identifiers are normalized to lowercase. A generic `401 Invalid credentials` response is used for missing users, wrong passwords and deactivated accounts. Five consecutive incorrect passwords lock the account for `LOCKOUT_MINUTES` (15 by default); locked accounts receive HTTP 423. A successful login clears the failed-attempt count, records `last_login_at`, and writes an audit event.

Administrators with an enrolled TOTP secret must complete the existing two-factor challenge before a session is issued.

## Cookies and server-side sessions

- Access token: HTTP-only, `SameSite=Strict`, secure in production, 15 minutes by default.
- Refresh/session cookie: HTTP-only, `SameSite=Strict`, secure in production, rotated on refresh.
- Idle timeout: `SESSION_IDLE_MINUTES` (30 minutes by default).
- Cookie `Path` is `/`; the client sends credentials through Axios.
- A database-backed refresh-token row is checked on each protected request, so logout, password reset, account deactivation, and password change revoke access immediately.
- Refresh tokens are one-time rotated and their hashes—not their plaintext values—are stored.
- CORS allows the configured `CLIENT_URL` and credentials. Do not use wildcard origins with credentials.

The Vite dev server proxies API calls to the backend, keeping the browser and API on the same origin in development. Production must serve the frontend and API on compatible same-site origins so the strict cookie policy remains effective.

## Password reset

1. `POST /api/auth/forgot-password` returns the same HTTP status and message whether an active account exists or not.
2. The API creates a random 256-bit one-time token; only its SHA-256 hash and expiry are stored.
3. Configure SMTP (`SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, optional SMTP credentials, and `SMTP_FROM`) for delivery.
4. A local developer can set `RESET_TOKEN_OUTPUT=console` outside production to print the one-time link in the API terminal. The token expires after `RESET_TOKEN_TTL_MINUTES` (30 minutes by default).
5. `POST /api/auth/reset-password` accepts a valid token once, hashes the new password, resets lockout state, consumes all outstanding reset tokens, and revokes existing sessions.

There is no administrator-set password shortcut. The administrator user action sends the same one-time reset link. If mail delivery is not configured, the administrator endpoint returns 503 and does not present a false success.

## Password requirements

Passwords must be at least eight characters and contain at least one letter and one number. Passwords are bcrypt-hashed with `BCRYPT_ROUNDS`; they are not returned by user APIs, written to the audit log, or included in reset URLs.

## Role-based authorization

Authorization is enforced by Express middleware on every protected route. `/api/users` and `/api/roles` require an authenticated `Admin`. Province and district reference endpoints require `scheme:view`. The Scheme Register read endpoints require `scheme:view`; create, edit, and delete require `scheme:edit`. The audit route uses the `audit:view` permission. Unknown roles fail closed. Changing client state or manually navigating to a hidden page does not grant API access.

The permission map in `server/src/middleware/rbac.js` is the extension point for future module permissions. Internal role keys remain stable even when display labels change. User management also blocks an administrator from removing their own active administrator access and blocks deactivation/reassignment of the last active administrator.

## Security and operations notes

- HTTPS is required in production (`secure` cookies).
- Use strong, unique JWT access and refresh secrets; keep them only in server environment variables.
- Keep login and password-reset rate limits enabled.
- Set production `NODE_ENV=production`; local reset-link logging is explicitly disabled in production.
- Configure and validate email delivery before using production password resets.
- Review `audit_logs` under the applicable departmental retention policy.
