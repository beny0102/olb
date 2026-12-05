# ADR 0015 — Shared baseball domain

- **Status:** Accepted
- **Date:** 2026-12-05
- **Deciders:** project maintainer
- **Supersedes:** none
- **Related:** [ADR 0002](0002-repository-topology.md) (repository topology), [ADR 0004](0004-data-contract.md) (data contract and versioning), [ADR 0007](0007-client-event-ids-and-revisions.md) (client event ids and revisions), [ADR 0013](0013-personal-data-in-the-event-log.md) (personal data in the event log), [ADR 0014](0014-contract-0-3.md) (contract 0.3), [audit 2026-12-04](../audit-2026-12-04.md) (AUD-DOM-01 to AUD-DOM-13, AUD-CON-04, AUD-CON-07 to AUD-CON-09)

## Context

Baseball rules were implemented four times: in the API fold, the web scorer
fold, the web demo fold and the retired `olb-scorer`. More than 1,500 lines
were exact copies (AUD-DOM-06), and the copies disagreed on the current batter
(AUD-DOM-01), the linescore (AUD-DOM-07), finish eligibility (AUD-DOM-04) and
season stats (AUD-DOM-05). They also disagreed on the box score (AUD-DOM-09,
AUD-DOM-10), unknown event types (AUD-DOM-11), revision and amendment chains
(AUD-DOM-08), the demo's handling of `shortened`, `runner` and `interference`
(AUD-DOM-12), and the web app's hand-written projection types (AUD-DOM-13).

Contract 0.3 made the ambiguous semantics normative: batter destination
(AUD-CON-04), rules in `game.start` (AUD-CON-07), game lifecycle (AUD-CON-08)
and lineup length (AUD-CON-09). It did not provide an implementation. Each
consumer still had to encode the same rules, and a fixture can only show that
two folds agreed on the games it contains.

Owner decision D3 put the shared implementation in the contract package as a
subpath, with golden game fixtures as the cross-repo correctness test, rather
than creating a separate package.

## Decision

1. **One domain, shipped with the contract.**
   The baseball rules live in `@olb/contract/domain`, a subpath of the
   contract package. The sources are in `domain/src/` and compile to
   `dist/domain/` as ESM plus declarations, committed like the generated
   contract output. The code is pure TypeScript: no runtime dependency beyond
   the package's own types and no Node or DOM API, so the NestJS API on Node
   ESM and the Next.js scorer in a browser bundle run the same implementation.
   The package releases it as 0.4.0; the wire contract does not change.

2. **The domain covers every derived baseball result.**
   `appliedEvents` resolves the log, `foldGame` produces the contract
   `GameState`, `rulesFor` reads the effective rules from `game.start`,
   `finishEligibility` and `finishError` decide whether a result can close,
   `linescore` produces the inning line, `boxScore` and `seasonStats` produce
   the statistical views, `standings` produces the league table, and
   `countPlateAppearances`, `currentBatter`, `outsAdded`, `nextPitchNumber`
   and `undoTargets` serve the scorer. The API, viewer and scorer do not
   reimplement any of these.

3. **Golden fixtures are the conformance test.**
   `fixtures/games/` holds two complete synthetic event logs from the pilot
   and the edge cases: 9 to 12 player lineups, derived batter destinations,
   home runs with and without advances, forced runs, runner scores, amendment
   chains, inconsistent payloads, walk-offs, extra innings, shortened and
   mercy results, forfeits, suspension/resume and unknown event types. Every
   consumer runs the same suite against the compiled `dist/domain/`.
   Agreement on these games is a test result, not a claim (ADR 0002).

4. **The API validates result-bearing events on append.**
   The API calls `validateEvent(state, event)` before appending `inning.end`,
   `game.end` and `game.resume`. The same function is available to the
   scorer, so a payload that contradicts the projection is rejected before it
   enters the log instead of being folded into a second version of the game.
   `validateInningEnd` checks the payload against inning, half, counted runs
   and outs; `validateGameEnd` checks the non-forfeit final score against the
   plays; `validateEvent` rejects `game.resume` unless the game is suspended.

5. **The domain owns semantics; consumers own presentation.**
   The domain decides state, rules, finishes and statistics. Consumers own
   labels, i18n, privacy, redaction and presentation. The domain never reads
   free text, so ADR 0013's redaction and private projection cannot change a
   score.

6. **The batter rotates through the whole lineup.**
   `plateAppearances[side]` advances after every completed plate appearance,
   and the current batter is `plateAppearances[side] % battingOrder.length`.
   The lineup length is the length of the lineup, 9 to 12; no consumer
   reimplements a fixed modulo nine (AUD-DOM-01, AUD-CON-09).

7. **The batter destination follows the code when advances omit it.**
   When `runnersAdvanced` has an entry with `from: "B"`, that entry is
   authoritative for the batter. Otherwise the code prefix decides: `1B` or
   `S` followed by a digit to first, `2B` or `D` followed by a digit to
   second, `3B` or `T` followed by a digit to third, `HR` to home with a run,
   `E` and `FC` to first, and anything else leaves the batter out with no
   base. A derived home run scores, a derived base is occupied, and runners
   forced by the derived batter advance only when the producer lists them.
   `runsBattedIn` is informative; the fold counts runs from destinations
   (AUD-CON-04).

8. **`inning.end` is the source of truth for the half.**
   Only an explicit `inning.end` advances the half; the fold never advances on
   a third out by itself. The payload must agree with the projection:
   `inning` and `half` must match the current state, `runsScored` must equal
   the runs the fold counted in the half, and `outs` must be an integer from 0
   to 3 and not below the outs already recorded. Live `GameState.outs` stays
   0..2; the third out is carried by `inning.end`. The fold records the runs
   it counted, so a valid but inconsistent payload cannot split the state from
   the linescore (AUD-DOM-02).

