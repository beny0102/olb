# OLB workspace status

**Updated:** 2026-12-05
**Phase:** 1 (scorekeeping) complete for synthetic pilots, including i18n, SSE
load coverage and the two-replica run. No real league and no production deploy.
Hardening phases 0–7 are implemented on `hardening/fase-*` branches; Phase 8
documentation is on `hardening/fase-8`. Phase 9 release preparation is on
`release/v0.1.0-rc.4` branches; no rc.4 tag has been created.

## Repositories

| Repository | Branch | State |
| --- | --- | --- |
| `olb-contract` | `main` | pushed; tag `v0.4.0` |
| `olb-api` | `main` | pushed; `a9bdd4d` (SSE budget) |
| `olb-web` | `main` | pushed; `cc3ed39` (i18n) |
| `olb-whitepaper` | `main` | pushed; `2439b4e` (release evidence) |
| `olb-scorer` | `main` | retired, local only; archive at `archives/olb-scorer-v0.1.0-legacy.tar.gz` |
| `olb-sim`, `olb-vision` | `main` | Phase 0 scaffolds, unchanged |

The Phase 1 release keeps the scorer in `olb-web` at `/score`. The standalone
`olb-scorer` is not published or deployed. Its tag `v0.1.0-legacy` remains the
legacy draft exporter; the local archive SHA-256 is
`e8a12f4152af25192ced3c1ccafd75a109169227222a4d786d6953792216e5a1`.
`v0.1.0-rc.3` is the latest pushed tag; `rc.4` is not tagged yet.

## Hardening

Phase 0 of the 2026-12-04 remediation plan is merged and CI is green. Phase 1
(security and privacy) is implemented on `hardening/fase-1` branches in
`olb-api`, `olb-web` and this repository, pending owner approval to merge and
push. Phase 2 (contract v0.3) is implemented and consumer-verified on
`hardening/fase-2` branches in `olb-contract`, `olb-api`, `olb-web` and this
repository, also pending approval. Phase 3 (shared domain) is implemented and
verified on `hardening/fase-3` branches in `olb-contract`, `olb-api`, `olb-web`
and this repository, pending approval. Phase 4 (API integrity) is implemented
and verified on `hardening/fase-4` in `olb-api` and this repository, pending
approval. Phase 5 (offline scorer and web client robustness) is implemented and
verified on `hardening/fase-5` in `olb-web`, `olb-api` and this repository,
pending approval. Phase 6 (code quality) is implemented and verified on
`hardening/fase-6` in `olb-web`, `olb-api` and `olb-contract`, pending approval.
Phase 7 (deploy and ops) is implemented and verified on `hardening/fase-7` in
`olb-api`, `olb-web` and this repository, pending approval. Phase 8
(documentation) is implemented on `hardening/fase-8` in `olb-whitepaper`,
pending approval and parallel with the ADR cleanup; README, vision, the release
procedure, the scaled-plan paths, pilot errata, the design brief, the archives
README and the documentation rows were updated. Phase 9 (release preparation)
is implemented on `release/v0.1.0-rc.4` branches in `olb-api`, `olb-web`,
`olb-contract` and this repository: API/web changelogs, the coordinated rc.4
release note and `v*` tag triggers on the main CI workflows. No rc.4 tag has
been created; the release awaits owner approval. The audit verdict, findings
register and phase plan are in
[`../docs/audit-2026-12-04.md`](../docs/audit-2026-12-04.md). Phase 0 covered
pilot dump protection, an ephemeral test stack, the full API and web suites and
builds, CI Postgres/Redis and a contract pin, non-blocking lint, the 181-item
register and the versioned workspace files.

## Release preparation (2026-12-05, Phase 9)

- `release/v0.1.0-rc.4` exists in `olb-api`, `olb-web`, `olb-contract` and
  `olb-whitepaper`. The coordinated release targets API, web and whitepaper at
  `v0.1.0-rc.4`; contract stays at `v0.4.0`.
- API and web have a Keep a Changelog `CHANGELOG.md`: one rc.4 entry grouped by
  change type with operator-visible breaks called out, plus reconstructed
  rc.3/rc.2/rc.1 one-liners.
- The coordinated release note is
  [`../docs/release-notes/v0.1.0-rc.4.md`](../docs/release-notes/v0.1.0-rc.4.md),
  linked from the release-notes index. It records the phase highlights, exact
  operator actions, the rc.3 upgrade path, verification evidence, known limits
  and manual steps.
