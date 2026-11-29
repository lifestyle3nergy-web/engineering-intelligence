# Engineering Intelligence Forms and Playbooks

**Status:** Proposed operational intake standard. This document does not grant admission, capability, merge, deployment, or persistence authority.

## Purpose

Forms are structured evidence-intake interfaces for the Engineering Intelligence playbooks. A form submission creates a staged record; it does not write directly to a production database or make a governance decision.

## Required lifecycle

`DRAFT → SUBMITTED → VALIDATED → REVIEWED → AUTHORIZED → PUBLISHED`

A record may instead enter `HELD`, `REJECTED`, `SUPERSEDED`, or `RETIRED`. A transition must retain its actor, timestamp, reason, and evidence reference. `APPROVED` is a review result; it is not equivalent to `AUTHORIZED` or `PUBLISHED`.

## Form catalogue

| Form ID | Purpose | Target registry |
|---|---|---|
| `repository-intake` | Identify a repository, default branch, visibility, provenance, and lifecycle | `repository-inventory` |
| `ownership` | Record accountable owner, steward, reviewer, and escalation route | `ownership` |
| `security-profile` | Record observed security controls and explicit unknowns | `security-posture` |
| `vulnerability-intake` | Capture advisory, affected component, severity source, and exposure evidence | `vulnerability` |
| `secret-remediation` | Track a suspected or confirmed secret exposure without storing secret material | `remediation` |
| `artifact-provenance` | Record artifact identity, source revision, build, and provenance | `artifacts` |
| `evidence-review` | Review evidence class, provenance, freshness, and integrity | `evidence` |
| `architecture-change` | Propose a decision and link its ADR allocation | `adr` |
| `operational-review` | Record service state, incidents, measures, and follow-up | `services` |

The form definitions and their registry mappings are maintained in [the form manifest](../../registry/forms/manifest.json). The registry authority and write boundaries are listed in [the registry catalogue](../../registry/catalogue.json).

## Submission contract

Every submission must carry:

- stable `record_id` and `idempotency_key`;
- form ID and schema version;
- target registry and record type;
- submitter and accountable owner, where known;
- evidence references with source, capture time, evidence class, and integrity digest where available;
- explicit unknowns and limitations;
- lifecycle state and authorization state;
- reviewer decision and reason when reviewed;
- timestamps for creation and last update.

Do not put credentials, API tokens, private keys, session cookies, or raw secret values in form fields, logs, evidence attachments, or registries. Record a secret's location and rotation/remediation status using a non-sensitive reference only.

## Validation and persistence boundary

1. Validate the submitted record against the versioned JSON Schema.
2. Reject malformed identifiers, unsupported states, unbounded fields, and unknown properties.
3. Check evidence references, hashes, source ownership, freshness, and classification.
4. Stage the validated record with state `VALIDATED`; preserve failures as `HELD` with reason codes.
5. Route the record to a named human reviewer.
6. Require explicit authorization before a write to an authoritative registry or persistence service.
7. Verify the persisted record by reading it back and comparing its canonical identity and digest.
8. Append an audit event; never silently overwrite or erase prior decisions.

Forms must not call Neo4j, Postgres, GitHub, or another authoritative persistence target directly. The controlled workflow is:

`form → schema gate → evidence/provenance check → human review → explicit authorization → persistence adapter → read-back verification → audit trail`

## Evidence classes

Use the repository's declared evidence taxonomy. Do not upgrade a claim to an observation merely because it appears in a form.

- `FACT`: directly supported by an authoritative source.
- `CLAIM`: attributed statement not independently verified.
- `INFERENCE`: reasoned conclusion from identified evidence.
- `HYPOTHESIS`: testable but unverified proposition.
- `FORECAST`: forward-looking estimate with assumptions.
- `ADVOCACY`: recommendation or position.
- `UNKNOWN`: not observed or not established.

The source record must distinguish `OBSERVED`, `VERIFIED`, `AUTHORIZED`, and `PERSISTED`. These states are not interchangeable.

## Failure and recovery

- Validation failure: retain the submission as `HELD`, report field-level errors, and allow a corrected resubmission.
- Missing or stale evidence: hold the record; request fresh evidence rather than infer a pass.
- Duplicate submission: use the idempotency key; do not create a second canonical record.
- Authorization absent: do not persist.
- Persistence timeout or partial failure: mark outcome `UNKNOWN` until read-back reconciliation resolves it.
- Conflicting updates: preserve both source records and route to a human reconciliation decision.
- Retiring a record: append a retirement event and retain lineage; do not hard-delete historical evidence.

## Operational ownership

Engineering Intelligence maintains the playbook, schemas, and catalogue. The owning service or repository remains responsible for its source facts and native verification. Schema validation is not admission. Evidence collection is not authorization. AI/agent recommendations are advisory.

## Current implementation status

This change adds the documentation and registry contracts only. It does not implement a form UI, API endpoint, schema-gate integration, database adapter, automated reviewer, or production persistence path. Those remain separate implementation and verification work.