9. **The score comes from the plays, except a forfeit.**
   For every `game.end` reason except `forfeit`, the final score is derived
   from the plays and `finalScore` must match it. A `forfeit` carries the
   official awarded score and is allowed to differ. `validateGameEnd`
   enforces this, and the state, linescore and box score read the same plays
   (AUD-DOM-03).

10. **Resume is valid only from suspended.**
    `game.suspend` sets `suspended` in place and keeps the half, count, bases
    and outs. `game.resume` is valid only when the current status is
    `suspended`; the fold ignores it otherwise and `validateEvent` rejects it
    before append. `completed`, `shortened` and `forfeit` are final;
    `suspended`, `rain`, `darkness` and `other` leave the game resumable
    (AUD-CON-08).

11. **Finish rules use the configured profile.**
    `rulesFor(events)` reads `game.start.payload.rules` and fills the
    defaults: nine innings, no mercy, extra innings on, a five-inning minimum
    and ties disallowed. Configured innings, mercy threshold and first inning,
    inning limit, placed runner, DH and pitch limit are kept.
    `finishEligibility` and `finishError` decide `completed` and `shortened`
    for regulation, walk-off, extra innings, the minimum innings, mercy and
    configured ties. A seven-inning competition is judged against seven, not
    nine (AUD-DOM-04, AUD-CON-07).

12. **Revisions and amendments resolve newest first.**
    `appliedEvents` uses `targetId` as authoritative and `targetSeq` as the
    fallback. A revision suppresses its target only while the revision itself
    is not voided; a void amendment suppresses only while the amendment is not
    voided or superseded; with a chain `A <- B <- C` only `C` applies; the
    latest non-voided revision of a target wins; only earlier entries can be
    suppressed, so a later event never hides an earlier one. A missing or
    cross-game target is ignored by the fold and rejected by the writer
    (AUD-DOM-08, ADR 0007).

13. **The remaining projections share one derivation.**
    `linescore` is one derivation over applied events used by the state, box
    score and viewer, and it pads closed innings to regulation. `seasonStats`
    aggregates the per-game box lines, so automatic home runs, forced runs,
    `runner` scores and intentional walks at any count are credited
    consistently, and a pitcher appears without a `pitch` event. `standings`
    keeps terminal games only, uses the official score for a forfeit, and
    counts runs but no W/L for a tie. Unknown event types are skipped by the
    fold and counted in `ignoredEvents` (AUD-DOM-05, AUD-DOM-07, AUD-DOM-11).

14. **The box score is explicitly unofficial.**
    `boxScore` does not compute earned runs, fielding averages or W/L/S
    decisions, and team errors are a play-by-play total, not a fielding line.
    Players are keyed by id and appear even without a roster name. Consumers
    must label it as unofficial rather than present it as an official
    scorecard (AUD-DOM-09, AUD-DOM-10).

15. **Python gets no port.**
    The Python package remains the schema and validation surface. A second
    projection implementation would recreate the divergence this ADR removes;
    a future Python consumer calls the API or ports the golden fixtures with
    identical semantics.

## Alternatives considered

- **A separate `olb-domain` repository.** Rejected: it adds a release artifact
  that must stay in lockstep with the contract for no independent benefit. D3
  put the domain in the contract subpath and left a separate package for a
  later need.
- **Keep two implementations and share only fixtures.** Rejected: fixtures
  prove agreement on the games they contain; the first untested play or rule
  change reintroduces divergence, which is the problem AUD-DOM-06 records.
- **A server-only domain with the scorer calling the API.** Rejected: the
  scorer must fold, finish and undo offline. A network dependency during a
  game is the failure mode the offline scorer exists to avoid.

## Consequences

- `olb-api` and `olb-web` pin contract v0.4.0 in CI; the working-tree `file:`
  dependency remains a local-development convenience. The tag is cut with the
  release, not by this ADR.
- Users see corrected behaviour: the current batter advances, a configured
  seven-inning or mercy game can close as completed at its own regulation, and
  a non-forfeit final score must match the plays.
- Append validation is stricter. The API rejects an inconsistent `inning.end`,
  `game.end` or `game.resume` with 400 using the domain's `validateEvent`; the
  web runs the same validation before persisting locally. A scorer built
  before 0.4.0 with a cached old payload can receive a 400 until it upgrades.
- The API and web adopted the package and deleted their folds, including the
  demo fold. The API removed 858 net lines under `src/` and the web removed
  729; the Phase 3 exit criterion is met, with both consumers pinned to
  0.4.0.
- The public `/boxscore` keeps its shape through an API adapter that supplies
  labels, jerseys and position labels; a player without roster identity gets a
  safe label.
- The domain does not detect batting out of order. The scaled pilot's
  synthetic generator batted out of order, and the domain still counts plate
  appearances by lineup slot. Detecting it needs explicit lineup-turn state,
  not a fold side effect.
- Domain changes now require a contract release; consumers upgrade on the
  contract cadence and cannot patch the domain independently in the API or
  web.
- Python consumers have no port: they call the API or port the golden fixtures
  with identical semantics.
- The box score stays unofficial; earned runs, fielding averages and W/L/S
  decisions remain out of scope.

## Revisit triggers

- A Python, Godot or other non-TypeScript consumer needs the projections.
- Batting out of order, official earned runs, fielding or W/L/S decisions
  become product requirements.
- A rule cannot be expressed in the `game.start` rules profile.
- Domain changes become frequent enough that the contract release train blocks
  consumer work.
- The package reaches `1.0.0` and the compatibility rules tighten.
