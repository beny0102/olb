# AGENTS.md — OLB workspace

This directory holds the Open League Baseball repositories side by side. It is
workspace documentation, not a git repository.

## Repositories

| Path | Responsibility |
| --- | --- |
| `olb-api/` | League API and event log (NestJS, Postgres) |
| `olb-web/` | Public viewer, league pages, admin console and offline scorer at `/score` (Next.js) |
| `olb-scorer/` | Retired scorekeeper; frozen at tag `v0.1.0-legacy` for legacy draft export only |
| `olb-contract/` | Canonical event schema and codegen |
| `olb-whitepaper/` | Whitepaper, ADRs, compose profiles |
| `olb-sim/`, `olb-vision/` | Scaffolded Phase 0 repositories |

Read each repository's `AGENTS.md` before changing it:
`olb-api/AGENTS.md`, `olb-web/AGENTS.md`, `olb-scorer/AGENTS.md`,
`olb-whitepaper/AGENTS.md`.

## Language

Code, identifiers, comments, file and directory names, route segments, API paths, schema fields and
commit messages are English. Product/UI copy is Spanish.
Routes are English, kebab-case nouns: `/games/[id]/score`, `/teams/[slug]`,
`/games/[id]/verify`, `/new`. Never `/juego/[id]/anotar`, `/equipos/[slug]` or `/nuevo`.
Do not add Spanish redirects for old routes; update the links.
