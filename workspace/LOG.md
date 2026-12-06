# OLB workspace log

Newest first. This file records workspace-level events; repository history
lives in each repository's git log.

## 2026-12-05

- Released `v0.1.0-rc.4` with owner approval: release branches fast-forwarded
  to `main` in `olb-contract`, `olb-api`, `olb-web` and `olb-whitepaper`;
  annotated tags on API (`d8a5ae7`), web (`4f3f8e0`) and whitepaper
  (`2186d74`). Final verification before tagging: contract 96+41, API 530, web
  613 + 24 E2E, acceptance 12/12. Tag CI green; the API `main` run failed in
  "Initialize containers" (runner flake, same commit green on the tag run).
- Prepared Phase 9 release `v0.1.0-rc.4` on `release/v0.1.0-rc.4` branches in
  `olb-api`, `olb-web`, `olb-contract` and `olb-whitepaper`. API and web gained
  Keep a Changelog entries; the coordinated release note covers phase
  highlights, operator breaking changes, the rc.3 upgrade path, verification
  evidence, known limits and manual steps. The main CI workflows now run on
  `v*` tags; DCO remains branch/PR-only. `AUD-OPS-10` is Done (Phase 9). No tag
  was created; tags and GitHub releases await owner approval.

- Phase 8 follow-up corrections: README pilot and acceptance wording, the
  shared pitch-viewer capability, the unimplemented 2D fallback, the acceptance
  CI section, ADR 0014's vision anchor, contract `v0.3.0` and `v0.4.0` release
  notes, workspace tag status, the SSE `state` frame and the AGENTS profile
  list. In `olb-scorer`, `hardening/fase-8` replaces the stale plans with an
  archived notice.
- Completed Phase 8 documentation truth on `hardening/fase-8` in
  `olb-whitepaper`: README status, profiles, contract distribution,
  privacy and contributing; vision status, privacy gaps and backlog statuses;
  the rc.4 release procedure and release-notes location; `src/games` paths in
  the scaled plan; dated pilot and case-study errata; the design brief header
  and archives README (both outside git); and 20 Phase 8 audit rows. The ADR
  cleanup runs on the parallel worktree. Remote acceptance CI was not run in
  this phase.
- Verified Phase 7 deploy and operations on `hardening/fase-7` in `olb-api`,
  `olb-web` and `olb-whitepaper`. API: canonical deploy packages with owner and
  runtime Postgres roles, TLS gateway, generated secrets, backup encryption and
  validated restore, Node 24, one-shot migrations, port 3001, 24 h sliding
  sessions and idempotent append before validation; 68 files / 530 tests with
  Postgres and Redis, lint 0, build clean. Proofs: HTTPS 200 with HSTS and
  HTTP-to-HTTPS 301, runtime role denied mutation of `events` and `audit_log`,
  Redis `NOAUTH` without password, corrupt dump rejected before target
  creation, valid restore of 208 events.
- Web (`hardening/fase-7`): environment contract, no mixed-content fallback,
  Node 24 image, session-expiry UX and acceptance bug fixes; 58 files / 613
  unit tests, lint 0, Playwright 24/24 with a mocked API.
- Whitepaper (`hardening/fase-7`): acceptance suite 12/12 twice by the agent
  and once by the orchestrator (39.9 s Playwright, about 57 s end to end);
  demo-only compose proven end to end; `workspace.dockerignore` keeps the
  contract build in the Docker context; acceptance CI added, not yet run
  remotely. Register: Phase 7 rows closed, AUD-SEC-09 remains partial,
  AUD-API-25 accepted as a limitation, three rows moved to Phase 8, seven
  acceptance regressions added; 181 rows.
- Workspace cleanup with owner approval: stale remote branches deleted, the
  pre-purge tag archived as
  `archives/olb-web-backup-pre-purge-465a810.bundle` and deleted locally, 15
  stale OLB images and the root `node_modules` cache removed.
