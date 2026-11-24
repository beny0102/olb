# Rollback drill — 2026-11-23 (local)

Scope: BL-06. Rehearse the documented code rollback from current `main` to the
last pushed release candidate without touching the primary database.

## Procedure exercised

1. Created git worktrees from tags: contract `v0.2.0`, API `v0.1.0-rc.3`, web
   `v0.1.0-rc.3`.
2. Installed dependencies and built the old tree with the current contract
   package.
3. Created disposable database `olb_rollback` and let the **current** API apply
   migrations `001_league_domain`, `002_auth`, `003_player_privacy` and seed the
   league fixture.
4. Started rc.3 API on `3801` and rc.3 web on `3800` against that database with
   `SEED=0`.
5. Checked `/`, `/score`, `/stats`, `/setup`, a seeded league game page and the
   API game read: all `200`.
6. Created a new game through the rc.3 API, started it, appended one `note`
   event, and read the folded state: game live, `lastSeq 1`.
7. Opened the rc.3 viewer for the new game: page `200`, both team names in the
   HTML.
8. Stopped both processes, removed the three worktrees, dropped `olb_rollback`
   and deleted the temporary worktree root.

## Result

The previous release candidate builds and runs against a database already
migrated by the current code, and can still create, start, score and display a
game. This is the expected forward-compatible path: migrations are append-only
and the event log is the source of truth.

## What was not done

- No schema downgrade: migration `003_player_privacy` was not reverted. The
  release procedure does not support downgrading the schema; rollback is code
  only.
- No destructive restore. `restore.sh` requires `--force` and is reserved for
  data loss, not a code rollback.
- No production cutover and no real league traffic. This is a disposable
  database on the same host.

## Rollback command shape

```sh
# stop the stack
./deploy/down.sh

# in olb-api and olb-web, check out the previous release tag
git checkout v0.1.0-rc.3

# rebuild and start without reseeding
SEED=0 ./deploy/up.sh
```

Do not restore a dump for a code-only rollback. A revert that changes event
semantics needs a new contract/ADR, not a database rollback.
