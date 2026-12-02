# DRIP REST API

Base URL in development: `http://localhost:5000/api`. The Vite client proxies `/api` automatically. JSON endpoints use `{ "error": "..." }` for errors; successful authentication and user endpoints wrap their primary record in `{ "user": ... }` or `{ "users": [...] }`.

## Health

| Method and path | Access | Result |
|---|---|---|
| `GET /health` | Public | `200 { "status": "ok", "database": "connected" }`; database failures are returned as server errors. |

## Authentication

| Method and path | Access | Result |
|---|---|---|
| `POST /auth/login` | Public; rate-limited | Body: `{ "identifier": "username or email", "password": "..." }`. `200 { "user": ... }` and sets HTTP-only session cookies; `200 { "requires2fa": true, "challengeToken": "..." }` when an administrator must complete TOTP; `400`, `401`, or `423` for invalid input, credentials, or lockout. |
| `POST /auth/2fa/verify` | Public; rate-limited | Body: `{ "challengeToken": "...", "code": "123456" }`. Sets session cookies after a valid second factor. |
| `GET /auth/me` | Authenticated | Current server-validated user. |
| `POST /auth/refresh` | Refresh cookie | Rotates the stored refresh token and issues a new 15-minute access cookie. |
| `POST /auth/logout` | Public; revokes supplied session | Revokes the refresh-token session and clears both cookies. |
| `POST /auth/change-password` | Authenticated | Body: `{ "currentPassword": "...", "newPassword": "..." }`. Revokes existing sessions after a successful change. |
| `POST /auth/forgot-password` | Public; rate-limited | Body: `{ "email": "..." }`. Returns HTTP 202 and the same message for existing and unknown accounts. |
| `POST /auth/reset-password` | Public; rate-limited | Body: `{ "token": "...", "newPassword": "..." }`. Consumes a valid one-time link, updates the password and revokes sessions. |

## Users (System Administrator)

Every `/users` endpoint requires a valid session and the `Admin` role.

| Method and path | Result |
|---|---|
| `GET /users?search=&roleId=&status=active` | Returns up to 200 users; `search` matches full name, username, and email. `status` may be `active` or `inactive`. Password hashes and TOTP secrets are never included. |
| `GET /users/:id` | Returns one public user record or 404. |
| `POST /users` | Body: `{ "fullName", "username", "email", "roleId", "provinceId?", "districtId?", "password" }`. Creates a bcrypt-hashed account and audit event; duplicate username/email returns 409. |
| `PUT /users/:id` | Updates `fullName`, `username`, `email`, `roleId`, `provinceId`, or `districtId`. Password fields are rejected; use the secure reset workflow. |
| `PATCH /users/:id/status` | Body: `{ "isActive": true }` or `{ "isActive": false }`. Deactivation revokes sessions. |
| `POST /users/:id/reset-password` | Sends that active account a one-time reset link; returns 202 or a delivery error. |

The server validates fields, role and province/district relationships. The last active administrator cannot be removed, and an administrator cannot deactivate or reassign their own active administrative account.

## Scheme Register

All scheme endpoints require authentication. Read endpoints require `scheme:view`; create, update and delete require `scheme:edit`. The predefined `Admin`, `Manager`, and `Officer` roles may edit; `FieldOfficer` and `Technician` are read-only.

| Method and path | Result |
|---|---|
| `GET /schemes?q=&provinceId=&districtId=&status=&page=1&pageSize=25` | Returns `{ "schemes": [...], "pagination": { "page", "pageSize", "totalItems", "totalPages" } }`. Search is by name; filters can be combined. Page size is capped at 100. |
| `GET /schemes/:id` | Returns `{ "scheme": ... , "relatedRecords": { "equipmentCount", "inspectionCount", "faultCount" } }`. |
| `POST /schemes` | Creates and audits a scheme. Body fields: `name`, `districtId`, optional `ward`, `gpsLat`, `gpsLng`, `hectares`, `farmerCount`, `plotCount`, `waterSource`, `yearEstablished`, `status`. |
| `PUT /schemes/:id` | Updates the same allowed fields and records before/after values in the audit log. |
| `DELETE /schemes/:id` | Deletes only schemes with no equipment, inspections, or faults; otherwise returns 409. |

