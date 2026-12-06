# ADR 0019 — Contract distribution and CI: annotated tags, a sibling checkout and per-repository workflows

- **Status:** Accepted
- **Date:** 2026-12-05
- **Deciders:** project maintainer
- **Supersedes:** [ADR 0002](0002-repository-topology.md) in part (contract distribution, shared CI and `bootstrap.sh`)
- **Related:** [ADR 0004](0004-data-contract.md) (data contract and versioning), [ADR 0015](0015-shared-baseball-domain.md) (shared baseball domain), [audit 2026-12-04](../audit-2026-12-04.md) (AUD-DOC-05, AUD-OPS-02, AUD-OPS-11)

## Context

ADR 0002 designed the polyrepo around a contract published to **npm**
(`@olb/contract`) and **PyPI** (`olb-contract`), consumed through semver
ranges, with reusable GitHub workflows in this repository and a `bootstrap.sh`
that cloned the sibling repositories. That distribution model was never built.

What exists is a tag-based model. `olb-contract` generates the TypeScript and
Python surfaces and ships the conformance fixtures, and each release is an
annotated git tag (`v0.2.0`, `v0.3.0`, `v0.4.0`, with a release message). The
API and web declare `"@olb/contract": "file:../olb-contract"`; the lockfiles
record it as a linked package (`"link": true`), so `npm` exposes the sibling
working tree rather than a registry artifact. Both consumer CI workflows check
out `beny0102/olb-contract` at `ref: v0.4.0` and carry a comment that the ref
is bumped when the contract releases. Neither repository defines a reusable
workflow and this repository has no `bootstrap.sh`. The cross-repository
verification is the acceptance suite: `.github/workflows/acceptance.yml` runs
nightly and on dispatch against the `main` branch of the contract, API and web,
starts an ephemeral Postgres and both application servers, and runs the
Playwright suite.

The gap matters in two places. A local `file:` dependency resolves whatever is
in `../olb-contract`, including uncommitted changes, so local builds can differ
from CI (AUD-OPS-02 covers the CI side, which the tag pin closes). And a third
party or a Python consumer cannot install the contract from a package manager;
it must clone the repository and check out a tag.

## Decision

1. **Releases are annotated git tags.** A contract release is a version bump,
   a changelog entry and an annotated tag in `olb-contract`. The tag message
   states the release. The package version and the media type major
   (`olb.event/1`) remain the compatibility identifiers; no registry publish
   is part of the release.
2. **Consumers use a sibling checkout.** `"@olb/contract":
   "file:../olb-contract"` is the supported dependency form for the API, web
   and any workspace consumer. There is no npm or PyPI publication for now, no
   submodule and no vendored copy.
3. **CI pins every consumer to a release tag.** Each consumer workflow checks
   out the contract at the tag it builds against (`ref: v0.4.0` at the time of
   this ADR). Bumping the contract is an explicit commit that changes that ref
   plus the lockfile; CI never builds a consumer against an arbitrary contract
   head.
4. **Each repository owns its CI.** There are no shared reusable workflows and
   no `bootstrap.sh`. Each workflow declares its own checkout, runtime, cache
   and test commands, and each repository documents its own setup. Repository
   CI also enforces the contribution rules in `AGENTS.md`, including DCO
   sign-off, in a workflow owned by that repository.
5. **The acceptance suite is the cross-repository gate.** The scheduled
   workflow in this repository is the only place where the latest contract,
   API and web are exercised together. It runs against `main`, not against the
   tag a consumer pins: consumer CI proves that the pinned tag builds, and the
   acceptance suite proves that the current heads integrate.
6. **No registry, no shared pipeline until a consumer needs one.** A registry
   package, version ranges, provenance and release automation are deferred
   together, because publishing only one of them recreates the drift this
   decision avoids.

## Consequences

- A release is a tag plus one reviewed bump per consumer. There are no registry
  credentials, tokens or publish steps to manage, and a contract change is
  visible as a normal commit in each consumer.
- Consumers cannot express a compatible range. Every upgrade is explicit, and
  a missed bump leaves a consumer on an older contract until its CI or the
  acceptance suite fails.
- The local `file:` dependency follows the working tree, so a dirty
  `../olb-contract` changes local builds. Developers must keep the sibling
  checkout at the intended commit when reproducing CI; the tag pin only
  protects CI.
- A third party that wants to build against the contract must clone
  `olb-contract` and check out a tag. Python consumers have no installable
  distribution at all beyond the source checkout.
- The acceptance suite covers the current heads. A consumer pinned to an older
  tag is covered by its own tests; the nightly run does not test old pins.
- Three repositories repeat the same checkout and setup steps. At this size the
  duplication is smaller than the coupling and permissions that shared
  workflows would add.
- Tags are immutable by convention, not by tooling. Moving or deleting one
  breaks the pin silently; the history remains the only provenance.
- Historical commits without sign-off are not rewritten: 19 in this repository
  and 6 in `olb-contract` predate the DCO check. The check applies to new
  ranges only.

## Alternatives considered

- **Publish to npm and PyPI now.** Rejected for now: there is no external
  consumer, and the release would add registry accounts, tokens and publish
  automation before the package has a stable API. Annotated tags already give
  the consumers a reproducible reference.
- **Git submodule for the contract.** Rejected: a submodule pins one commit for
  the whole checkout, has a detached-HEAD workflow and does not let two
  consumers in one workspace pin different tags. ADR 0002 rejected submodules
  for the same reason.
- **Vendor the generated types and fixtures into each consumer.** Rejected:
  it duplicates the schema and the fixtures and makes drift invisible until a
  runtime failure.
- **Shared reusable workflows in `olb`.** Rejected: three small workflows do
  not justify a cross-repository contract, and a change in the shared workflow
  would affect repositories that did not ask for it.
- **`bootstrap.sh` that clones the siblings.** Rejected: it would duplicate the
  clone instructions each repository already documents, and the demo has
  `demo.sh` for its own setup. A contributor only needs the repositories they
  are touching.

## Revisit triggers

- A third-party consumer needs the contract without a git clone, or a Python
  consumer needs a package-manager install.
- The number of consumers grows enough that repeated bump commits or workflow
  duplication dominate the release work.
- A tag is moved or deleted, or an incident traces back to version skew that
  the current pin and acceptance checks did not catch.
- Release automation (changelog, tag signing, provenance) becomes worth the
  registry accounts it would require.
