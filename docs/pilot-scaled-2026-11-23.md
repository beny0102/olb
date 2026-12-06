# Scaled-stack pilot — 2026-11-23

> **Errata / status as of 2026-12-05**
> The recorded results below are unchanged. The "phone" was a redroid Android 14
> emulator (1080×2340) in WebView Browser Tester, not a physical handset, and
> "offline" was Chrome DevTools Protocol network emulation, not airplane mode.
> The P-12 code-rollback half was covered later that day by the
> [rollback drill](rollback-drill-2026-11-23.md). The scaled package is now
> canonical in `olb-api/deploy` under [ADR 0018](adr/0018-canonical-self-hosted-deployment.md),
> with authenticated Redis; the compose file in this report was an earlier
> revision.

**Result:** passes with reservations.
**Scope:** Phase 1 exit path repeated on the two-replica package with synthetic
data. No real league, no real PII and no production deployment.

## Environment

| Item | Value |
| --- | --- |
| Date | 2026-11-23 |
| API | `olb-api` `169af74` plus the multi-replica, SSE-budget and i18n working tree |
| Web | `olb-web` `cb8b4ab` plus the i18n working tree |
| Database | disposable `olb`, container `olb-scaled-db-1` |
| Stack | `docker-compose.scaled.yml`: Postgres 16, Redis 7, two API replicas, web, Caddy |
| Gateway | `http://127.0.0.1:8080` |
| Phone | Android 14 (redroid), 1080×2340, WebView Browser Tester |
| Second screen | desktop browser, public viewer, no session |
| Network | `adb reverse tcp:8080`; offline via CDP `Network.emulateNetworkConditions` |
| Game | `0192f3d0-0000-7000-8000-000000000201`, Tiburones at Faros |

No cameras, video or measured pitch data were used.

## Result by criterion

| ID | Result | Evidence |
| --- | --- | --- |
| P-01 | Pass | Both API replicas, Redis, web and gateway healthy; `/api/health` returned `storage:"postgres"` and `realtime:{mode:"redis",connected:true}`. |
| P-02 | Pass | Public roster exposed `#2`, empty `firstName`/`lastName` and `namePublic:false`. |
| P-03 | Pass | Consent with guardian `Tutor Escalado` published `Alejandro Aguilar`; revocation returned `{namePublic:false,revoked:1}` and masked the name again. |
| P-04 | Pass | The Tiburones scorer on Android listed and prepared league game 201. |
| P-05 | Pass | Both lineups and the starting pitcher were loaded; `GET /state` reported the game live. |
| P-06 | Pass with reservation | 12 outs were scored with the network disabled and the local queue preserved them; the remaining 42 outs were scored online after reconnect. The full nine innings were not scored offline in this run. |
| P-07 | Pass | 132 events, 132 distinct ids and 132 distinct `seq`; `lastSeq` 131. |
| P-08 | Pass with reservation | The second screen showed the live game while scoring (first observed at `SEQ 4`, five events). The final state was checked after reload at `SEQ 131`; an automatic live-to-final transition was not recorded. |
| P-09 | Pass | API-level substitution at `seq 3` changed the batter, and amendment at `seq 5` voided the `seq 4` pitch; folded count returned to 0 balls. Game `01a20c11-62e0-7bdf-b53d-b18509c57008`. |
| P-10 | Pass | Game 201 final 1–0; box score had nine batting lines and one pitching line per side; `/state`, `/boxscore`, `/standings` and `/leaders` returned 200 and matched the fold. |
| P-11 | Pass | Bundle of one game and 132 plays (144,871 bytes) imported into a cleared profile as 1 game, 132 plays, 0 skipped. |
| P-12 | Pass | 43,882-byte dump restored into a clean database with 8 games, 72 players, 132 events and 3 migrations; code rollback to rc.3 was covered by the separate drill. |

## Scoring evidence

- One home run by Tiburones in the first inning; Faros did not score.
- 54 outs recorded: 12 offline, 42 online.
- 1–0 final, nine-inning linescore: away `[1,0,0,0,0,0,0,0,0]`,
  home `[0,0,0,0,0,0,0,0,0]`.
- Local badge ended at `AL DÍA · 132 EVENTOS`; the final event synchronized
  after the game was closed.
- Viewer showed `#2` as the home-run batter, not the player's full name.
- The language selector changed the Android scorer from Spanish to English and
  back; `<html lang>` followed `en`/`es` without a URL change.

## Privacy evidence

Public roster before consent:

```text
namePublic: false
displayName: "#2"
firstName: ""
lastName: ""
```

After a guardian consent recorded by the organization admin:

```text
namePublic: true
displayName: "Alejandro Aguilar"
```

After revocation:

```text
namePublic: false
displayName: "#2"
revoked: 1
```

The revoked row remains as an audit record; the public projection does not
expose it.

## Artifacts

- Bundle: `/tmp/opencode/olb-scaled-local-games.json`, 144,871 bytes, SHA-256
  `5d9cba611029807d36354f776b93d76b247d4f7f5fd8818f2410b51d8d83f418`.
- Backup: `olb-api/deploy/backups/olb-20261124-053624.dump`, 43,882 bytes,
  SHA-256 `05db7ad44c2bb02a184b493d69f0900fcf0c643885bc9b8a9598969c57a441e6`.
- Phone screenshot: `/tmp/opencode/pilot-scaled-final.png` (not versioned).

## Reservations

- The offline segment covered 12 of 54 outs; the basic-package pilot already
  covered a 56-out offline game.
- P-08's final transition was not observed without a reload.
- P-09 was exercised through the API and fold, not through the scorer UI.
- No real-league sign-off, native-speaker copy review or video test was done.
- Video retention remains BL-08; self-service consent remains out of scope.

## Decision

The scaled package can serve the Phase 1 flow: both replicas share SSE and the
login budget, the viewer follows the game through the gateway, privacy masking
survives the public path, and backup/restore is repeatable. The reservations
above are operational coverage gaps, not blockers for the synthetic phase.
