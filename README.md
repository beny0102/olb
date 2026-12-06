# Open League Baseball

**Open-source scorekeeping, league management and game-day visualization for leagues that don't have a Hawk-Eye budget.**

> **Status: Phase 1 complete for synthetic pilots; hardening phases 0–7 implemented; no real league.**
> The API, web app and offline scorer at `/score` run together from the demo stack, and the
> Phase 1 acceptance suite passes 12/12 against the real products. There is no production
> deployment, no real league and no final release: `v0.1.0-rc.3` is the latest pushed
> candidate. The canonical deployment lives in
> [`olb-api/deploy`](https://github.com/beny0102/olb-api/tree/main/deploy); `./demo.sh up`
> runs the seeded demo here. Evidence: [acceptance suite](acceptance/README.md),
> [basic pilot](docs/pilot-run-2026-11-23.md),
> [two-replica pilot](docs/pilot-scaled-2026-11-23.md),
> [release procedure](docs/release-phase-1.md).

---

## The gap

Professional baseball measures everything. Every pitch gets a release point, a spin rate, a plate location, a 3D trajectory rendered live in the browser within a second. That stack — camera arrays, radar, proprietary calibration, per-game licensing — is priced for organisations with broadcast revenue.

Below that tier, the state of the art is often a paper scorebook and a spreadsheet typed up the following week. The data exists, but it dies in a notebook.

Two things are missing between those worlds:

1. **Software that treats a human scorekeeper as a first-class data source**, not as a fallback.
2. **A live visualization layer that degrades gracefully** — running on a laptop with no cameras, improving as hardware arrives, never requiring a rewrite.

Open League Baseball is an attempt at both.

## The approach

Three decoupled layers, joined by a versioned event contract rather than by assumptions about each other.

```mermaid
flowchart TB
    subgraph capture["1 · Capture"]
        A["Scorekeeper PWA<br/>human events"]
        B["Simulator<br/>Godot, synthetic ground truth"]
        C["Vision worker<br/>IP cameras, optional"]
    end

    contract["Canonical event + telemetry contract<br/>versioned · provenance-tagged · append-only"]

    subgraph core["2 · Core"]
        D["League ERP<br/>seasons · rosters · rules"]
        E["Game state machine<br/>play-by-play · derived stats"]
        F["Realtime gateway<br/>snapshot + delta"]
    end

    subgraph client["3 · Fan experience"]
        G["3D field viewer<br/>Replay and live"]
        H["Box score and stats"]
    end

    A --> contract
    B --> contract
    C --> contract
    contract --> D
    D --> E
    E --> F
    F --> G
    F --> H

    classDef hub fill:#0b3d2e,stroke:#1e8f6a,color:#e6fff5
    class contract hub
```

The contract in the middle is the project. Layers can be replaced — a different scorer UI, a better tracker, a different renderer — as long as they speak it. That is why the [data contract](docs/vision.md#5-the-canonical-data-contract) is the first thing specified and the only thing treated as a compatibility surface.

**Scorekeeping first.** The product is useful with zero cameras and zero machine learning. Vision is an accelerator bolted onto a working system, never a precondition for one.

## Repositories

The project is a set of independent repositories joined by a versioned contract, not a monorepo ([ADR 0002](docs/adr/0002-repository-topology.md)). Each one can be built, versioned and deployed on its own.

| Repository | Responsibility | Stack | State |
| --- | --- | --- | --- |
| [`olb`](https://github.com/beny0102/olb) | Whitepaper, ADRs, demo compose, acceptance suite | Docs, Docker | Published; this repository |
| [`olb-contract`](https://github.com/beny0102/olb-contract) | Canonical schema, codegen, conformance fixtures | JSON Schema → TS + Python | Published; tag `v0.4.0`, not on npm or PyPI |
| [`olb-api`](https://github.com/beny0102/olb-api) | League ERP, game state machine, SSE gateway | NestJS, Postgres; optional Redis for multi-replica (ADR 0011) | Published; pre-alpha; canonical deploy |
| [`olb-web`](https://github.com/beny0102/olb-web) | Public viewer, league pages, admin console and scorer at `/score` | Next.js, React Three Fiber | Published; pre-alpha |
| `olb-scorer` | Retired: legacy draft export only; scoring lives in `olb-web` `/score` | Next.js, IndexedDB | Local archive, tag `v0.1.0-legacy`; never published |
| `olb-vision` | Calibration CLI and pitch tracking | Python, OpenCV, YOLO | Phase 0 scaffold; not published |
| `olb-sim` | Synthetic games with ground truth | Godot 4 headless | Phase 0 scaffold; not published |

**Contract distribution.** `@olb/contract` is consumed from the git repository,
not from a package registry: clone it beside the consumer at tag `v0.4.0`, build
it, and depend on it as `file:../olb-contract`. CI checks out the same tag and
builds it before running the API and web suites. The Python models are generated
and tested but have no consumer yet: `olb-sim` and `olb-vision` remain
README-only scaffolds. Publishing to npm or PyPI is future work, not a current
install path.

## What works without cameras

| Capability | `basic` (canonical) | `demo` | `vision` (planned) |
| --- | :---: | :---: | :---: |
| Seasons, teams, rosters | ✅ | ✅ | planned |
| Live play-by-play from a phone | ✅ | ✅ | planned |
| Line score, standings, season stats | ✅ | ✅ | planned |
| Per-player box score | ✅ (league games) | ✅ (seeded league) | planned |
| 3D pitch view (synthetic trajectory) | ✅ (games with `pitch` events) | ✅ | planned |
| 3D field with animated plays | — | planned | planned |
| Pitch location, speed, break | ✅ (synthetic) | seeded | planned |
| Multi-camera 3D trajectory | — | — | planned |

The shared `olb-web` pitch viewer renders the synthetic trajectory, speed and
break carried by `pitch` events in any profile, and shows an empty state when a
game has none. It is not camera measurement.

Eligibility windows, configurable tiebreaks and `statsVersion` pinning are
backlog, not implemented; see [vision §7](docs/vision.md#7-core-layer). `demo`
is the portfolio path: a seeded league with a reproducible nine-inning game and
a synthetic pitch view, so anyone can evaluate the project with one command and
no data entry. It does not animate full fielding plays yet.

## What this is not

Scope discipline is part of the design. These are *non-goals*, not backlog items:

- **No player tracking in v1.** Vision is scoped to the pitch: release point, plate location, speed, break. Full 18-player tracking and batted-ball 3D are research ambitions, described as such.
- **No native mobile apps.** The scorer is a PWA; the viewer is responsive web.
- **No betting, odds, or wagering integrations.** Ever.
- **No facial recognition**, and no identity inference from video.
- **No redistribution of MLB or other licensed data.** The play-by-play model is inspired by [Retrosheet](https://www.retrosheet.org/) conventions, which are freely published.
- **No video editing suite.** Clips and highlights are out of scope until the core is stable.
- **No "AI-powered" catch-all features.** Every model must name the decision it makes and the error it can produce.

## Deployment and demo

The canonical deployment is [`olb-api/deploy`](https://github.com/beny0102/olb-api/tree/main/deploy):
the basic and scaled packages own generated secrets, database roles, one-shot
migrations and the TLS gateway. This repository ships only the seeded demo, not
a `basic` profile.

### Deployment profiles

This table is the single source for profile names. [ADR 0005](docs/adr/0005-deployment-profiles.md)
defines the vocabulary, [ADR 0017](docs/adr/0017-demo-only-compose.md) makes the
whitepaper compose demo-only, and [ADR 0018](docs/adr/0018-canonical-self-hosted-deployment.md)
records the canonical implementation.

| Profile | Where | Status | Shape |
| --- | --- | --- | --- |
| `basic` | `olb-api/deploy` | Supported | Postgres, one-shot migrate, API, web, optional Caddy gateway; no Redis |
| `scaled` | `olb-api/deploy` | Supported | `basic` plus authenticated Redis, N API replicas and a Caddy gateway |
| `demo` | this repository | Supported; disposable | Seeded league and completed game; loopback 3100 (web) and 3101 (API) |
| `vision` | — | Reserved name, not implemented | GPU worker and camera ingest |
| `sim` | — | Reserved name, not implemented | Godot headless simulator |
| `monitoring` | — | Reserved name, not implemented | Prometheus, Grafana, OTel collector |

The demo builds the API and web images from the sibling repositories, creates
throwaway secrets in mode-600 `docker/.env`, runs migrations once, seeds the
league and the completed nine-inning game, and binds only loopback ports.

```bash
# from this repository, with olb-contract, olb-api and olb-web side by side
./demo.sh up       # http://127.0.0.1:3100, API on 127.0.0.1:3101
./demo.sh down     # also removes the volume and images
```

The first `up` prints the four seeded account passwords once at the end and
stores them only in the gitignored `docker/.env`; they are demo credentials,
never production ones. Later runs reuse the same environment without printing
the passwords again. The stack also seeds a final 5–3 game, so the portal,
viewer, box score and standings are populated on first boot. One-shot services
make the seed create-only and idempotent.

`vision`, `sim` and `monitoring` remain reserved names, documented in
[ADR 0005](docs/adr/0005-deployment-profiles.md) and
[ADR 0017](docs/adr/0017-demo-only-compose.md); no compose file defines their
services. The build context is the parent directory (the API consumes
`olb-contract` as a `file:` dependency), so `demo.sh` copies
`docker/workspace.dockerignore` to `../.dockerignore` before building; you can
also do that copy yourself.

## Roadmap

| Phase | Deliverable | Exit criterion |
| --- | --- | --- |
| **0 · Foundations** | Data contract v1, repository topology, compose profiles, CI, ADRs | Contract compiles to TypeScript and Python from one source; CI green |
| **1 · Scorekeeping** | League ERP, scorer PWA (offline-first), game state machine, live gateway, 2.5D viewer | A seeded 9-inning game is scored end to end and followed live on a phone |
| **2 · Simulation and 3D** | Godot headless simulator with ground truth, R3F 3D viewer, replay | A synthetic game renders with true 3D trajectories, reproducible from a seed |
| **3 · Pitch vision** | Calibration CLI, single/dual camera pitch tracking | Plate location within a stated tolerance on a physical field |
| **4 · Multi-camera** | Time sync, triangulation, batted-ball flight, player tracking | Research phase; no date committed |

Each phase must leave the previous one working. There is no "big rewrite" slot in this plan.

**Current position (2026-12-05):** Phase 0 and Phase 1 are complete for
synthetic pilots. The compatibility surface, league ERP, privacy baseline,
per-player box score and cookie-selected Spanish/English UI (ADR 0012) are
implemented. A seeded game can be scored offline in `/score`, synced to the API
and followed in the viewer. The [basic pilot](docs/pilot-run-2026-11-23.md)
passed P-01 to P-11 and the data half of P-12; the
[two-replica pilot](docs/pilot-scaled-2026-11-23.md) passed P-01 to P-12 with
reservations, including an offline segment of 12 of 54 outs. The automated
acceptance suite passed 12/12 on a single basic stack on 2026-12-05. A later
drill rolled code back to `v0.1.0-rc.3` against a migrated database. The
2026-12-04 audit's hardening phases 0–7 are implemented on
`hardening/fase-*` branches. No
real league has used the system, no production deployment exists, and there is
no final release tag: `v0.1.0-rc.3` is the latest pushed candidate, rc.4 is not
tagged. Realtime is SSE plus polling (ADR 0010, ADR 0014): one API replica by
default, or Redis Pub/Sub fan-out and shared login counters behind a Caddy
gateway for the scaled package (ADR 0011, ADR 0018). The viewer has a 3D pitch
view, not a full 3D field with animated plays.

The release procedure is [docs/release-phase-1.md](docs/release-phase-1.md); the
acceptance suite is [acceptance/README.md](acceptance/README.md). The
2026-11-23 synthetic run and its P-01 to P-12 evidence are in
[docs/pilot-run-2026-11-23.md](docs/pilot-run-2026-11-23.md), the repeat on the
two-replica package is in
[docs/pilot-scaled-2026-11-23.md](docs/pilot-scaled-2026-11-23.md), and the
code-rollback drill is in
[docs/rollback-drill-2026-11-23.md](docs/rollback-drill-2026-11-23.md).

> **Deviation on record:** the compatibility surface (contract, API, viewer, portal) was built
> before the league ERP. The order actually followed, and why, is [ADR 0003](docs/adr/0003-build-order.md).

## Reference hardware

| Profile | Spec | Approx. cost |
| --- | --- | --- |
| Annotator only | Any laptop, 2 vCPU / 2 GB RAM | €0 |
| Self-hosted core | Mini-PC, 4 vCPU / 8 GB RAM / 256 GB SSD | €250–400 |
| Vision build | Mini-PC + NVIDIA RTX 3060 12 GB, 2× PoE cameras (global shutter, 1080p60), switch, UPS | €1,400–1,800 |
| Development (this project) | Ryzen 3 3300X, 46 GB RAM, Radeon RX 5700 XT 8 GB on ROCm | — |

Notes that belong in a README rather than a footnote:

- **NVIDIA is the supported path** for the vision worker. AMD works — the machine above runs PyTorch on ROCm — but RDNA1 (`gfx1010`) is outside ROCm's officially supported list, so versions are pinned and breakage is expected on upgrades.
- 8 GB of VRAM handles **one** 1080p stream comfortably, not four. The hardware page in the docs states the actual limits instead of implying headroom.
- Video is the dominant storage cost: roughly 40–60 GB per game for two 1080p60 streams. This drives the retention defaults in the privacy section.

**Performance budgets are targets, not measurements.** The 150 ms
interpolation buffer, 60/30 fps, 250 KB initial JS and 2 s first-paint figures in
[vision §8–9](docs/vision.md#8-fan-experience-layer) have not been benchmarked
on the actual viewer. The only measured performance evidence is the
[SSE load and soak report](docs/sse-load-2026-11-23.md): p95 27.3 ms for 500
streams on one replica and 44.6 ms for 500 streams across two replicas. No
frame-rate, bundle-size or first-paint measurement exists yet.

## Privacy

The target audience includes youth leagues, which means the default configuration must be safe for children's data.

Implemented controls:

- Public viewer defaults to **jersey number and position**, not name or likeness.
- Name publication is an explicit, revocable opt-in per player, backed by a
  guardian consent record that an organisation admin creates and can revoke.
- Free-text event fields are private by default and removed by the
  schema-derived public projection; read-time redaction covers legacy rows
  ([ADR 0013](docs/adr/0013-personal-data-in-the-event-log.md)).
- Default exports are pseudonymised; an identified export is an explicit
  organisation-admin action.
- Sensitive admin actions write an audit log ([ADR 0016](docs/adr/0016-database-integrity-and-audit.md)).
- A reviewed operator script physically purges redacted event payloads.
- No facial recognition, no biometric templates, no identity inference.

Missing, and gating a real league:

- **Video is not implemented.** Seven-day retention, signed short-lived URLs,
  access logs, the deletion path and a breach procedure are all unbuilt. A
  league must not enable cameras until [BL-08](workspace/STATUS.md) and
  [AUD-DOC-10](docs/audit-2026-12-04.md) are closed.
- Self-service consent and erasure are not planned before a real league;
  erasure runs through the admin `force` delete path.
- A native-speaker copy review and a consent-backed pilot ([BL-09](workspace/STATUS.md))
  have not happened.
- Backups retain personal data until their retention window expires, so an
  erasure request completes only after the affected backups rotate.
- Names hidden by default do not make a small league anonymous: jersey number,
  position, a stable player ID and the public schedule and venue can still
  re-identify a player by correlation ([AUD-PRIV-08](docs/audit-2026-12-04.md)).

See [docs/vision.md §10](docs/vision.md#10-privacy-and-minors).

## Contributing

The code runs and is tested, so contributions can be code, contract attacks,
documentation or reproducible bug reports. The most valuable review remains the
data contract: attack the schema.

- License: [Apache-2.0](LICENSE), no open-core, no CLA.
- Sign-off required (`git commit -s`, [DCO](https://developercertificate.org/)), not a contributor agreement.
- Conventional Commits; ADRs for decisions that are hard to reverse.
- Documentation and code in English; the product UI defaults to Spanish and
  offers an English catalog. Add every user-facing string to both catalogs in
  `olb-web/src/lib/i18n/messages/`; the i18n tests reject missing keys, empty
  values and mismatched interpolation placeholders. The approach and its SEO
  trade-off are recorded in [ADR 0012](docs/adr/0012-i18n-cookie-catalog.md).

Run the suites before opening a pull request:

```bash
(cd olb-contract && npm ci && npm test)     # schema, codegen, fixtures
(cd olb-api && npm ci && npm test)          # unit + integration; see its README for services
(cd olb-web && npm ci && npm test)          # unit and component tests
(cd acceptance && npm ci && npx playwright install chromium && npm test)  # P-01..P-12, ~2 min
```

The acceptance suite starts its own Postgres and both applications on loopback,
so it needs Docker, `ss`, ports 3310/3311/55440 and sibling checkouts at the
expected paths; details and prerequisites are in
[acceptance/README.md](acceptance/README.md). The suite maps 1:1 to the P-01 to
P-12 definitions in [docs/pilot-fictional.md](docs/pilot-fictional.md).

**npm 12 lockfile note.** npm 12 defaults to `allow-remote=none`, which blocks
the `@tailwindcss/oxide-wasm32-wasi` remote tarball during
`npm install --package-lock-only` in `olb-web`. Prefer regenerating the
lockfile with npm 11, the version CI uses. If you must use npm 12, pass
`--allow-remote=all` to that single command only, review the lockfile diff
before committing, and do not change the default in your npm configuration.
Do not hand-edit lock entries. Normal `npm ci` uses the committed lockfile and
needs no flag.

## Acknowledgements

The event model borrows heavily from [Retrosheet](https://www.retrosheet.org/)'s public event file conventions — a decades-long act of volunteer archival work that this project would rather build on than reinvent. MLB Gameday is the reference for what a fan-facing live view should feel like; it is a comparison, not an affiliation.
