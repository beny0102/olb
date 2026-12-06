# Case study: score merge and process deploy

> **Errata / status as of 2026-12-05**
> The recorded results are unchanged, but the Next.js version claim in the
> limits is wrong for the archived tag: `v0.1.0-legacy` is on Next 16.4.3, the
> version with the advisory; the upgrade to 16.4.6 happened on a local working
> copy and never moved the tag or the archive. The legacy archive also needs
> the `olb-contract` sibling and is not self-contained. The canonical
> deployment is now `olb-api/deploy` basic or scaled with generated secrets and
> Caddy ([ADR 0018](adr/0018-canonical-self-hosted-deployment.md)); `up.sh`
> remains the development path. The legacy scorer was never published.
> Synthetic pilots followed on 2026-11-23, including the
> [rollback drill](rollback-drill-2026-11-23.md) and the
> [two-replica run](pilot-scaled-2026-11-23.md); there is still no real league.

**Status:** merged and verified locally · 2026-11-21
**Scope:** consolidate the standalone scorer into `olb-web`, deploy API and web
as plain processes, and retire the `:3002` scorer. No new product features.

This is a verification snapshot, not a production-readiness claim.

## 1. What changed

- The scorekeeper moved into `olb-web` under `/score`, including
  `/score/new`, `/score/[id]`, `/score/[id]/score` and `/score/[id]/verify`.
- The score routes ship their own manifest and service worker, so the shell and
  queued local games keep working offline.
- Local games move between devices through an `olb.local-games/1` bundle.
- The retired `olb-scorer` keeps an `/export` page at tag `v0.1.0-legacy` so a
  device with drafts in the old browser origin can move them to `/score`.
- `olb-api/deploy/up.sh` builds the contract, API and web, starts the API and
  waits for `/health`, then starts the web app and waits for `/`. There is no
  separate scorer process or port.
- Public URLs can be HTTPS origins behind Tailscale Serve; the processes keep
  listening on the local ports.

The decision is recorded in [ADR 0009](adr/0009-consolidate-scorer-into-web.md).

## 2. Merge

The work had accumulated on one feature branch per repository. In all three,
`main` was an ancestor of the branch, so each merge was a fast-forward with no
conflict resolution.

| Repository | Branch | Result |
| --- | --- | --- |
| `olb-contract` | `main` | pushed; tag `v0.2.0` |
| `olb-api` | `feat/score-merge-deploy` | fast-forward to `7d93905` |
| `olb-web` | `feat/score-merge` | fast-forward to `b1e1f5c` |
| `olb-scorer` | `feat/legacy-export` | fast-forward to `863eb28`; tag `v0.1.0-legacy` |

All seven workspace repositories had a clean working tree before the merge.
The contract was published first because the API and web CI check it out from
`main`; merging in the other order would build against the previous schema.

## 3. Verification

All commands were run on 2026-11-21 in the `~/work/olb` workspace, before the
fast-forward. The API suite was run after the contract build finished; a
parallel first attempt read the contract's `dist/` while it was being rebuilt.

| Surface | Command | Result |
| --- | --- | --- |
| Contract, TypeScript | `cd olb-contract && npm test` | 20 passed, 0 failed |
| Contract, Python | `.venv/bin/python -m pytest -q` | 21 passed |
| Contract, generated output | `npm run check` | clean after build |
| API | `cd olb-api && npm run typecheck && npm test && npm run build` | 235 passed, 10 skipped; typecheck and build clean |
| Web | `cd olb-web && npm run typecheck && npm test && npm run build` | 404 passed; typecheck and build clean |
| Scorer legacy | `cd olb-scorer && npm run typecheck && npm test && npm run build` | 211 passed; typecheck and build clean |
| Database backup | `BACKUP_CONTAINER=olb-postgres ./deploy/backup.sh` | dump published, 60 KB |
| GitHub Actions | workflow runs on `3b22993`, `7d93905`, `b1e1f5c` | all successful |

The 10 skipped API tests are the Postgres integration and migration suites that
require an explicit integration database. The documentation commits that follow
the merge trigger separate runs; they do not change code.

## 4. Cutover

1. Take a backup of the live database.
2. Run the retired scorer from tag `v0.1.0-legacy`, open `/export`, and save the
   bundle for each device that still holds drafts.
3. Start the new stack with `SEED=0 ./deploy/up.sh`.
4. Import the bundles at `/score` and check the recovered games.
5. `./deploy/down.sh` stops any stale `scorer.pid` left by the old three-process
   deployment.

The cutover was not executed as part of this merge; it belongs to a deploy
window. There is no pilot league and no known device with production drafts.

## 5. Known limits

- **Resolved Next.js advisory.** Web and the retired scorer moved from 16.4.3
  to 16.4.6; `next build` no longer prints `SecurityFatalError`.
- **No CI for the retired scorer.** API, web and contract run in GitHub Actions;
  `olb-scorer` has no workflow, so its green suite is local evidence only.
- **One API replica in the basic package.** SSE stays in-process there, accepted
  in [ADR 0010](adr/0010-realtime-transport-phase-1.md). The optional scaled
  package adds Redis Pub/Sub, a shared login throttle and a Caddy gateway under
  [ADR 0011](adr/0011-multi-replica-redis.md); it passed a synthetic
  two-replica pilot with reservations, but not a real league.
- **No WebSocket transport.** The viewer keeps polling as a fallback, and SSE is
  a one-way replacement for the contract's snapshot + delta. Accepted for Phase 1
  in ADR 0010.
- **Privacy baseline only.** Public rosters and stats hide full names until an
  organization admin records a guardian consent; there is no self-service
  player portal, automated retention or erasure workflow yet.
- **Login throttle.** Five failed attempts per IP and email, thirty per IP, in a
  fifteen-minute window. It is in-process in the basic package and Redis-backed
  in the scaled package, so a second replica does not weaken it.
- **No real pitch tracks.** The viewer draws synthetic trajectories until
  `olb-vision` ships.
- **Legacy drafts are manual.** A device that cannot run tag `v0.1.0-legacy`
  must re-enter its drafts or finish them before the cutover.
- **No release and no pilot league.** Tags `v0.2.0` (contract) and
  `v0.1.0-legacy` (scorer) are identifiers, not product releases.

## 6. What the slice proves

The project can carry one offline scorekeeper across a deployment cutover
without a second server process: the same Next.js app serves the public portal,
the admin console and the scorer, and a local game can be exported, moved and
imported. The merge also proves that the contract-first order works: publishing
the schema before the consumers keeps both builds on the same source.

It does not prove production security, high availability or that a real league
can run a season on the stack. Those remain open.
