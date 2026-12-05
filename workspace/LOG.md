# OLB workspace log

Newest first. This file records workspace-level events; repository history
lives in each repository's git log.

## 2026-12-04

- Completed the read-only audit of the whitepaper, contract, API, web and
  operations. Reports archived outside git at
  `archives/audit-2026-12-04/`; the register and plan are in
  [`../docs/audit-2026-12-04.md`](../docs/audit-2026-12-04.md).
- Approved decisions D1–D9, including keeping the `file:` contract dependency
  pin in CI, a shared domain subpath, an SSE-aligned realtime schema, additive
  `amendment.targetId`, canonical deploy at `olb-api/deploy`, ephemeral test
  databases and versioned workspace files.
- Pushed the three local baseline commits: `olb-api` `a9bdd4d`, `olb-web`
  `cc3ed39`, `olb-whitepaper` `2439b4e`.
- Protected the five pilot dumps: copied to `archives/pilot-dumps-2026-11/`
  with mode 600, `SHA256SUMS` verified, and the originals set to 600. The
  default seven-day retention in `backup.sh` would have deleted them.
- Started Phase 0 of the remediation plan: baseline protection, reproducible
  verification and this register.

## 2026-11-23

Recorded the Phase 1 release evidence for synthetic pilots: Spanish/English
i18n across portal, scorer, setup and admin; SSE budget and load results (500
streams per replica, p95 27.25 ms, 20-second soak); the rc.3 rollback drill
against the migrated database; the two-replica scaled pilot with 132 events and
a 1–0 final; privacy checks for masked names, guardian consent and revocation;
and backup/restore of the 43,882-byte dump into a clean database. The full
detail remains in `STATUS.md` and the reports under `olb-whitepaper/docs/`.
