# ADR 0013 — Personal data in the event log

- **Status:** Accepted
- **Date:** 2026-12-04
- **Deciders:** project maintainer
- **Supersedes:** none
- **Related:** ADR 0004 (data contract), [whitepaper §10](../vision.md#10-privacy-and-minors), [audit 2026-12-04](../audit-2026-12-04.md) (AUD-PRIV-01, -02, -05, -09, AUD-SEC-15)

## Context

The event log is append-only and the source of truth for a game. Public reads
and the SSE stream render event bodies written by a scorekeeper; the export
renders player, roster and consent data. The audience includes youth leagues.

The contract carries free-text fields that a scorer can fill with a minor's
name: `note.text`, `note.tags`, `ball_in_play.description`, `amendment.note`,
`discrepancy.resolution`, `interference.description`, `ejection.reason`,
`game.suspend.reason` and `game.start.umpires[].name`. The audit found that
this text is public and unredacted (AUD-PRIV-05). The contract also preserves
unknown fields, so a producer can add arbitrary payload keys, and `actor.id`
is client-supplied.

Erasure does not reach the log either. Admin `force` delete removes the player
and the roster entry but not the event bodies, and a game with events cannot be
deleted (AUD-PRIV-02). The admin export carries full names of players whose
`namePublic` is false and omits the consent records that would justify them
(AUD-PRIV-01), `guardian_name` survives revocation (AUD-PRIV-09), and backups
keep all of it until their retention expires, seven days by default. There is
also no audit log of who reads or exports names (AUD-SEC-15).

## Decision

1. **Free text is private by default.** For audiences outside the game's
   organisation, anonymous included, responses replace the values of the known
   free-text fields with `"[redacted]"` and string arrays with `[]`, which
   keeps events valid against the contract. Members of the owning organisation
   see the text.
2. **The public projection is schema-derived.** Outside the organisation the
   API also masks every string at a payload or envelope path that is not a
   known property of that event type in the contract schema shipped by
   `@olb/contract`; keys are kept and numbers, booleans and null pass through.
   `actor.id` is masked because it is client-supplied. Responses state which
   view they carry in `X-OLB-Projection: full|redacted`, and an `Authorization`
   header that fails to authenticate returns 401 instead of falling back to
   the anonymous view.
3. **Redaction is a read-time layer.** An `event_redactions` table (event,
   game, field path, reason, actor, timestamp) applies to every audience,
   including SSE. Redaction and free-text search cover only the whitelisted
   known fields above; unknown payload fields and `actor.id` stay visible to
   members and cannot be redacted yet, pending the contract v0.3 private-field
   annotation. Redaction is irreversible through the API; organisation admins
   can search free text in their organisation's games to find what to redact.
   The fold never reads free text, so redaction cannot change scores or
   statistics.
4. **Legacy games need an owner before they can be read privately.** A game
   without an organisation rejects every write and cannot expose private text.
   An operator assigns one with
   `npm run games:claim -- --game <id> --organization <id>`; catalog games
   resolve their organisation through season, competition and team seasons.
5. **Export never includes event bodies today**, so redactions have no effect
   there yet. A bundle is pseudonymised by default: public labels for non-public
   names, no guardian data, redactions applied once bodies are exported. An
   identified export with names and consent records is an explicit
   organisation-admin action. Import never restores public names or consent,
   and a pseudonymised import never overwrites existing player names.
6. **Physical purge is an operator procedure, not an API.** A maintenance
   script rewrites the redacted fields inside stored event bodies through a
   dedicated, audited path that bypasses the append-only guard (to be added in
   Phase 4); it ships with that work. Backups retain the original data until
   their retention expires; the procedure documents rotating or deleting the
   affected backups.
7. **Guardian PII can be erased after revocation** while keeping the consent
   status and its timestamps.
8. **The scorer warns scorekeepers** not to write names in free text.

## Alternatives considered

- **Crypto-shredding with a per-player key.** Rejected for now: key management
  is a new operational burden, and free text is not tied to a player, so there
  is no key to destroy.
- **Forbidding free text.** Rejected: scorekeepers need notes for disputes and
  corrections, and the field would only reappear somewhere else.

## Consequences

- Public viewers lose umpire names and notes; members authenticate to see them.
- Unknown payload fields and `actor.id` are masked publicly but still visible
  to members and not redactable, so free text can hide there until contract
  v0.3 annotates private fields.
- Free text already stored stays visible to members until someone redacts it.
  Detection is manual and the search only scans the 100 most recent games.
- Redaction cannot change scores or statistics because the fold ignores free
  text.
- Physical purge still breaks byte-level immutability by design; the script
  ships with the Phase 4 append-only work. Backups keep the original data until
  retention expires, so a legal erasure completes only after the documented
  backup rotation.
- The default export is no longer an identified copy; a league that needs one
  must ask for it explicitly, and AUD-SEC-15 still leaves that access unaudited
  until Phase 4.
- Legacy games stay unreadable and unwritable until an operator claims them,
  which is a new runbook step for existing deployments.
- Contract v0.3 may annotate private fields explicitly; until then the field
  whitelist and the schema-derived mask live in the API and can drift from the
  schema.

## Revisit triggers

- Contract v0.3 adds private-field annotations or stops preserving unknown
  fields.
- Export starts including event bodies, so redactions must apply there.
- Phase 4 lands append-only enforcement; the purge path must be implemented and
  tested with it.
- A legal erasure request arrives before the backup rotation procedure is
  written.
- Real leagues report names in free text that the whitelist does not cover.