Valid statuses are `Functional`, `Partially functional`, and `Non-functional`. Coordinates must be supplied as a latitude/longitude pair. Numeric fields, district references, status, and text lengths are validated on the server.

## Inspections

All inspection endpoints require authentication. Viewing requires `inspection:view`; creating inspections and uploading site photos require `inspection:create`. `Admin`, `Manager`, `Officer`, and `FieldOfficer` can create inspections. `Technician` has no inspection permission.

| Method and path | Result |
|---|---|
| `GET /inspections?schemeId=&overallCondition=&fromDate=&toDate=&page=1&pageSize=25` | Returns `{ "inspections": [...], "pagination": ... }`. Filters can be combined; dates use `YYYY-MM-DD`; page size is capped at 100. |
| `GET /inspections/:id` | Returns `{ "inspection": ... }` with scheme location, officer, checklist items, and photo metadata. |
| `POST /inspections` | Creates and audits an inspection. Body: `{ "schemeId": 1, "inspectionDate": "YYYY-MM-DD", "notes": "...", "items": [{ "itemName": "Main canal", "condition": "Good", "notes": "..." }] }`. One to 50 checklist items are required; overall condition is derived from the worst item. |
| `POST /inspections/:id/photos` | Multipart form field `photos`, up to 10 JPEG, PNG, or WebP images per request. Images are signature-checked, re-encoded, and audited. Upload size is limited by `UPLOAD_MAX_MB` (5 MB by default). |

Inspection dates cannot be in the future. Checklist conditions must be `Good`, `Fair`, or `Poor`. The inspection officer and photo uploader are derived from the authenticated account.

## Equipment Register

All equipment endpoints require authentication. Read endpoints require `equipment:view`; creating equipment, updating equipment, and recording service activity require `equipment:edit`. `Admin`, `Manager`, and `Officer` may edit; `FieldOfficer` and `Technician` are read-only.

| Method and path | Result |
|---|---|
| `GET /equipment?q=&schemeId=&type=&condition=&page=1&pageSize=25` | Returns `{ "equipment": [...], "pagination": { "page", "pageSize", "totalItems", "totalPages" } }`. Search matches equipment name or power source. Filters can be combined; page size is capped at 100. |
| `GET /equipment/:id` | Returns `{ "equipment": ..., "services": [...] }`, including the scheme location and newest service activity first. |
| `POST /equipment` | Creates and audits an equipment record. Required: `schemeId`, `type`, `name`. Optional: `powerSource`, `condition` (defaults to `Good`), `installationDate`, and `notes`. |
| `PUT /equipment/:id` | Updates the same allowed fields and records before/after values in the audit log. |
| `GET /equipment/:id/services` | Returns `{ "services": [...] }` for the equipment, newest first. |
| `POST /equipment/:id/services` | Records and audits service activity. Body: `{ "serviceDate": "YYYY-MM-DD", "description": "..." }`. `performedBy` is taken from the authenticated account, not the request. |

Equipment types are `Pump`, `Motor`, `Canal`, `Pipe`, `Gate`, and `Other`; conditions are `Good`, `Fair`, and `Poor`. Service dates must be valid and cannot be future dates. Service descriptions are required.

## Reference data

| Method and path | Access | Result |
|---|---|---|
| `GET /roles` | Administrator | Standard roles with stable internal keys and display names. |
| `GET /locations/provinces` | Authenticated `scheme:view` | Province IDs and names for scheme and user assignment. |
| `GET /locations/provinces/:provinceId/districts` | Authenticated `scheme:view` | Districts associated with the selected province. |

## Other existing routes

`/faults`, `/maintenance`, `/dashboard`, `/reports`, `/audit`, `/notifications`, `/photos`, and `/technicians` remain available for existing project work. Their related operational frontend modules are future work; use their existing route-level authorization.
