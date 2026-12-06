# AGENTS.md — OLB workspace

This directory holds the Open League Baseball repositories side by side. It is
workspace documentation, not a git repository.

## Repositories

| Path | Responsibility |
| --- | --- |
| `olb-api/` | League API and event log (NestJS, Postgres) |
| `olb-web/` | Public viewer, league pages, admin console and offline scorer at `/score` (Next.js) |
| `olb-scorer/` | Retired scorekeeper; frozen at tag `v0.1.0-legacy` for legacy draft export only |
| `olb-contract/` | Canonical event schema and codegen (released as annotated tags) |
| `olb-whitepaper/` | Whitepaper, ADRs, demo compose and cross-repository acceptance suite |
| `olb-sim/`, `olb-vision/` | Scaffolded Phase 0 repositories |

Development ports: web 3000, API 3001. The demo compose uses 3100/3101 so it
does not collide with a local dev server. The retired standalone scorer used
3002; no current profile starts it. The contract is consumed from a sibling
`olb-contract` checkout pinned by tag in CI (ADR 0019).

Read each repository's `AGENTS.md` before changing it:
`olb-api/AGENTS.md`, `olb-web/AGENTS.md`, `olb-scorer/AGENTS.md`,
`olb-whitepaper/AGENTS.md`.

## Language

Code, identifiers, comments, file and directory names, route segments, API paths, schema fields and
commit messages are English. Product/UI copy is Spanish.
Routes are English, kebab-case nouns: `/games/[id]/score`, `/teams/[slug]`,
`/games/[id]/verify`, `/new`. Never `/juego/[id]/anotar`, `/equipos/[slug]` or `/nuevo`.
Do not add Spanish redirects for old routes; update the links.