- Verified Phase 6 code quality. Web (`hardening/fase-6`; admin, scorer/portal
  and e2e branches built in parallel, plus integration commits): admin and
  scoring monoliths split (`catalog-lists` 2,014 lines into section modules,
  `admin-console` 1,878 → 315, `users-console` 1,382 → 140, scoring page
  1,078 → 301); lint 0 and blocking; 58 files / 604 unit tests; coverage about
  30% with thresholds; Playwright 19/19 with a mocked API; enforced nonce-based
  CSP with zero violations; self-hosted OFL fonts; PWA PNG icons; Next 16.5.0
  and Tailwind 4.3.5; screenshots reviewed at 1280/390; audit 0.
- API (`hardening/fase-6`, 10 commits): lint 0 and blocking; stable error
  codes; `Retry-After` and `X-Request-Id` exposed; dev watch script; viewer
  read-only role; SQL-paged seasons; slug validation; production memory-store
  guard; CI with SHA-pinned actions, coverage thresholds and a Docker build
  job; 68 files / 516 tests with Postgres and Redis; build clean; audit 0.
  Contract CI actions pinned by SHA; 96 tests.
- Register: 27 Phase 6 rows closed; AUD-SEC-09 partial (`unsafe-eval`,
  `unsafe-inline` styles, bearer token in `localStorage`); AUD-DOM-14 accepted
  limitation; AUD-OPS-09 remains open; three follow-ups added; 174 rows.
- Verified Phase 5 offline scorer and web client robustness on `olb-web`
  `hardening/fase-5` (six scorer commits, three viewer commits and one merge):
  53 files / 552 tests, typecheck clean, lint 40 (below the 44 baseline),
  build clean, audit 0. Added Web Locks with a BroadcastChannel fallback,
  IndexedDB v2 migrations and storage persistence, terminal outbox failures
  with 2 s→60 s backoff and local-only discard, service-worker precache and
  update prompt, explicit offline-data clearing on logout, paged live catch-up
  with SSE retry, and finer API failure mapping. `fake-indexeddb` added as a
  devDependency.
- API (`hardening/fase-5`, 1 commit): `/auth/me` returns
  `scoringOrganizations`; 67 files / 476 tests with Postgres and Redis.
- Browser QA of the offline flow was not possible because the browser
  extension was offline; a Playwright scorer flow is planned for Phase 6.
- Verified Phase 4 API integrity on `olb-api` `hardening/fase-4` (50 commits).
  Data integrity, service concurrency and operability were built in parallel,
  integrated, then reviewed twice: the first review found 7 P1 and about 20 P2;
  the second found 5 P1, of which one was not applicable (unreleased
  migrations), one moved to the web phase and one was documented as a Phase 7
  limitation; the rest were fixed. 66 files / 470 tests with Postgres and
  Redis, typecheck and build clean, lint 10 baseline, audit 0.
- All ten API migrations, including 005, 005b–e and 006, applied to a copy of
  the scaled-pilot dump with checksums: 132 events intact, final away 1 – home
  0, `games.seq` 131; a direct `UPDATE` on `events` was rejected and deleting a
  user with audit rows succeeded. The API on the migrated pilot database
  answered `/health/ready`, `/standings`, state and box score with 200 and
  wrote JSON logs without PII.
- Web unaffected by Phase 4: typecheck green, response shapes unchanged
  (additive headers and query parameters only). Phase 5 (offline scorer and web
  follow-ups) is next.
- Verified Phase 3 shared domain against contract 0.4.0. Contract
  (`hardening/fase-3`, 3 commits): 0.4.0 with `@olb/contract/domain`, 96/96
  tests including 28 golden games (two real synthetic logs plus edge cases),
  Python 41 passed, generated and `dist/` output fresh.
