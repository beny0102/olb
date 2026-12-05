# ADR 0016 — Database integrity and audit

- **Status:** Accepted
- **Date:** 2026-12-05
- **Deciders:** project maintainer
- **Supersedes:** none
- **Related:** [ADR 0004](0004-data-contract.md) (data contract and versioning), [ADR 0011](0011-multi-replica-redis.md) (multi-replica API), [ADR 0013](0013-personal-data-in-the-event-log.md) (personal data in the event log), [ADR 0015](0015-shared-baseball-domain.md) (shared baseball domain), [audit 2026-12-04](../audit-2026-12-04.md) (AUD-API-01 to AUD-API-19, AUD-SEC-06, -11, -15, -17, -19, -20, AUD-PRIV-02, -11)

## Context

The API stores the authoritative event log in Postgres, but append-only was an
application convention, not a database invariant. The `events` table accepted
`UPDATE`, `DELETE` and `TRUNCATE` from any SQL client, row columns were not tied
to the event body, and `games.seq` was a denormalised counter that direct writes
could desynchronise (AUD-API-02, AUD-API-14). A database trigger was needed
because a bug or an operator query should not be able to rewrite history
silently.

Several mutations also had race windows. `deleteGame` checked events and then
deleted across two stores, so an append could win and be cascaded away
(AUD-API-01). Finish and terminal-state guards ran outside the append lock
(AUD-API-03), game identity could be edited after events existed (AUD-API-05),
uniqueness was read-then-write (AUD-API-07), user creation and setup crossed
stores without one transaction (AUD-API-11), proposal resolution was
read-then-update (AUD-API-12), and the import decided which games were scored
before its transaction began (AUD-API-17). Standings read only the 100 most
recent games (AUD-API-04), list endpoints had no pagination and the global body
limit was 10 MB (AUD-API-06), `/health` always returned 200 (AUD-API-08), and
league reads were N+1 (AUD-API-19).

Authentication and operational state had the same problem in smaller form.
Login skipped scrypt for unknown emails, blocked the event loop and did not
store cost parameters (AUD-SEC-06); setup was check-then-create across replicas
(AUD-SEC-11); there was no audit trail for sensitive operations (AUD-SEC-15);
`PGSSL` did not verify the server certificate (AUD-SEC-17); the per-account
lockout had no admin unlock (AUD-SEC-19); the SSE per-IP cap did not normalise
IPv6 (AUD-SEC-20). Privacy still lacked physical erasure of redacted event
fields (AUD-PRIV-02) and free-text search covered only 100 games
(AUD-PRIV-11).

Phase 4 is the API-integrity phase. It covers the database schema, the
transactions around service operations, and the runtime contract of the API. It
does not separate the API's Postgres role from the migration role; that is a
deployment concern reserved for Phase 7.

## Decision

1. **Postgres enforces append-only, with a controlled purge escape hatch.**
   Triggers on `events` reject `UPDATE`, `DELETE` and `TRUNCATE` unless the
   transaction sets `SET LOCAL olb.event_purge = 'on'`. Triggers on `audit_log`
   do the same with `olb.audit_purge`. The settings are transaction-local and
   are used only by the operator purge paths, never by request handling. A
   `CHECK` requires each event row's `game_id` and `seq` to equal
   `body->>'gameId'` and `body->>'seq'`, so the queryable copy cannot drift
   from the body. A trigger advances `games.seq` after each insert and a guard
   rejects decreases or values ahead of the log. These guards protect against
   accidental mutation and application bugs, not against a holder of the API's
   database credentials: that role can set the purge setting. Postgres role
   separation, with an API role that cannot update `events` and cannot set the
   setting, is planned for Phase 7 and is not implemented here.

2. **Physical purge is a reviewed operator script.**
   `npm run events:purge-redacted` rewrites only the fields recorded in
   `event_redactions`, inside one transaction that sets
   `olb.event_purge = 'on'`. It requires `--confirm`; a dry run reports how
   many events would change and writes nothing. Each purged game gets an
   `event.purge` audit row with the event count and the operator label, never
   field values or free text. Games without an organisation are purged and
   audited with a null organisation. Redactions created during a run are left
   for the next run. Backups remain immutable copies of the original data
   until their retention expires; erasure is not complete while a restorable
   dump still contains the value (ADR 0013, decision 6).

