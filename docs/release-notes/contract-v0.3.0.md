# olb-contract v0.3.0

**Repository:** `olb-contract`
**Tag:** `v0.3.0`
**Commit:** `7fd659afd921ae764480d5f25be8da1ae70e8eef`
**Tagged:** 2026-12-05
**Contract version:** 0.3.0; wire media types remain `olb.event/1` and
`olb.track/1`
**Migrations:** not applicable to this repository

## Summary

Contract 0.3 makes the advertised compatibility surface real: unknown event
types are accepted, stored, preserved and skipped by the fold instead of failing
validation. It defines the Server-Sent Events frames the API emits
(`snapshot`, `state`, `heartbeat`), makes `amendment.payload.targetId`
authoritative with `targetSeq` as a normalised cursor, adds `x-olb-private`
annotations and generated `PRIVATE_FIELDS`, and makes ball-in-play, out,
pitch-count and game-lifecycle semantics normative. The detailed list is in
[`CHANGELOG.md`](https://github.com/beny0102/olb-contract/blob/v0.3.0/CHANGELOG.md) under `0.3.0`.

## Compatibility

- Wire media types do not change. Every event-schema addition is optional, so a
  0.2.0 producer still validates.
- The never-implemented WebSocket `subscribe`, `ping`, `event` and `bye`
  messages are removed in favour of SSE. No consumer implemented them.
- `amendment.payload.replacement` accepts only `null`; `fit.model` is
  deprecated in favour of `fit.algorithm`, which wins when both are present.

## Verification

Recorded in [`workspace/STATUS.md`](../../workspace/STATUS.md)
under the Phase 2 verification: TypeScript 46/46 tests, Python 41 passed and
generated output clean. The tag was created after that verification; no remote
CI run is recorded for the tag in the workspace status.

## Rollback

Previous tag: `v0.2.0`. Consumers roll back by re-pinning the sibling checkout
and reinstalling; there is no database migration in this repository.

## Manual

A release manager pushes the annotated tag. Consumers pin the tag in CI and use
a `file:../olb-contract` dependency; the package is not published to npm or
PyPI.