- API (`hardening/fase-3`, 4 commits): local fold, finish and standings
  deleted; box score and season stats from the domain with adapters; append
  validation via `validateEvent`; real-log regression against pre-adoption
  projections: state differs only in the corrected `batter` and additive
  fields, box-score values identical, standings identical, stats +1 run for
  eight batters with home runs (AUD-DOM-05); 43 files / 337 tests with Postgres
  and Redis, build clean, lint 10 baseline, audit 0, CI pinned to `v0.4.0`.
- Web (`hardening/fase-3`, 8 commits): scorer fold, rules, finish, lineup,
  viewer linescore, demo fold and projection types from the domain; lineups
  9–12; seven-inning games close as completed; local validation before
  persisting; 28/28 golden fixtures through scorer and viewer paths; 44 files /
  462 tests, build clean (15 routes), lint 44 baseline, audit 0, CI pinned to
  `v0.4.0`.
- Browser QA on an ephemeral stack: scorer setup renders the rules card
  (innings editable) and adds a 10th batter; public game page and portal render
  without console errors; header shows contract 0.4.0.
- Not verified: a full nine-inning game scored through the UI after adoption
  (covered by golden fixtures and unit tests).
- Verified Phase 2 consumers against contract 0.3.0. Contract
  (`hardening/fase-2`, 15 commits): TypeScript 46/46, Python 41 passed,
  generated output clean; open event types, SSE realtime schema,
  `amendment.targetId` with `targetSeq` normalisation, normative semantics,
  `x-olb-private` and `PRIVATE_FIELDS`, CHANGELOG and stricter CI; tag
  `v0.3.0` to be created on merge.
- API (`hardening/fase-2`, 5 commits): unknown types accepted, stored and
  ignored by the fold; amendment/revision cross-event validation with
  `targetSeq` normalisation; SSE frames validated against the contract; private
  fields from `PRIVATE_FIELDS`, including `actor.id`; CI pinned to `v0.3.0`;
  42 files / 328 tests with Postgres and Redis, typecheck and build clean,
  lint 10 baseline, audit 0.
- Web (`hardening/fase-2`, 4 commits): undo by `targetId`; contract-validated
  SSE frames; `parseAnyEvent` on reads; `game.start` sends home/away/rules; the
  contract version label comes from the package; CI pinned to `v0.3.0`; 43
  files / 468 tests, typecheck and build clean, lint 44 baseline, audit 0.
- End-to-end multi-device check against a real API on an ephemeral database:
  device A's ball (seq 1) and device B's strike (seq 2); A's undo sent a stale
  `targetSeq` 2 with the `targetId` of its ball, returned 201, stored
  `targetSeq` 1 and left the count 0-1 (A's ball voided, B's strike kept); the
  retry was idempotent; an unknown `targetId` returned 400.
- Phase 0 `hardening/fase-0` branches merged and CI green.
- Implemented Phase 1 (security and privacy) on `hardening/fase-1` branches in
  `olb-api`, `olb-web` and `olb-whitepaper`, pending owner approval to merge
  and push. API: 42 files / 319 tests with Postgres and Redis, 0 skipped,
  typecheck and build clean, lint 10 baseline errors, audit 0; migration 004
  applied to a copy of the scaled-pilot dump. Web: 43 files / 461 tests,
  typecheck and build clean, lint 44, audit 0, security headers verified with
  `curl`, CSP Report-Only produced no console violations.
- Integrated smoke: anonymous events masked free text, an unknown field and
  `actor.id` with `X-OLB-Projection: redacted`; org admin saw full text with
  `no-store`; invalid token 401; the public viewer showed "Texto privado"; the
  admin search found note text and tags; a permanent redaction returned 201 and
  the admin view showed "[redacted]"; the verifier got masked roster entries
  (`#2`) and 403 on identified export.
- Amended ADR 0013 with the schema-derived public projection, redaction
  limits, legacy-game claim, and export status; updated the findings register
  with Phase 0/1 statuses and eight follow-up rows across SEC, PRIV, WEB and
  OPS.
- Not verified: real `age` encryption (age not installed; flow tested with a
  stub); 390 px screenshots of the new admin panels.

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