3. **The audit log records sensitive actions without becoming a second PII store.**
   `006_audit_log` stores `consent.grant`, `consent.revoke`, `event.purge`,
   `event.redact`, `export.identified`, `game.delete`, `guardian.erase`,
   `league.import`, `player.delete`, `player.force_delete`,
   `search.free_text` and `user.unlock`, with the actor, owning organisation,
   action, target and a small JSON metadata object. Names, emails, guardian
   details, free text and reasons are never copied into metadata. Actor and
   organisation ids are plain UUIDs without foreign keys, so deleting a user or
   an organisation does not delete or block its history. `AuditLog.record` is
   the only write API and writes in the same transaction as the audited
   action; an audit failure fails the operation rather than dropping the
   record. The read endpoint returns only the caller's organisations and is not
   part of the write path. Free-text search spans every game in the caller's
   organisations, not the 100 most recent, and is audited as
   `search.free_text`. Rows are not pruned automatically or included in player
   erasure; a legal retention deletion is an explicit operator action after
   archival.

4. **Migrations are checksummed, serialised and immutable after merge.**
   `schema_migrations` stores a SHA-256 of each applied migration over
   whitespace-normalised SQL. Startup compares every ledger row with the
   current file and fails naming the version if the file changed; ledger rows
   written before checksums are baselined once. Migrations run under a
   session-scoped advisory lock with a bounded 60-second wait, a 10-second DDL
   `lock_timeout`, and one transaction per migration; a failure rolls back the
   DDL and leaves no ledger row. Once a migration is merged to `main` it is
   frozen and a correction is a new `005x_*` or later file. The `005*` and
   `006` migrations were edited before their first release and are not a
   precedent. There is no automatic down path by decision: recovery is the
   documented manual reverse DDL, run inside a transaction after a backup and
   followed by deleting the ledger row.

5. **Configuration is validated once, and runtime observability is explicit.**
   `src/config/config.ts` is the single source of environment values. It reads
   the environment once, validates every variable, reports all problems and
   fails startup instead of running half configured. Production requires a
   database, a CORS allowlist without `*`, and a metrics token when metrics are
   enabled. `PGSSL` verifies the Postgres server certificate, `PGSSL_CA` adds a
   private CA, and the unsafe rejection override is limited to throwaway
   environments; a remote database without TLS logs a production warning.
   `TRUST_PROXY` validates a hop count so client addresses cannot be forged.
   Client addresses are normalised for login and SSE buckets, including IPv6
   `/64`.

   Every request gets an `X-Request-Id` and one structured JSON log line with
   `level`, `timestamp`, `requestId`, `method`, `path`, `status` and
   `durationMs`. Bodies, query strings, authorization headers, tokens, emails
   and names are never logged. `GET /health/live` is process liveness;
   `GET /health/ready` checks the event store and migration ledger and checks
   Redis only when `REQUIRE_REDIS` makes it a dependency; `GET /health` keeps
   its existing payload and uses the readiness status code for compose and
   Docker healthchecks. `GET /metrics` is disabled by default, answers 404
   when off, and requires a bearer token in production. The SSE stream accepts
   `seq` zero, derives its heartbeat from the current time and evicts idle game
   subjects.

   Request bodies are validated in explicit helpers at the route boundary, not
   through a global DTO `ValidationPipe`. The API accepts an open event
   contract and has pass-through routes, so a global DTO layer would either
   reject valid unknown fields or duplicate the contract parser. This is a
   deliberate scope decision for AUD-API-09; the startup config schema is
   implemented.

6. **List and event reads are paginated and bounded.**
   List and event endpoints accept `limit` and `offset`, keep array response
   bodies, and expose the unpaginated total in `X-Total-Count`, which CORS
   exposes to browsers. `GET /games` defaults to 100 recent games; league and
   admin lists stay unlimited unless a caller passes `limit`. Event reads keep
   `fromSeq` and default to, and cap at, 10 000 events; `limit=0` is rejected.
   Standings and league reads fetch every matching game in batched queries;
   they no longer fold the recent-100 page or issue per-game state and event
   reads. The global JSON body limit is 1 MB, `/admin/import` gets 10 MB
   because it carries a whole organisation bundle, and one event body is capped at
   64 KiB with a 413 above it.

