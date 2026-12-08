# DRIP User Acceptance Checklist

## Status

The login page was opened on the running frontend. Complete role-based UAT is blocked by unavailable isolated fixtures and disposable credentials.

| Area | PASS | FAIL | BLOCKED | Evidence |
|---|---|---|---|---|
| Government login page renders | X | | | Browser snapshot/screenshot |
| Login using username/email | | | X | Requires valid isolated credentials |
| Logout/session/refresh/lockout | | | X | Requires isolated auth fixtures |
| Role and jurisdiction restrictions | | | X | Unit policy coverage exists; live UAT blocked |
| Dashboard statistics | | | X | Metric unit tests exist; live DB comparison blocked |
| Scheme register CRUD/search | | | X | Isolated integration blocked |
| Equipment register/service history | | | X | Isolated integration blocked |
| Inspection lifecycle | | | X | Isolated integration blocked |
| Fault/repair lifecycle | | | X | Isolated integration blocked |
| Maintenance lifecycle | | | X | Unit coverage exists; live UAT blocked |
| Notifications | | | X | Isolated integration blocked |
| Reports/PDF/Excel | | | X | Live browser and export testing blocked |
| Audit history | | | X | Isolated integration blocked |
| Responsive 1366/1920/2560/mobile | | | X | Full browser matrix not completed |
| Keyboard/accessibility | | | X | Not verified beyond browser rendering |