- The main CI workflows in `olb-api`, `olb-web` and `olb-contract` now include
  `tags: ['v*']`; the DCO workflow still runs only on `main` and pull requests.
  The YAML files were parsed and the triggers inspected. No product code changed,
  so the test suites were not rerun for Phase 9.
- `AUD-OPS-10` is Done (Phase 9). The tags and GitHub releases remain pending
  owner approval and must be created only after CI is green on the tagged
  commits.

## Verification (2026-12-05, Phase 7)

- API (`hardening/fase-7`; canonical deploy packages, Postgres roles, TLS,
  generated secrets, backups and restore, Node 24, `MIGRATE_ON_START`, port
  3001, 24 h sliding sessions, idempotent append before validation and
  `seed-demo` removed): 68 files / 530 tests with Postgres and Redis; lint 0;
  build clean. Deploy proofs: HTTPS 200 with HSTS through the gateway and an
  HTTP-to-HTTPS 301; the runtime role was denied `UPDATE`, `DELETE` (even with
  the purge setting) and `TRUNCATE` on `events` and `audit_log`; Redis returned
  `NOAUTH` without its password; a corrupt dump was rejected before the target
  was created; a valid restore produced 208 events.
- Web (`hardening/fase-7`; environment contract, no mixed-content fallback,
  Node 24 image, session-expiry UX and the acceptance bug fixes): 58 files /
  613 unit tests; lint 0; Playwright 24/24 with a mocked API.
- Whitepaper (`hardening/fase-7`): the acceptance suite passed 12/12 in two
  runs by the agent and once more by the orchestrator (39.9 s Playwright, about
  57 s end to end); the demo-only compose was proven end to end;
  `workspace.dockerignore` keeps the contract build in the image context; the
  acceptance CI workflow exists but has not run remotely. Workspace cleanup was
  done with owner approval.
- Not verified: ACME with a real public domain, real age encryption, `up.sh`
  end to end and the new remote CI workflows.

## Verification (2026-12-05, Phase 6)

- Web (`hardening/fase-6`; admin, scorer/portal and e2e branches built in
  parallel, merged without conflicts, plus integration commits): admin
  monoliths split (`catalog-lists` 2,014 lines into section modules,
  `admin-console` 1,878 → 315, `users-console` 1,382 → 140) and the scoring
  page 1,078 → 301; lint 0 problems and blocking; `noUnusedLocals` and
  `noUnusedParameters` on; 58 files / 604 unit tests; coverage about 30% with
  thresholds; Playwright 19/19 (Chromium) with the API mocked; enforced
  nonce-based CSP with zero violations; self-hosted OFL fonts (build needs no
  network); PWA PNG icons; Next 16.5.0 and Tailwind 4.3.5; the portal header
  keeps the league name visible at 1280 (screenshots reviewed at 1280/390);
  audit 0.
- API (`hardening/fase-6`; 10 commits): lint 0 and blocking; stable error
  `code` field; `Retry-After` and `X-Request-Id` exposed; dev watch script;
  viewer role defined; patch updates (Nest 11.2.12, Vitest 5.1.2);
  `listSeasons` paged in SQL; slug validation; memory store refused in
  production; CI with SHA-pinned actions, coverage thresholds (82/73/89/84) and
  a Docker build job; 68 files / 516 tests with Postgres and Redis; build
  clean; audit 0.
- Contract (`hardening/fase-6`): CI actions pinned by SHA; 96 tests.

## Verification (2026-12-05, Phase 5)

- Web (`hardening/fase-5`; six scorer commits, three viewer commits and one
  merge, built in parallel): 53 files / 552 tests; typecheck clean; lint 40
  (below the 44 baseline); build clean; audit 0. `fake-indexeddb` was added as
  a devDependency for IndexedDB tests.
- API (`hardening/fase-5`; 1 commit): `/auth/me` adds
  `scoringOrganizations`; 67 files / 476 tests with Postgres and Redis.
- Not verified: browser QA of the offline flow because the browser extension
  was offline; a Playwright scorer flow is planned for Phase 6.

## Verification (2026-12-05, Phase 4)