7. **Mutations lock and re-check inside one transaction.**
   Appends take a row lock on the game before assigning `seq`. Finish, delete,
   identity edits, imports and user edits lock the rows they depend on and
   re-read their preconditions inside the transaction instead of trusting a
   check made before it. A late `game.start`, a second `game.end` and a resume
   from a final state are rejected by the same check. A game delete locks the
   game and confirms it still has no events or summary, and a game whose
   identity has events or a summary cannot be edited. A scored game is locked
   for the duration of an import and its metadata is not overwritten. User and
   membership edits lock the organisation's `org_admin` rows, so concurrent
   removals cannot leave the organisation without an active admin, and
   deleting an organisation, team or competition removes its polymorphic
   memberships in the same transaction. Setup takes an advisory lock and
   writes the auth and league rows in one transaction. Database uniqueness
   violations (`23505`) map to 409. Proposal authors come from the
   authenticated actor, ids are UUIDv7, the status has a `CHECK`, and
   resolution is a conditional update rather than read-then-update. Expired
   sessions are purged on login, and the transaction helper passes one typed
   client so a league method cannot open a second connection inside it.

   Password hashes are `scrypt` in a self-describing form with the cost
   parameters stored and validated; hashing and verification are asynchronous,
   and the upgrade of an old hash is a compare-and-swap against the hash that
   was just verified, so a concurrent reset wins. Admin unlock clears the login
   backoff and writes `user.unlock`. The SSE per-IP bucket normalises IPv6 to
   its `/64` prefix.

## Alternatives considered

- **Separate the Postgres roles in this phase.** Deferred to Phase 7. The
  compose deployment currently connects as a superuser, and creating a
  least-privilege API role needs an init/migration role split and secret
  provisioning. Adding it here would tie the integrity work to a deployment
  migration and leave the triggers untested against the role model. Phase 7
  owns the role split; until then the trigger is an accident guard, not a
  security boundary.
- **Move the event log to a dedicated event store.** Rejected: it adds a
  second durable system, cross-store transactions and a new backup/restore
  path. Postgres already holds the log, the audit rows, the catalog and the
  redactions, so the purge and audit can share one transaction.
- **Validate every route with `class-validator` DTOs.** Rejected: the event
  contract is open and several routes deliberately pass unknown fields
  through. A global DTO layer would either reject valid events or duplicate
  the contract's own validation; explicit boundary parsers keep the contract
  authoritative.

## Consequences

- Direct `UPDATE`, `DELETE` or `TRUNCATE` on `events` or `audit_log` now fails
  unless an operator transaction opts in. The physical purge still works, and
  a user or organisation can be deleted while its audit rows remain.
- Append-only is not a security boundary. Anyone with the API's database
  credentials can set the purge setting; Phase 7 role separation is required
  before that claim is made.
- Migrations are immutable once applied. Editing a released migration makes
  startup fail with the version name, and there is no automatic rollback; a
  bad migration is recovered with the documented manual reverse DDL after a
  backup.
- Configuration errors stop startup instead of degrading. Readiness returns
  503 when the database or migration ledger is unavailable, and Redis only
  fails readiness when `REQUIRE_REDIS` makes it required.
- List clients must handle pagination headers and defaults. `GET /games` now
  returns 100 by default, and event reads cap at 10 000; a client that ignores
  `X-Total-Count` or advances its cursor past a truncated page can miss data
  (AUD-WEB-28, AUD-WEB-29).
- Body limits reject oversized requests with 413: 1 MB globally, 10 MB for an
  authenticated organisation import and 64 KiB per event.
- Concurrent operations that used to double-write or return 500 now re-check
  under a lock and return a conflict. Admin edits, imports and setup are
  atomic; a failed audit write fails the action.
- The migration lock waits at most 60 seconds. A replica that starts while a
  migration is still running fails startup; run migrations once before
  scaling out (AUD-OPS-25).
- The memory store remains development and test only: it does not cascade
  deletes and has no rollback (AUD-API-24). Free-text search and import rate
  limiters remain per replica (AUD-API-25).
- `listSeasons` still pages in memory (AUD-API-23), and the web still maps API
  failures coarsely and needs the Phase 5 follow-ups (AUD-WEB-30).
- Web response shapes are unchanged. Pagination adds headers and optional
  query parameters; the web typecheck stays green.

## Revisit triggers

- Phase 7 delivers a least-privilege API role; update the append-only claim and
  the deployment documentation.
- A migration consistently takes longer than the 60-second lock wait, or
  zero-downtime deploys require an online migration path.
- The event log exceeds the 10 000-event page limit and clients need a stable
  cursor or streaming resume.
- Rate limiting or free-text search must be shared across replicas.
- A legal retention requirement needs automated audit-log deletion rather than
  an explicit archived operator action.
- A second durable store is introduced for events, audit or redactions; the
  single-transaction purge and audit decision no longer holds.
