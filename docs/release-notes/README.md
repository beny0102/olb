# Release notes

Canonical release notes for all Open League Baseball repositories live here.
They are written before the tag where possible, or reconstructed from the
`CHANGELOG` for an existing component tag, committed with the release
procedure, and copied into the corresponding GitHub release body.

## Naming

| Repository | Tag | Note |
| --- | --- | --- |
| `olb-contract` | `v0.3.0` | `contract-v0.3.0.md` |
| `olb-contract` | `v0.4.0` | `contract-v0.4.0.md` |
| `olb-api` + `olb-web` | `v0.1.0-rc.4` | [v0.1.0-rc.4.md](v0.1.0-rc.4.md) |
| Final release | `v0.1.0` | `v0.1.0.md` |

Standalone component tags use `<repository>-<tag>.md`, as the contract notes
do. A coordinated candidate that tags API and web together uses the shared tag
name, `v0.1.0-rc.N.md`, with one note for the pair. `rc.N` increases per
candidate. A final release reuses the last candidate's content under the final
tag; an existing tag is never moved or retagged.

## Required content

Each note states:

- the repository and tag, with the full commit SHA;
- the contract version and the migration range included;
- verification evidence available at tag time: the CI run or local suites,
  acceptance 12/12 for a coordinated API/web release, and the reviewed audit
  register where in scope;
- compatibility and breaking changes, or "none";
- known limits that affect the release;
- the previous tag to roll back to;
- what remains manual (see [the release procedure](../release-phase-1.md)).

The annotated tag message is a one-line summary. The release note is the long
form; do not duplicate the body in both places.
