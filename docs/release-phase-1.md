# Phase 1 release procedure

**Status:** current procedure for `v0.1.0-rc.4` and the first final release.
As of 2026-12-05, `v0.1.0-rc.3` is the latest pushed tag in `olb-api` and
`olb-web`; `rc.4` does not exist. This is a release procedure, not a claim of
general availability.

The Phase 1 exit criterion is one seeded nine-inning game scored end to end from
a phone-sized browser, synced after an offline period, and followed live on a
second device. The scorer is served by `olb-web` at `/score`; `olb-scorer` is
retired at tag `v0.1.0-legacy` for legacy draft export only.

## What ships

| Component | Artifact |
| --- | --- |
| Contract | `olb-contract` at tag `v0.4.0` |
| API | `olb-api` at tag `v0.1.0-rc.4`, using `deploy/` |
| Web, admin, scorer | `olb-web` at tag `v0.1.0-rc.4` |
| Database | Postgres 16, migrations through `006_audit_log` |
| Deployment docs | `olb-api/README.md`, `olb-api/deploy/` |

`basic` does not require Redis, BullMQ, WebSocket or a separate scorer process.
Realtime is SSE plus polling under [ADR 0010](adr/0010-realtime-transport-phase-1.md)
and [ADR 0014](adr/0014-contract-0-3.md). The optional `scaled` package adds
authenticated Redis, multiple API replicas and a Caddy gateway under
[ADR 0011](adr/0011-multi-replica-redis.md) and
[ADR 0018](adr/0018-canonical-self-hosted-deployment.md).

## Prerequisites

Do not tag until every item is true on the exact commit to release:

1. **CI is green.** The `olb-contract`, `olb-api` and `olb-web` workflows pass
   on the release commit: install, lint, typecheck/build and the full test
   suites. The whitepaper `acceptance` workflow has completed at least one
   dispatch, or the suite has been run locally on the same commit. The workflow
   is defined but has not run remotely yet; a local run is acceptable for
   `rc.4`, a dispatched run is required for the final tag.
2. **Acceptance is 12/12.** `cd acceptance && npm test` passes all P-01 to P-12
   against the real API and web build. Archive `results/summary.md` and the
   Playwright report with the release notes; `results/` is gitignored and will
   not survive a fresh clone.
3. **The audit register is reviewed.**
   [`audit-2026-12-04.md`](audit-2026-12-04.md) has no open P0/P1 finding in the
   release scope, every Phase 8 documentation row is closed, and any accepted
   risk is listed in the release note.
4. **The tree is clean and signed off.** `git status` is clean in all three
   repositories, every commit has a DCO sign-off, no secret or generated
   credential is tracked, and the release note is written.
5. **A backup was verified.** Run `olb-api/deploy/backup.sh` and restore the
   dump into a throwaway database with
   `olb-api/deploy/restore.sh <dump> --db olb_restore_test`; drop the test
   database afterwards. Do not release on an unverified backup.

## Release notes

Release notes live in [`release-notes/`](release-notes/README.md) as
`v0.1.0-rc.N.md` for the coordinated `olb-api`/`olb-web` candidate and as
`<repository>-<tag>.md` for standalone component tags, such as
`contract-v0.4.0.md`. The contract's `CHANGELOG` remains the detailed history.
The same text is copied into the GitHub release body. The annotated tag message
is a one-line summary, not the release note.

Each note states the tagged commits, contract version and migration range, the
verification evidence (CI run, acceptance 12/12, audit register), compatibility
and breaking changes, known limits, the rollback target, and what remains
manual.

## Tagging a release candidate

The release manager performs these steps after owner approval. The tags are
annotated and signed off by the person who created them; nothing here is pushed
by CI.

```bash
# 1. Contract first: its tag is what the others pin. v0.4.0 already exists
# for rc.4, so only create a tag if the contract content changed.
git -C olb-contract tag -a v0.4.0 -m "olb-contract 0.4.0"   # skip if it exists
git -C olb-contract push origin v0.4.0                      # release manager only

# 2. API and web on the verified commit.
git -C olb-api tag -a v0.1.0-rc.4 -m "olb-api v0.1.0-rc.4"
git -C olb-web tag -a v0.1.0-rc.4 -m "olb-web v0.1.0-rc.4"
git -C olb-api push origin v0.1.0-rc.4
git -C olb-web push origin v0.1.0-rc.4
```

