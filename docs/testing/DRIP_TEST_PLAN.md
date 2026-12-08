# DRIP Test Plan

## Scope

The audit covers build, unit tests, database integrity, authentication and authorization, operational workflows, reporting, security, frontend usability, isolated integration testing, performance and production readiness.

## Safety constraints

- Operational database `drip_db` is read-only for integrity checking and must not receive integration-test writes.
- Integration and destructive testing require `DRIP_TEST_DATABASE_CONFIRM=DISPOSABLE` and a database matching `drip_test_*`.
- No database reset, truncate, drop, reseed or deployment was authorized.
- Existing records and uncommitted changes were preserved.

## Test cases

| Test ID | Module | Objective | Preconditions | Procedure | Expected result | Status |
|---|---|---|---|---|---|---|
| T-GIT-001 | Repository | Verify branch and worktree state | Repository available | Check branch, status and recent commits | Development branch aligned; no unexpected changes | PASS |
| T-GIT-002 | Repository | Synchronize development branch | GitHub DNS/repository connectivity | Fetch and fast-forward | Branch remains aligned or reports blocker | PASS |
| T-BLD-001 | Frontend | Produce production build | Dependencies installed | Run `npm run build` | Build succeeds | PASS |
| T-UNIT-001 | Server | Run unit suite | Server dependencies installed | Run `npm --prefix server run test:unit` | 44 tests pass | PASS |
| T-DBI-001 | Database | Verify database integrity | Operational DB accessible | Run `npm --prefix server run check:integrity` | No integrity violations | PASS |
| T-ISO-001 | Isolated integration | Run workflow fixtures | Dedicated disposable database and credentials | Run `npm --prefix server run test:isolated` | Integration fixtures pass only in isolated DB | BLOCKED |
| T-AUD-001 | Dependencies | Audit dependency vulnerabilities | npm available | Run root and server audits | Findings are recorded; upgrades are not blindly forced | PASS |
| T-UI-001 | Frontend | Inspect login and navigation | App running on port 5190 | Open in browser and inspect pages | No blank pages or visible layout defects | PARTIAL |
| T-PERF-001 | Performance | Measure concurrent load | Isolated fixtures and load tooling | Run 5/10/25/50 concurrent users | Metrics recorded without operational load | BLOCKED |
| T-SEC-001 | Security | Review security controls and advisories | Local app accessible | Inspect headers, access controls and audits | Findings documented with corrections | PARTIAL |
| T-PRD-001 | Production readiness | Validate build and deployment controls | Existing build and configuration | Inspect startup and deployment gates | Deployment blockers identified | PARTIAL |
