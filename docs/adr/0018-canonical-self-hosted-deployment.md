# ADR 0018 — Canonical self-hosted deployment

- **Status:** Accepted
- **Date:** 2026-12-05
- **Deciders:** project maintainer
- **Supersedes:** [ADR 0001](0001-cloudflare-deployment.md) (Cloudflare Workers via OpenNext)
- **Related:** [ADR 0005](0005-deployment-profiles.md) (deployment profiles), [ADR 0011](0011-multi-replica-redis.md) (multi-replica API), [ADR 0016](0016-database-integrity-and-audit.md) (database integrity), [ADR 0017](0017-demo-only-compose.md) (demo-only whitepaper compose), [audit 2026-12-04](../audit-2026-12-04.md) (decision D7; AUD-SEC-04, -10, -16, -18, -21; AUD-PRIV-04; AUD-OPS-03 to -09, -12, -13, -15, -17, -19, -21 to -23, -25, -26; AUD-DOC-03)

## Context

ADR 0001 chose Cloudflare Workers with OpenNext for the public frontend. That
deployment was never implemented. The product that exists is a Next.js web app
and a NestJS API in front of Postgres, and both run in Docker Compose. The
documentation nevertheless described two deploy topologies: `olb-api/deploy`
and a second set of compose profiles in this repository. They differed in
service names, ports, seeds, healthchecks and credentials, so an operator could
not tell which one was supported (AUD-OPS-03).

The audit also found that the deploy defaults were not safe for a real league:
known or weak database credentials, database and Redis ports on the host, plain
HTTP, no HSTS, and a single Postgres superuser for both migrations and request
traffic. The last one defeated the append-only work from Phase 4: a runtime
credential that can set `olb.event_purge` can rewrite the event log, so the
trigger was only an accident guard (AUD-SEC-21). Backup files were unencrypted
and world-readable, and restore touched the target before proving the dump was
readable (AUD-PRIV-04, AUD-OPS-22). Runtime versions also drifted between CI and
the images (AUD-OPS-09).

Phase 7 is the deploy and operations phase. It turns the API deploy package
into the canonical production path, gives the runtime database role only the
privileges it needs, and makes the safe path the default rather than a list of
operator instructions. The demo compose file in this repository remains a
demonstration and is not a production profile (ADR 0017).

## Decision

1. **`olb-api/deploy` is the canonical deployment.** It provides two packages
   that share the API and web images, the schema and the scripts: `basic`
   (Postgres, one-shot migration, API and web, with an optional Caddy gateway)
   and `scaled` (password-protected Redis, N API replicas and the gateway).
   Only the gateway is published in the scaled package; the basic package
   publishes loopback API and web ports unless the gateway profile is enabled.
   The API listens on port 3001. The retired standalone scorer is not started;
   the scorer is the web app at `/score`. The compose file in this repository
   is demo-only.

2. **Secrets are generated, not defaulted.** `deploy/init-env.sh` writes a
   mode-600, gitignored `deploy/.env` with independent random values for the
   Postgres superuser, the owner role, the runtime role, `SETUP_TOKEN` and, in
   the scaled package, Redis. A second run preserves existing non-empty values.
   The compose files require every secret with `${VAR:?…}`: an absent value
   stops the stack instead of falling back to a weak default. No script prints
   the runtime password.

3. **Postgres has separate owner and runtime roles.** `olb_owner` owns the
   database, schema, tables, sequences, functions and migration ledger. It is
   used only by the one-shot `migrate` and `roles` services, `seed.sh league`,
   backup, restore and physical purge. The API and `up.sh` connect as
   `olb_api`, which has `SELECT` and `INSERT` on `events` and `audit_log`,
   `SELECT` on `schema_migrations`, normal DML on the mutable catalog and
   scoring tables, and no DDL. `deploy/sql/roles.sql` creates both roles,
   installs `ALTER DEFAULT PRIVILEGES` for tables and sequences created by
   later owner migrations, grants trigger execution and revokes
   `UPDATE`/`DELETE`/`TRUNCATE` on `events` and `audit_log`. The append-only
   triggers still check `olb.event_purge` and `olb.audit_purge`, but the
   runtime role cannot exercise the bypass even with the setting on.

   The `roles` service re-applies the grants after every migration. The script
   is idempotent and has an upgrade path for a database created with one login:
   `apply-roles.sh --legacy-owner <role>` moves ownership of existing objects
   to `olb_owner`, creates the runtime role and installs the grants without
   dropping data. After a restore, the same command runs against the restored
   database before it serves traffic.

4. **Migrations run once, before the API starts.** A one-shot `migrate`
   service uses the owner URL; both packages wait for it with
   `service_completed_successfully`, then run `roles`, then start the API with
   `MIGRATE_ON_START=false`. The API performs no DDL at startup and
   `/health/ready` stays `503` with a reason until the ledger contains every
   migration and checksum the build expects. Checksums, bounded lock waits and
   the no-automatic-down rule are those of ADR 0016. This also removes the
   startup race where replicas competed for the migration advisory lock.

