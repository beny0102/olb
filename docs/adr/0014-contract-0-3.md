# ADR 0014 — Contract 0.3: open event types, SSE realtime frames and amendment targets

- **Status:** Accepted
- **Date:** 2026-12-05
- **Deciders:** project maintainer
- **Supersedes:** the realtime message formats in [whitepaper §5.8](../vision.md#58-realtime-envelope) and the message-format part of [ADR 0010](0010-realtime-transport-phase-1.md); the SSE transport decision in ADR 0010 stands
- **Related:** [ADR 0004](0004-data-contract.md) (data contract and versioning), [ADR 0007](0007-client-event-ids-and-revisions.md) (revisions), [ADR 0008](0008-event-0-2-additive-scoring.md) (event schema 0.2), [ADR 0011](0011-multi-replica-redis.md) (realtime fan-out), [ADR 0013](0013-personal-data-in-the-event-log.md) (private fields), [audit 2026-12-04](../audit-2026-12-04.md) (AUD-CON-01 to AUD-CON-08, AUD-PRIV-10)

## Context

The contract advertises an open event log. The README, [whitepaper §5.2](../vision.md#52-event-envelope) and ADR 0008 all say that an unknown event type is preserved, skipped by the fold and counted in `lastSeq`. The schema, however, validated a closed `oneOf` of 15 types, so an unknown type failed validation before any consumer could skip it (AUD-CON-01). The published TypeScript types and the runtime behaviour disagreed with the documented compatibility promise.

The realtime schema described a WebSocket conversation: client `subscribe` and `ping` frames, server `event` deltas and `heartbeat.serverTime`. No consumer implemented it. The API has always emitted Server-Sent Events named `snapshot` and `state`, and the viewer accepts only those (AUD-CON-02). A schema for a protocol nobody speaks is worse than no schema: it is a false compatibility surface.

Corrections had shape but no model. `amendment.payload.targetSeq` need not exist or belong to the same game, a non-null `replacement` was ignored by every fold, and `revisionOf` chains could cycle (AUD-CON-03). Undo in the scorer sent its local sequence as `targetSeq`, so any interleaved event from another device or from the API voided the wrong entry (AUD-WEB-02). Sequence numbers are assigned by the server and are not stable client-side handles.

Three scoring semantics were undefined or contradictory. `ball_in_play` did not say where the batter ends when `runnersAdvanced` omits the batter, and both folds dropped the batter (AUD-CON-04). `gameState.outs` capped at 2 while `inning.end.outs` allowed 1 to 3, so the state could not carry the third out before the explicit end of the half (AUD-CON-05). `pitch.payload.count` did not say whether it was the count before or after the pitch, while each fold kept its own counter (AUD-CON-06). `game.start` had no required teams or rules, so the server could not validate a custom finish (AUD-CON-07), and `game.end` versus `game.resume` had ambiguous lifecycle rules (AUD-CON-08).

Finally, unknown payload fields and the client-supplied `actor.id` were visible to organisation members but absent from any redaction list, so free text could hide there (AUD-PRIV-10). ADR 0013 anticipated a contract annotation for private fields; 0.3.0 provides it.

## Decision

1. **Unknown event types are valid log entries without widening the known union.**
   The event schema accepts a type that matches the lowercase dotted event-name
   pattern as a complete envelope plus an object payload; the 15 known names are
   still validated strictly against their branches. The TypeScript `Event` type
   remains the known-only discriminated union, so exhaustive switches still
   compile. `parseAnyEvent()` returns `Event | UnknownEvent`, while `parseEvent()`
   throws `UnknownEventTypeError` with the event on `.event`. `KNOWN_EVENT_TYPES`
   and `isKnownEventType()` expose the known set; Python exports the equivalents.
   A fold logs and skips an unknown type, keeps it in the log and counts its
   `seq` in `lastSeq`.

2. **Realtime means Server-Sent Events.**
   The realtime schema now describes one JSON object per `data:` line:
   `snapshot` once on connect, `state` after an append that advances `lastSeq`,
   and `heartbeat` carrying `gameId`, `seq` and `lastSeq`. State-bearing frames
   carry the contract `gameState`; `seq` and `lastSeq` both carry the folded
   cursor, and a minimal projection may omit `lastSeq`, in which case `seq` is
   the cursor. Clients ignore a frame whose type or fields they do not know,
   without closing the stream or clearing the board. There are no
   client-to-server frames: a reconnect is a new request that starts with a
   fresh `snapshot`. The media type is `text/event-stream`, exported as
   `REALTIME_MEDIA_TYPE`; `parseRealtimeMessage` names it in errors. Because no
   consumer implemented the WebSocket messages, 0.3 corrects a surface that was
   specified but never implemented, within `0.x`, instead of bumping the major.

3. **Amendments identify their target by id, and the API normalises the cursor.**
   `amendment.payload.targetId` is the UUIDv7 of the amended event and is
   authoritative when present; `targetSeq` remains a compatibility cursor. When
   `targetId` is present the API resolves the target by id and rewrites
   `targetSeq` to the target's real `seq` before storing, so an offline scorer
   that only knows its local sequence is never rejected for a stale cursor. A
   `targetId` that is unknown in the game or does not resolve to an event
   returns 400; a target that exists in another game returns 409; amending an
   amendment returns 400. The target must precede the amendment in `seq` order,
   envelope `revisionOf` must name an earlier event in the same game, and a
   `revisionOf` chain never cycles. `payload.replacement` accepts only `null`
   and is deprecated; to replace an event, append the corrected event with
   `revisionOf` set to the event it supersedes. A superseded or voided event is
   skipped by the fold, but its `seq` still counts.

4. **Batter destination on a ball in play is normative.**
   When `runnersAdvanced` has an entry with `from: "B"`, that entry is
   authoritative for the batter. When it does not, the code prefix derives the
   destination: `1B` or `S` followed by a digit to first, `2B` or `D` followed
   by a digit to second, `3B` or `T` followed by a digit to third, `HR` to home
   with a run, `E` and `FC` to first, and anything else leaves the batter out
   with no base. A derived home run scores, a derived base is occupied, and
   runners forced by the derived batter advance only when the producer lists
   them. `runsBattedIn` is informative; the fold counts runs from destinations.

5. **Outs and count have one reading.**
   Live `gameState.outs` is always 0..2; the third out is carried by
   `inning.end.payload.outs`, which is 1..3 and includes it. Only an explicit
   `inning.end` advances the half, clears bases and count, resets outs and
   switches the batting team; a fold never advances the half on a third out by
   itself. `pitch.payload.count` is the count before the pitch is applied and is
   informative; the fold derives balls and strikes from the call sequence and
   must not read the payload count. `pitchNo` is also informative. A `resolved`
   discrepancy now requires `resolution`.

6. **Lifecycle is explicit.**
   `game.suspend` sets `suspended` in place and keeps the half, count, bases and
   outs. `game.resume` is valid only when the current status is `suspended`.
   `game.end` with `completed`, `shortened` or `forfeit` is final; `suspended`,
   `rain`, `darkness` and `other` leave the game suspended and resumable, so the
   historical `rain` and `darkness` spellings do not mean final. `game.start`
   gains optional `home` and `away` team descriptors (`name`, optional
   `teamSeasonId`) and an optional `rules` profile; rosters remain outside the
   log.

7. **Private free text is annotated in the schema.**
   Every known free-text property, plus `actor.id`, carries
   `"x-olb-private": true`. Generated `PRIVATE_FIELDS` maps each known event
   type to the paths that must be redacted before an event leaves the league,
   relative to the event: `payload.text`, `payload.tags`,
   `payload.umpires[].name`, `actor.id` and the rest. `x-olb-private` is an
   annotation, not a validation keyword; an external Ajv instance must register
   it with `ajv.addKeyword(...)` or use the validators this package exports.

8. **Track validation and release hygiene are part of 0.3.**
   `track.samples[].t` has a minimum of 0 and must be strictly increasing;
   `quality` is required for `source: vision` and optional for `sim` and
   `import`; `fit.algorithm` is the preferred name and `fit.model` is a
   deprecated alias; only the `pitch` kind is in scope for v1 and the other
   kinds are reserved. Fixtures now cover `game.start`, `lineup.set`,
   `discrepancy`, `amendment`, `note`, an unknown event type, the three SSE
   frames and the new track constraints. The package ships a CHANGELOG,
   `CONTRACT_VERSION`, media-type constants and a pinned codegen toolchain; CI
   rebuilds generated output and fails on stale or untracked files.

9. **Media types and the `0.x` compatibility policy.**
   Events stay `olb.event/1` and tracks stay `olb.track/1`; realtime is
   `text/event-stream`. Every event-schema addition is optional, so a 0.2.0
   producer still validates. While the package is `0.x`, a minor release may
   correct a surface that was specified but never implemented by any consumer,
   and the CHANGELOG must name the replacement. That exception ends at `1.0.0`.
   Deprecation still requires two minor releases of notice and a migration note;
   removals and semantic changes still require a new major and a written
   migration path.

## Alternatives considered

- **Bump the event media type to `olb.event/2`.** Rejected: every event change
  is optional and valid 0.2.0 payloads still validate. A new major would force
  every consumer to change in order to gain nothing, and would break logs that
  are still readable.
- **Keep the WebSocket realtime schema as an aspirational target.** Rejected:
  no consumer implemented it, the API and viewer already speak SSE, and a
  schema for an unbuilt protocol overstates compatibility. If a WebSocket
  gateway is built later, it carries the same frames or gets its own ADR.
- **Map the scorer's local sequence to the server sequence client-side.** Rejected
  by decision D5 in the audit: interleaved events from another device or from
  the API make a local sequence ambiguous, and a correction would still target
  the wrong event. The event id is a stable identity; use it.

## Consequences

- Consumers pin contract v0.3.0 by tag or SHA in CI; the working-tree `file:`
  dependency remains a local-development convenience. The tag is cut with the
  release, not by this ADR.
- The fold changes for batter derivation (AUD-CON-04) and the resume guard
  (AUD-CON-08) land in Phase 3 with the shared domain. Until then the API and
  web folds can still behave differently from the normative text. AUD-CON-05
  and AUD-CON-06 need no fold change: the live outs cap and the derived count
  are already the implemented behaviour.
- The API enforces the amendment cross-event rules on append: a missing,
  cross-game, forward or amendment target is rejected instead of folded, and a
  stale client `targetSeq` is normalised from `targetId` rather than refused.
  The schema can only validate shape and the target UUID.
- Unknown event types survive storage and reads, but a consumer still on 0.2.0
  rejects them. Readers must upgrade before a producer starts writing new
  types, and a fold must count their `seq` without applying them.
- Realtime resume from a cursor is still unsupported. A reconnecting client
  gets a fresh snapshot and may miss deltas emitted while it was away; it keeps
  the polling fallback. ADR 0011's no-replay Pub/Sub behaviour is unchanged.
- Private fields are now derivable from the schema for known properties, which
  removes the hand-maintained list drift. Unknown payload fields and `actor.id`
  still need a schema-driven mask at the API boundary; AUD-PRIV-10 stays open
  until that consumer verification is done.
- `whitepaper §5.8` remains as the original WebSocket design text; this ADR
  records the implemented replacement. ADR 0010's SSE transport decision still
  stands, only its description of the realtime messages is superseded.

## Revisit triggers

- A client needs replay of missed deltas or a real resume cursor (`fromSeq`).
- A change would remove a field, change a field's type or make an optional field
  required; that needs a new major and a migration path.
- A second realtime transport is added, or a WebSocket gateway is built.
- Unknown event types need semantics beyond envelope preservation, such as
  ordering or validation rules.
- The package reaches `1.0.0`; the `0.x` correction exception ends and every
  further correction follows the major-version rules.
- A private free-text field is missed by `x-olb-private`, or a consumer still
  cannot redact unknown payload fields from the public projection.
