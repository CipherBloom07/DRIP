# DRIP Bug Register

## Summary

No application defect was reproduced during the verified baseline checks. The server dependency audit found security advisories requiring review; no breaking forced upgrade was applied.

| Bug ID | Severity | Module | Reproduction | Root cause | Status | Correction |
|---|---|---|---|---|---|---|
| BUG-001 | High | PDF/report dependencies | Server dependency audit reports jsPDF 4.2.0 or older depending on vulnerable DOMPurify versions | Vulnerable transitive DOMPurify | OPEN | Evaluate compatible jsPDF/autotable upgrade with PDF regression tests |
| BUG-002 | High | Notification/email | Server audit reports multiple Nodemailer vulnerabilities | Installed Nodemailer range contains vulnerable versions | OPEN | Upgrade to compatible patched major in a controlled change; add email injection tests |
| BUG-003 | High | Image uploads | Server audit reports vulnerable Sharp/libvips dependencies | Sharp pinned to vulnerable range | OPEN | Evaluate patched Sharp/API compatibility and test image processing |
| BUG-004 | Moderate | IDs/Sequelize | Server audit reports UUID versions below 11.1.1 | Sequelize transitive UUID dependency | OPEN | Review Sequelize/UUID dependency resolution and upgrade compatibility |
| BUG-005 | High | Excel exports | Server audit reports SheetJS/xlsx vulnerabilities with no npm fix | Unsupported or vulnerable xlsx package in dependency graph | OPEN | Replace or evaluate a maintained Excel library; never use audit force blindly |
| BUG-006 | Blocker | Integration testing | `test:isolated` exits before testing | Disposable database variables and dedicated credentials unavailable | OPEN | Provision dedicated disposable DB and credentials |
| BUG-007 | Blocker | Performance testing | Load tests cannot be run safely | No isolated DB and no dedicated load environment | OPEN | Provision isolated fixtures and authorized load tooling |
| BUG-008 | Medium | Build | Vite emits a bundle-size warning for a 592.69 kB JavaScript chunk | Large client bundle | OPEN/ENHANCEMENT | Consider route-level code splitting; preserve behavior and retest |

## Applied corrections

None. The baseline build, unit suite and database integrity suite already pass. No unrelated dependency or database changes were made.