- API (`hardening/fase-4`; 50 commits): data integrity, service concurrency
  and operability were built in parallel, integrated, then reviewed twice. The
  first review found 7 P1 and about 20 P2; the second found 5 P1, of which one
  was not applicable (unreleased migrations), one moved to the web phase and
  one was documented as a Phase 7 limitation; the rest were fixed. 66 files /
  470 tests with Postgres and Redis; typecheck and build clean; lint 10
  baseline; audit 0. All ten migrations, including 005, 005b–e and 006,
  applied to a copy of the scaled-pilot dump with checksums: 132 events
  intact, final away 1 – home 0, `games.seq` 131; a direct `UPDATE` on
  `events` was rejected and deleting a user with audit rows succeeded. The API
  on the migrated pilot database answered `/health/ready`, `/standings`, state
  and box score with 200 and wrote JSON logs without PII.
- Web: unaffected; typecheck green, API response shapes unchanged (additive
  headers and query parameters only).

## Verification (2026-12-05, Phase 3)

- Contract (`hardening/fase-3`; 3 commits): 0.4.0 with
  `@olb/contract/domain`; 96/96 tests including 28 golden games (two real
  synthetic logs plus edge cases); Python 41 passed; generated and `dist/`
  output fresh.
- API (`hardening/fase-3`; 4 commits): the local fold, finish and standings
  were deleted; box score and season stats come from the domain with adapters;
  append validation uses `validateEvent`; a real-log regression against the
  pre-adoption projections shows state differing only in the corrected
  `batter` and additive fields, identical box-score values, identical
  standings, and stats differing by +1 run for eight batters with home runs
  (AUD-DOM-05); 43 files / 337 tests with Postgres and Redis; build clean;
  lint 10 baseline; audit 0; CI pinned to `v0.4.0`.
- Web (`hardening/fase-3`; 8 commits): scorer fold, rules, finish, lineup,
  viewer linescore, demo fold and projection types come from the domain;
  lineups 9–12; seven-inning games close as completed; local validation before
  persisting; 28/28 golden fixtures pass through the scorer and viewer paths;
  44 files / 462 tests; build clean (15 routes); lint 44 baseline; audit 0; CI
  pinned to `v0.4.0`.
- Browser QA on an ephemeral stack: the scorer setup renders the rules card
  (innings editable) and adds a 10th batter; the public game page and portal
  render without console errors; the header shows contract 0.4.0.
- Not verified: a full nine-inning game scored through the UI after adoption
  (covered by the golden fixtures and unit tests).

## Verification (2026-12-05, Phase 2)

- Contract (`hardening/fase-2`; 15 commits): 0.3.0; TypeScript 46/46 tests,
  Python 41 passed, generated output clean. Open event types, SSE realtime
  schema, `amendment.targetId` with the `targetSeq` normalisation rule,
  normative batter/outs/count/lifecycle semantics, `x-olb-private` and
  `PRIVATE_FIELDS`, CHANGELOG and stricter CI. Tag `v0.3.0` was created and
  pushed on 2026-12-05.
- API (`hardening/fase-2`; 5 commits): unknown types accepted, stored and
  ignored by the fold; amendment/revision cross-event validation with
  `targetSeq` normalisation; SSE frames validated against the contract; private
  fields from `PRIVATE_FIELDS`, including `actor.id`; CI pinned to `v0.3.0`;
  42 files / 328 tests with Postgres and Redis; typecheck and build clean; lint
  10 baseline errors; audit 0.
- Web (`hardening/fase-2`; 4 commits): undo by `targetId`; contract-validated
  SSE frames; `parseAnyEvent` on reads; `game.start` sends home/away/rules; the
  contract version label comes from the package; CI pinned to `v0.3.0`; 43
  files / 468 tests; typecheck and build clean; lint 44 baseline; audit 0.
- End-to-end multi-device check against a real API on an ephemeral database:
  device A's ball (seq 1) and device B's strike (seq 2); A's undo sent a stale
  `targetSeq` 2 with the `targetId` of its ball, returned 201, stored
  `targetSeq` 1 and left the count 0-1 (A's ball voided, B's strike kept); the
  retry was idempotent; an unknown `targetId` returned 400.

## Verification (2026-12-05, Phase 1)

- API (`hardening/fase-1`; security branch and privacy branch merged, plus
  review fixes; 23 commits): 42 files / 319 tests passed with Postgres and
  Redis, 0 skipped; typecheck and build clean; lint unchanged at 10 baseline
  errors; `npm audit --omit=dev` 0. Migration 004 applied cleanly to a copy of
  the scaled-pilot dump (132 events readable; state and box score 200).
