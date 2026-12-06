# olb-contract v0.4.0

**Repository:** `olb-contract`
**Tag:** `v0.4.0`
**Commit:** `6e2258ea93831c3047d9790c3eb9f1c0e1421990`
**Tagged:** 2026-12-05
**Contract version:** 0.4.0; wire media types remain `olb.event/1` and
`olb.track/1`
**Migrations:** not applicable to this repository

## Summary

Contract 0.4 adds `@olb/contract/domain`, a pure-TypeScript implementation of
the state fold, linescore, box score, season stats, standings, rules and finish
rules, shared by the API and web scorer. It adds golden game fixtures with two
real event logs and edge cases, and fixes batting rotation, missing batter
destinations, inning and game-end validation, revision/amendment resolution,
finish eligibility, season-stat aggregation, linescore derivation and unknown
event accounting. The detailed list is in
[`CHANGELOG.md`](https://github.com/beny0102/olb-contract/blob/v0.4.0/CHANGELOG.md)
under `0.4.0`.

## Compatibility

- The wire contract does not change: events stay `olb.event/1`, tracks stay
  `olb.track/1`, and the schemas are untouched. The minor bump is for the new
  subpath export.
- The domain preserves the API `GameState` field set and adds
  `plateAppearances`, `runsThisHalf`, `ignoredEvents` and `linescore`.
- Python gets no domain port; its package remains the schema and validation
  surface.

## Verification

Recorded in [`workspace/STATUS.md`](../../workspace/STATUS.md) under the Phase 3
verification: 96/96 contract tests including 28 golden games, Python 41 passed,
and generated and `dist/` output fresh. API and web adopt the domain on their
`hardening/fase-3` branches. The tag was created after that verification; no
remote CI run is recorded for the tag in the workspace status.

## Rollback

Previous tag: `v0.3.0`. Consumers roll back by re-pinning the sibling checkout
and reinstalling; there is no database migration in this repository.

## Known limits

- API and web local copies remain adoption debt until the Phase 3 branches are
  merged.
- `boxScore` is explicitly unofficial: earned runs, fielding averages and
  W/L/S decisions are out of scope.

## Manual

A release manager pushes the annotated tag. Consumers pin the tag in CI and use
a `file:../olb-contract` dependency; the package is not published to npm or
PyPI.
