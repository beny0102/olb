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
- Completed Phase 0 on `hardening/fase-0` branches, pending owner approval to
  merge and push. API: ephemeral test stack (`olb-test`, Postgres 55432, Redis
  56379, tmpfs), 32 files / 264 tests passed with 0 skipped, typecheck and
  build clean, lint 10 errors in warn mode, audit 0; CI adds Postgres/Redis,
  pins contract `v0.2.0`, lint and audit. Web: typecheck clean, 40 files / 441
  tests passed, production build clean (15 routes), lint 44 findings in warn
  mode (ESLint 10 peer warnings from `eslint-config-next` are non-blocking),
  audit 0; CI pins contract `v0.2.0`, lint and audit.
- Landed the 146-item register (1 P0, 44 P1, 75 P2, 26 P3) and the versioned
  workspace files. GitHub Actions was not run locally; the first real CI run
  happens after merge and push. Phase 1 (security and privacy) is next.

## 2026-11-23

Recorded the Phase 1 release evidence for synthetic pilots: Spanish/English
i18n across portal, scorer, setup and admin; SSE budget and load results (500
streams per replica, p95 27.25 ms, 20-second soak); the rc.3 rollback drill
against the migrated database; the two-replica scaled pilot with 132 events and
a 1–0 final; privacy checks for masked names, guardian consent and revocation;
and backup/restore of the 43,882-byte dump into a clean database. The full
detail remains in `STATUS.md` and the reports under `olb-whitepaper/docs/`.
