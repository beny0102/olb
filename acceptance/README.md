# Acceptance suite — Phase 1 pilot checklist

Cross-repo, end-to-end acceptance evidence for `docs/release-phase-1.md`
(P-01..P-12). It starts the real products and a disposable PostgreSQL, drives
one seeded league game through the real scorer and viewer with Chromium, and
tears everything down.

It is deliberately not a unit or component test: there is no mock API, no
fixture database and no stubbed network in the product path. The only
non-product shortcut is seeding through the API repository's documented
`seed:league` script.

## What it proves

One run reproduces the pilot script in `docs/pilot-fictional.md` and records,
per checklist item:

| Item | Automated proof |
| --- | --- |
| P-01 | Isolated Postgres, migrations, seed, API `/health/ready`, web `/score` |
| P-02 | Public Tiburones roster masks every name (`#jersey`, blank names) |
| P-03 | Admin consent endpoint grants guardian consent, public page shows the name; revoke hides it; `player_consents` checked |
| P-04 | Scorer logs in on a 390×844 viewport and sees Tiburones @ Faros |
| P-05 | Both lineups saved and game started; `/state` shows nine batters per side and a pitcher |
| P-06 | Half inning scored with `context.setOffline(true)`; IndexedDB queue survives an offline reload |
| P-07 | Reconnect sync; event count equals distinct ids/seqs, `lastSeq`, no `409` |
| P-08 | Second browser context on the public game page sees the live score without reload; a home run updates it |
| P-09 | Verifier proposal accepted then undone (amendment); substitution reflected in `/events` and folded state |
| P-10 | Regulation finished from the UI; `/boxscore`, `/stats`, standings agree with the folded final 0–1 |
| P-11 | Local bundle exported, imported into clean storage, game reopens with the API blocked |
| P-12 | League export/import round-trip; `deploy/backup.sh` and `deploy/restore.sh` against the disposable container; row counts match |

Artifacts go to `results/` (gitignored): `summary.md`, Playwright
`results.json`, per-item JSON evidence, screenshots, exported bundles, dumps
and logs. No passwords are written to artifacts.

## Prerequisites

- Linux with Docker and `ss`; loopback ports **3310**, **3311** and **55440**
  free. The suite refuses none of them explicitly, so check before a run.
- Node.js 22+ and npm; `@playwright/test` 1.65.2 is installed inside this
  directory. The matching Chromium must be available
  (`npx playwright install chromium` if not).
- Sibling checkouts at `../../olb-api` and `../../olb-web` from this
  directory (override with `ACCEPTANCE_API_REPO` / `ACCEPTANCE_WEB_REPO`), with
  their dependencies installed. The suite runs `npm run build` in both repositories; those writes
  are their ignored `dist/` and `.next/` outputs.
- Do not run while another process owns 3310/3311/55440. The suite never
  touches `olb-postgres`, the host Caddy, redroid or Tailscale.

## One command

```bash
cd acceptance
npm test
```

`npm test` runs `run.sh`, which installs the suite dependency if missing, then
starts in order: Postgres 16 (tmpfs, name `olb-acceptance`, published only on
`127.0.0.1:55440`) → migrations → `seed:league` with four random per-run
passwords → API on `127.0.0.1:3311` → production web build on
`127.0.0.1:3310` → waits for `/health/ready` and `/score` → Playwright.

Runtime on the reference machine is roughly **2 minutes**: about 15 seconds
of builds and stack boot, then one full game (45 outs through the UI, including
the offline and second-screen segments). Playwright itself is one worker in
file order because all items replay the same game. A cold dependency install or
cold Next.js build can add a few minutes.

To run only against an already-running stack, seed the `ACCEPTANCE_*`
passwords and URLs yourself and use `npm run test:only`. `run.sh` is the
supported path.

## Reading results

1. `results/summary.md` — per-P status and timing, links to screenshots and
   evidence, plus failure first lines.
2. `results/results.json` — full Playwright report; failed tests keep a trace
   under `test-results/`.
3. `results/screenshots/P-xx-*.png` — the visual evidence for P-02..P-11.
4. `results/evidence/P-xx.json` — API state, event counts, consent rows, hashes
   and script output used by the assertions.
5. `results/logs/` — stack build/start logs, API/web logs, `backup.log`,
   `restore.log`, and `teardown.log` (container and ports after cleanup).

Exit status is Playwright's: 0 only when all twelve pass. The shell trap stops
the API, web server and container on success, failure, Ctrl-C or SIGTERM, and
writes the post-teardown `docker ps` / `ss` output.

## What is not automated, and why

- **Rollback to a previous release tag (part of P-12).** The checklist asks
  for a rehearsed code rollback plus restore. Rewinding a git tag and
  redeploying a previous image is destructive and repository-specific; each
  pilot host decides its rollback target. This suite proves the data half:
  backup, clean `pg_restore`, and matching row counts.
- **Replacing seeded accounts and `SETUP_TOKEN` / `/setup` on a real host.**
  These are deployment hardening steps with production credentials. The suite
  uses throwaway seeded accounts and never handles a real secret.
- **HTTPS, DNS, CORS against the real domain and certificate checks.** Local
  loopback HTTP is intentional; a real pilot must repeat the smoke against
  its public hostname.
- **A real league, real guardians and native Spanish/English review.** Consent
  is exercised with a synthetic guardian name in the isolated database; that
  proves the mechanism, not a legal consent or a language review.
- **Video, pitch tracking, fielding lines, history and notifications.** Not
  shipped in Phase 1 (`docs/release-phase-1.md`, known limits); there is
  nothing product-level to accept.
- **`seed:full` and the legacy scorer/draft path.** Outside this checklist;
  the legacy repo is frozen. They keep separate tests.

## CI

The suite runs from the
[acceptance workflow](../.github/workflows/acceptance.yml) on a nightly schedule
(`17 3 * * *`, 03:17 UTC) and on manual dispatch. A
dispatch accepts optional `contract_ref`, `api_ref` and `web_ref` inputs, all
defaulting to `main`, so a candidate can be checked before it is tagged.

The workflow checks out `olb-whitepaper`, `olb-contract`, `olb-api` and
`olb-web` side by side, installs Node 24 and Chromium, runs `npm test` with
`CI=true`, and uploads `acceptance/results/` as an artifact for 14 days,
including failures. It relies on the runner's disposable Docker daemon and the
ephemeral loopback ports; there is no shared Postgres service. The job timeout
is 40 minutes. Keep `workers: 1`: the items share one game by design.

As of 2026-12-05 the workflow has not yet run on GitHub; the first run happens
after the hardening branches merge.