5. **TLS terminates at Caddy.** The gateway serves HTTPS, redirects plain HTTP
   and sends HSTS with a one-year max-age on HTTPS responses. With
   `deploy/Caddyfile.internal` it issues a certificate from Caddy's local CA for
   `localhost`, a LAN name or a tailnet name; clients trust that CA once. With
   `deploy/Caddyfile` it obtains and renews an ACME certificate when
   `PUBLIC_HOST` is a public domain that resolves to the host and ports 80/443
   are reachable. SSE is never buffered. `PUBLIC_ORIGIN`, `CORS_ORIGIN` and the
   build-time `NEXT_PUBLIC_API_URL` must name the same public origin.

6. **Scaled Redis is authenticated.** The scaled package gives Redis a
   generated password. `REQUIRE_REDIS=1` makes startup and login fail closed
   when Redis is missing; without it, a runtime Redis failure degrades live SSE
   to polling while game data in Postgres continues to serve.

7. **Backups are encrypted by policy and restores are validated first.**
   `backup.sh` writes `pg_dump -Fc` custom archives with `umask 077` (directory
   `0700`, files `0600`), prunes by age and lists the archive before publishing
   it. The canonical `.env` sets `BACKUP_PRODUCTION=1`, so a plaintext dump is
   refused unless `BACKUP_AGE_RECIPIENT` names an age key or
   `BACKUP_ALLOW_PLAINTEXT=1` explicitly accepts that the file contains
   player and guardian PII. `restore.sh` decrypts and validates the archive
   before it creates or cleans the target, refuses the live database without
   `--force`, and leaves runtime grants to `apply-roles.sh`. Backups are not an
   erasure mechanism: deleted data remains in restorable archives until their
   retention expires.

8. **The runtime is fixed and `up.sh` is a development path.** API and web
   images and their `engines` use Node 24. `deploy/up.sh` remains a plain-process
   path for a host with Node 24 and Postgres: it has no default database
   credentials, binds API and web to loopback by default, and accepts an
   optional `MIGRATE_DATABASE_URL` to migrate as the owner and start the API as
   the runtime role. It is not the canonical production deployment.

9. **Browser sessions stay in local storage for now.** The API issues bearer
   tokens with a 24-hour sliding expiry and an absolute seven-day maximum; the
   web keeps the token in `localStorage` behind the enforced CSP. Moving the
   session to HttpOnly, same-site cookies is an open decision that requires
   production domains and a CSRF design. It is not decided by this ADR.

## Alternatives considered

- **Keep one Postgres role and rely on triggers.** Rejected. A compromised or
  mistaken API credential could disable the purge guard, so append-only would
  remain an application convention. Role separation makes the trigger an
  additional guard, not the boundary.
- **Deploy the frontend to Cloudflare Workers with OpenNext.** Rejected in
  practice. ADR 0001 was never implemented; the app needs the API and Postgres
  next to it, and a second hosting model would double the deployment surface.
  This ADR supersedes 0001 rather than leaving an unimplemented target in the
  index.
- **Keep the whitepaper compose as a second production profile.** Rejected.
  Two topologies had already produced divergent ports, CORS, seeds and
  healthchecks. The whitepaper keeps a demo-only compose for evaluation; the
  production path lives where the deploy scripts and schema are maintained.
- **Leave TLS to an external reverse proxy.** Rejected for the canonical
  packages. A volunteer installation should get HTTPS, HTTP-to-HTTPS and HSTS
  without writing a proxy configuration; an operator can still place another
  proxy in front of the gateway.

## Consequences

- There is one supported production topology, one secret model, one migration
  path and one backup/restore path. The basic and scaled packages share images
  and scripts.
- The API no longer needs DDL privileges. A database credential stolen from an
  API container cannot rewrite or truncate `events` or `audit_log`, even after
  setting the purge setting. The owner credential still can; it must be kept
  out of the API containers and rotated after the legacy upgrade.
- Deployments need a one-shot `migrate` and `roles` run after each release.
  `MIGRATE_ON_START=false` makes a missing migration visible as readiness
  `503`, not as a half-started API.
- The internal CA requires each client to trust the exported root certificate.
  ACME with a real public domain was not exercised in Phase 7.
- Backups need an age identity stored separately from the backup host. A
  restore is not complete until `apply-roles.sh` runs and the application
  answers readiness; plaintext backups remain available only by explicit
  opt-in.
- The session remains a bearer token in `localStorage`. The CSP and short
  sliding lifetime reduce the exposure but do not remove it; the cookie
  decision is deferred until production domains and CSRF handling exist.
- Operators can keep using `up.sh` on a development host. It is deliberately
  loopback-only by default and is not a substitute for the Compose packages.
- ACME, real age encryption, `up.sh` end to end and the new remote CI workflows
  remain unverified; the acceptance evidence records them as open checks.

## Revisit triggers

- A production domain and CSRF design exist: decide HttpOnly same-site cookies
  and remove the bearer token from web storage.
- ACME is exercised on a real domain, or the internal CA becomes an operational
  burden for clients.
- A managed Postgres or Redis service replaces the Compose services, or the
  deployment moves to Kubernetes.
- The owner and runtime credentials cannot be kept separate, or the legacy
  single-role upgrade path is needed for a real installation.
- Backup volume or retention requires a different encryption or off-host
  scheme.