- Web (`hardening/fase-1`; 10 commits): 43 files / 461 tests; typecheck and
  build clean; lint unchanged at 44; audit 0; security headers verified with
  `curl`; CSP Report-Only produced no console violations.
- Integrated smoke (ephemeral Postgres, seeded league with random passwords):
  anonymous `GET /games/:id/events` masked note text, tags, an unknown field and
  `actor.id` with `X-OLB-Projection: redacted`; org admin saw full text with
  `no-store`; invalid token 401; public viewer showed "Texto privado"; admin
  free-text search found note text and tags; a permanent redaction returned 201
  and the admin view then showed "[redacted]"; verifier got masked roster
  entries (`#2`) and 403 on identified export.
- Not verified: real `age` encryption (age not installed; flow tested with a
  stub); 390 px screenshots of the new admin panels.

## Verification (2026-12-04, Phase 0)

- API (`hardening/fase-0`; `29fa4eb`, `9fdc2fd`, `d346a5f` plus a README fix):
  ephemeral `deploy/docker-compose.test.yml` (project `olb-test`, Postgres
  `127.0.0.1:55432`, Redis `127.0.0.1:56379`, tmpfs) with
  `npm run test:services:up|down`; 32 files / 264 tests passed, 0 skipped;
  typecheck and build clean; lint 10 errors in warn mode (9 `no-unused-vars`,
  1 `no-useless-assignment`); `npm audit --omit=dev` 0. CI runs Postgres/Redis,
  pins `olb-contract` `v0.2.0`, and adds non-blocking lint and a high-level
  audit.
- Web (`hardening/fase-0`; `1bcd7ef`, `b69c160`): typecheck clean; 40 files /
  441 tests passed; production build clean with Next 16.4.6 (15 routes: 1
  static, 14 dynamic); lint 44 findings in warn mode (21 errors, 23 warnings;
  21 `react-hooks/set-state-in-effect`, 12 `no-unused-vars`, 8
  `exhaustive-deps`); `npm audit --omit=dev` 0. CI pins `olb-contract`
  `v0.2.0` and adds non-blocking lint and audit.
- Web ESLint 10 makes plugins bundled by `eslint-config-next` emit peer
  warnings (they declare support through ESLint 9); `npm ci` and lint work.
- Whitepaper (`hardening/fase-0`): findings register with 146 items (1 P0,
  44 P1, 75 P2, 26 P3) and versioned workspace files.
- GitHub Actions was not executed locally; the first real CI run happens when
  the branches are merged and pushed.

## Verification (2026-11-23, local)

- Contract: 20 TypeScript tests, 21 Python tests, generated output clean.
- API: 32 files, 264 passed with Postgres and Redis; typecheck and build clean.
  Includes concurrent migrations, cross-replica SSE, shared login limits, SSE
  budget/heartbeat and per-player box score.
- Web: 40 files, 441 passed; typecheck and production build clean with Next
  16.4.6. Includes i18n parity, placeholder, usage and timezone tests.
- Scorer legacy: 19 files, 211 passed; typecheck and production build clean.
- Dependency audit: API, web and scorer report 0 vulnerabilities.
- i18n: cookie-selected Spanish/English catalogs across portal, scorer, setup and
  admin. `<html lang>` and copy switch without a URL change; all app routes are
  dynamic because the root layout reads the locale cookie.
- SSE budget: `SSE_MAX_CONNECTIONS` defaults to 500 per API process and
  `SSE_HEARTBEAT_MS` to 15000. Over-cap streams get 503 and the viewer falls back
  to polling; `/health` reports `realtime.sse.active/max`.
- SSE load: 500 streams × 10 events on one replica gave p95 27.25 ms; 500 streams
  split 250/250 across two replicas × 20 events gave p95 44.6 ms across 10,500
  frames; the 20-second idle soak delivered 500 heartbeats. Report:
  `olb-whitepaper/docs/sse-load-2026-11-23.md`.
- Rollback: rc.3 API and web built and ran against the migrated database; smoke
  routes and a new game with a note passed. Report:
  `olb-whitepaper/docs/rollback-drill-2026-11-23.md`.
- Basic pilot: P-01 to P-11 pass; P-12 backup/restore passes. Report:
  `olb-whitepaper/docs/pilot-run-2026-11-23.md`.
