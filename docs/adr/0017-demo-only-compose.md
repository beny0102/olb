# ADR 0017 — Canonical deploy and demo-only whitepaper compose

- **Status:** Accepted
- **Date:** 2026-12-05
- **Deciders:** project maintainer
- **Supersedes:** ADR 0005 in part (implementation status and the `basic` profile in this repository)
- **Source:** audit decision D7; AUD-OPS-04, -13, -21, -23

## Context

Two deployment topologies had grown in parallel. `olb-api/deploy` gained
generated secrets, least-privilege database roles, one-shot migrations, backup
and restore, Redis and a TLS gateway. The compose files in this repository kept
a separate `basic`/`demo` pair with fixed credentials, no migration service,
`seed-demo.js` behind an obsolete write path, incoherent demo CORS and
implicit image healthchecks. A newcomer could not tell which path was
supported.

The whitepaper repository is a documentation and acceptance repository. It
should demonstrate the product, not own a second production deployment.

## Decision

`olb-api/deploy` is the only canonical deployment. Its basic and scaled
packages own generated secrets, database roles, migrations, backup/restore and
the TLS gateway. The whitepaper repository points to it and does not define a
`basic` profile.

`docker-compose.yml` in this repository is demo-only:

- one command, `./demo.sh up`, creates a mode-600, gitignored `docker/.env`
  with throwaway secrets;
- the demo builds the API and web images from the sibling repositories;
- Postgres, a one-shot migration, `seed:league`, the API, `seed:full` and the
  web run as separate services with explicit healthchecks;
- the seeded account passwords are printed once at the end of the first run and
  stored only in `docker/.env`;
- ports are loopback-only and never 3000/3001 (defaults: web 3100, API 3101);
- a completed nine-inning game is part of the demo, so the portal, box score and
  standings are populated without manual entry.

`vision`, `sim` and `monitoring` remain reserved names. They are not services
in the demo compose file and they are not commands that work today.

## Consequences

- There is one documented production path, with one secret model and one
  migration model.
- The demo is disposable: `./demo.sh down` removes its containers, volume and
  locally built images.
- The demo is not a production profile. It uses a single database role, local
  HTTP, throwaway credentials and no TLS gateway.
- ADR 0005's profile names remain useful as vocabulary; its statement that this
  repository implements `basic` is superseded.
