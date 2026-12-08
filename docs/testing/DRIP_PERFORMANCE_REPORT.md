# DRIP Performance Report

## Available measurements

| Item | Result |
|---|---|
| Frontend build | 1717 modules; build completed in 7.38 seconds |
| API health | HTTP 200; database connected |
| Unit suite | 44 tests; 1083 ms total |
| Build bundle size | 592.69 kB JavaScript chunk; Vite warning exceeds 500 kB |

## Controlled load testing

No load testing was executed.

| Level | Average | Median | P95 | Maximum | Success | Errors | Status |
|---|---:|---:|---:|---:|---:|---:|---|
| 5 users | — | — | — | — | — | — | BLOCKED |
| 10 users | — | — | — | — | — | — | BLOCKED |
| 25 users | — | — | — | — | — | — | BLOCKED |
| 50 users | — | — | — | — | — | — | BLOCKED |

## Blocker

Load testing was not run against the operational database or live user environment. A dedicated `drip_test_*` database and restricted disposable credentials are required.
