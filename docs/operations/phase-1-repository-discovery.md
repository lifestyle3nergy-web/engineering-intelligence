# Phase 1 — Read-only repository discovery and inventory reconciliation

**Status:** Prepared for review; workflow is manual-only and not activated automatically.  
**Canonical owner:** `lifestyle3nergy-web/engineering-intelligence`  
**Execution boundary:** Read-only GitHub API access; no repository writes.

## Purpose

Establish a reproducible inventory baseline for repositories owned by the configured GitHub account. Record public repository identities, default branches and exact default-branch commit SHAs, then compare the public inventory with the existing committed public baseline.

The GitHub owner is currently represented by GitHub as a user account. Discovery therefore uses the authenticated user's owned-repository endpoint and filters records to the exact owner login. Do not substitute an organisation endpoint without verifying the owner type.

## Scope

- Enumerate all pages from `user/repos?per_page=100&affiliation=owner&type=all`.
- Verify unique repository IDs.
- Include only records explicitly classified as public in public output.
- Resolve the default-branch commit SHA for every public repository.
- Compare current public identities with `registry/repositories/repository-inventory.json`.
- Record added and no-longer-returned public identities.
- Preserve the existing committed registry as the comparison baseline.
- Never write restricted repository names, IDs, node IDs, branches, SHAs or counts to public output, logs or artifacts.

## Restricted inventory boundary

The existing protected-inventory contract in `governance/private-inventory-storage-contract.md` remains authoritative.

Phase 1 does not create or assume a protected external storage service. Restricted metadata is excluded and the restricted scope is marked `HELD`. The overall assessment therefore remains `HELD`, even when the public inventory is complete.

Complete private inventory reconciliation requires a separately approved encrypted, access-controlled external store. Do not use a GitHub Actions artifact, cache, public repository, PR, issue or build log for restricted inventory.

## Credential requirements

Configure the repository Actions secret:

`REPOSITORY_INVENTORY_READ_TOKEN`

The credential must have read-only access to repository metadata and contents for all repositories intended to be inventoried. It must not have write, administration, workflow, branch, pull-request or deployment permissions.

The workflow fails closed if the credential is absent. Never print the token or diagnostic output that could expose restricted metadata.

## Execution

The workflow is deliberately `workflow_dispatch` only. It is not scheduled until a human verifies the token scope, output privacy and first-run evidence.

The workflow runs unit tests, enumerates repositories, verifies public default-branch SHAs and uploads only public inventory and reconciliation JSON as a 14-day artifact.

## Output

- `public-repository-inventory.json`: explicitly public repositories only.
- `phase1-reconciliation-report.json`: public baseline comparison and coverage states.

The report distinguishes public-scope PASS from restricted-scope HELD. It does not claim organisation-wide completion.

## Acceptance

1. Pagination completes without duplicate repository IDs.
2. Every public record has a valid default branch and exact 40-character HEAD SHA.
3. Public output contains only records with `private=false`.
4. Restricted metadata does not appear in output, logs or artifacts.
5. Public additions and removals are calculated by stable repository ID.
6. Existing inventory files and ADR records are not overwritten.
7. The report records evidence time, source endpoint and API budget.
8. Restricted coverage remains HELD until protected external storage is separately approved.
9. No GitHub write operation is performed by the workflow.

## Non-goals

Phase 1 does not inspect workflow failures, security alerts, dependency upgrades, rulesets, branch protections or repository source contents beyond default-branch SHA resolution. Those belong to later assessment phases.
