# AGENTS.md — olb-whitepaper

## Scope

This repository holds design documents, ADRs, the demo compose file, the
cross-repository acceptance suite and workspace documentation. There is no
runnable product code here; implementation lives in `../olb-api`,
`../olb-web` and `../olb-contract`. `../olb-scorer` is retired: it is kept at
tag `v0.1.0-legacy` for legacy draft export only and is not started by any
current profile.

The contract is consumed from a sibling `../olb-contract` checkout pinned by
annotated tag in CI (ADR 0019). The acceptance suite in `acceptance/` is the
cross-repository integration gate and is configured to run nightly and on
manual dispatch; `./demo.sh up` starts the demo compose.

## Documentation rules

- Hard-to-reverse decisions get an ADR in `docs/adr/`; do not rewrite a
  published ADR, supersede it. A status line and a dated status note may record
  a supersession or amendment without changing the decision text.
- The deployment profiles are `basic` and `scaled` in `../olb-api/deploy`,
  `demo` here (demo-only compose, ADR 0017), and reserved `vision`, `sim` and
  `monitoring`. Document unbuilt profiles as stated intention, never as
  shipped; the README profile table is the single source (ADR 0005, ADR 0018).
- Conventional Commits; sign-off (DCO), checked by CI for new commits.

## Language

Code, identifiers, comments, file and directory names, route segments, API paths, schema fields and
commit messages are English. Product/UI copy is Spanish.
Routes are English, kebab-case nouns: `/games/[id]/score`, `/teams/[slug]`,
`/games/[id]/verify`, `/new`. Never `/juego/[id]/anotar`, `/equipos/[slug]` or `/nuevo`.
Do not add Spanish redirects for old routes; update the links.