Before pushing, confirm that each tag points at the commit that passed CI and
acceptance (`git rev-parse <tag>^{commit}`), and that `package.json` version
`0.1.0` matches the `v0.1.0-rc.N` tag. For the final release, repeat with
`v0.1.0` only after the same prerequisites pass and the release note replaces
the candidate note; do not retag an existing version.

After pushing, create the GitHub release for each tag, paste the note, attach
`results/summary.md` and the acceptance report for the API/web pair, and record
the tag and evidence in [`workspace/LOG.md`](../workspace/LOG.md).

## Post-release smoke

On a disposable host, from the tagged checkout:

```bash
cd olb-api
SEED=0 PUBLIC_HOST=<host> ./deploy/up.sh
curl -fsS http://127.0.0.1:3001/health/ready
```

Open `/`, `/stats`, `/score`, `/setup` and one game page. Log in, score one
pitch, verify the viewer receives it without a reload, suspend and resume the
game, and export a local-game bundle. Then run `./deploy/down.sh`. The scripts
refuse to start when a required port is already listening; they never kill an
unrelated process.

## Rollback

**Code rollback (preferred).**

1. `./deploy/down.sh`.
2. Check out the previous release tag in `olb-api` and `olb-web`:
   `git checkout v0.1.0-rc.3`.
3. Bring the stack up with `SEED=0` and repeat the smoke checks. No schema
   downgrade is performed: migrations are forward-only, and the previous code
   must tolerate the current schema. The 2026-11-23 drill verified this for
   `rc.3` against a database migrated by the current code
   ([rollback drill](rollback-drill-2026-11-23.md)).

**Database restore (last resort).**

1. Take a fresh backup of the current state.
2. `./deploy/restore.sh <pre-deploy-dump> --db <database> --force`.
3. Repeat the smoke checks.

The event log is append-only. A code rollback does not rewrite events; a
database restore deletes everything committed after the dump. It needs the
league's explicit consent and is not part of the normal release rollback. There
are no destructive down migrations.

## P-01 to P-12

The acceptance suite maps 1:1 to these definitions; see
[`acceptance/README.md`](../acceptance/README.md) for the automated proof and
[`pilot-fictional.md`](pilot-fictional.md) for the original script.

| Item | Pass condition |
| --- | --- |
| P-01 | Stack boots on an isolated database with the seed |
| P-02 | Public names are private by default |
| P-03 | Guardian consent shows the name and revocation hides it |
| P-04 | The league game is visible to its scorer |
| P-05 | Full lineups are saved and the game starts |
| P-06 | At least a half inning is scored offline |
| P-07 | Sync produces no duplicate events |
| P-08 | A second screen follows the game live |
| P-09 | An amendment and a substitution appear in the fold |
| P-10 | The game finishes with the score derived from the log |
| P-11 | A local bundle exports and imports without the API |
| P-12 | A backup restores and a code rollback is rehearsed |

P-02, P-06, P-07 and P-10 are blocking. The others are recorded and reviewed
before the release decision.

## Known limits

- The `basic` package runs one API replica; SSE counters and the login throttle
  are in-process. The `scaled` package passed a synthetic two-replica pilot with
  reservations (partial offline segment, no observed final transition without a
  reload, amendment exercised through the API), but has not been piloted with a
  real league.
- No video, no real pitch tracks, no full-field animated plays.
- Self-service privacy controls, video retention, access logs and the breach
  procedure are not built.
- The per-player box score covers league games with a roster; it has no fielding
  line and no player history.
- The UI has a Spanish/English catalog and a cookie switcher
  ([ADR 0012](adr/0012-i18n-cookie-catalog.md)); key parity, empty values,
  placeholders and literal key usage are checked by the i18n tests, but no
  native-speaker review has been done.
- Legacy drafts from a device that cannot run `v0.1.0-legacy` must be re-entered
  or finished before cutover.

## What remains manual

- Replacing seeded accounts, setting `SETUP_TOKEN` and running `/setup` once on
  a real host; rotating or deleting the token afterwards.
- DNS, HTTPS/ACME, `CORS_ORIGIN` and the public-host smoke. The acceptance suite
  runs loopback HTTP only.
- A real league's participant/guardian approval and the admin-recorded consent
  entries; the platform stores the record but does not verify the approval.
- Choosing the rollback target on each host and rehearsing the code half of
  P-12; the acceptance suite automates only the data half.
- Native-speaker copy review and a consent-backed pilot in a real league
  (BL-09).
- Pushing tags and publishing GitHub releases; this is the release manager's
  action after owner approval.