- Scaled pilot: P-01 to P-12 pass with reservations on game 201. 132 unique
  events, lastSeq 131, final 1–0, nine batting and one pitching line per side.
  Offline segment covered 12 of 54 outs; P-08's final transition was verified
  after reload; P-09 amendment/substitution was exercised through the API and
  fold. Report: `olb-whitepaper/docs/pilot-scaled-2026-11-23.md`.
- Privacy: public roster masked as `#2`; guardian consent `Tutor Escalado`
  published `Alejandro Aguilar`; revocation returned to `#2` with `revoked:1`.
- Bundle: one game, 132 plays, 144,871 bytes, SHA-256
  `5d9cba611029807d36354f776b93d76b247d4f7f5fd8818f2410b51d8d83f418`;
  clean import skipped 0.
- Backup/restore: 43,882-byte dump restored into a clean database with 8 games,
  72 players, 132 events and 3 migrations. SHA-256
  `05db7ad44c2bb02a184b493d69f0900fcf0c643885bc9b8a9598969c57a441e6`.

## Runtime

- `olb-postgres` is running on `127.0.0.1:5432`.
- The scaled stack and its database were stopped and removed after the pilot; the
  basic pilot database `olb_pilot_auto` and its dump are kept for review.
- API, web, Redis and the scaled stack are stopped. Host Caddy on port 3400 was
  not touched.
- No production deploy, cutover or legacy draft migration was performed.

## Backlog

Ordered by current priority. IDs are stable enough to reference in commits and
release notes.

| ID | Priority | Item | State |
| --- | --- | --- | --- |
| BL-01 | Done | Multi-replica API support: shared SSE fan-out, shared login throttle, gateway and migration safety. | rc.3; ADR 0011 and `docs/plan-multi-replica.md` |
| BL-02 | Done | Run the fictional pilot: nine innings offline from a phone, live second screen, amendment/verification and bundle export/import. | Basic: offline on the redroid emulator via CDP; scaled: 12/54 outs offline, with reservations |
| BL-03 | Done | Decide the fate of `olb-scorer`. | Archived locally, repo retained, not published |
| BL-04 | Done | Add a per-player game box score: batting and pitching lines derived from the event log, privacy-safe labels, hidden names by default. | `169af74`, `cb8b4ab`; API and viewer verified |
| BL-05 | Done | Add SSE connection budget, heartbeats, stream timeouts and load/soak coverage for the scaled package. | `a9bdd4d`; 500-stream and 20-second soak reports |
| BL-06 | Done | Rehearse the code rollback to the previous tag and repeat the pilot against the scaled stack. | Rollback drill plus `pilot-scaled-2026-11-23.md` |
| BL-07 | Done | Extract UI strings and add a second locale. | `cc3ed39`; ADR 0012, 441 web tests |
| BL-08 | Backlog | Video retention: 7-day default, access control, deletion path and consent records for video. | Specified, not implemented; deferred |
| BL-09 | Before a real league | Native-speaker review of the Spanish/English copy and a pilot with real participant/guardian consent. | Open |

## Product decisions

- Public name consent remains an **admin-mediated league workflow**, not
  self-service. The league must obtain participant/guardian approval before
  recording it; the platform stores and enforces the record, and the admin UI
  states that responsibility.
- Self-service consent and erasure are not planned before a real league; the
  admin `force` delete remains the erasure path.
- Video retention is deferred to BL-08.
- The scaled package is the supported path beyond one API replica; the basic
  package stays Redis-free.

## Next step

Review and approve the Phase 8 `hardening/fase-8` documentation branch, the
parallel ADR worktree, the remaining hardening branches (Phase 1
`hardening/fase-1` through Phase 7 `hardening/fase-7`) and the Phase 9
`release/v0.1.0-rc.4` branches in all four repositories. Merge and push, confirm
the GitHub Actions runs, then create and push the annotated API, web and
whitepaper tags `v0.1.0-rc.4`, publish their GitHub releases and record the tag
SHAs and CI run links here. Contract `v0.3.0` and `v0.4.0` already exist and are
pushed; contract only needs the tag-triggered CI change. Use
[`../docs/release-phase-1.md`](../docs/release-phase-1.md) as the release
procedure. Before a real league, close BL-09 (native-speaker copy review and a
consent-backed pilot); BL-08 remains deferred.
