# Forms Playbook

## Mission

Convert operational observations into traceable, reviewable, and safely staged registry records without collapsing evidence, inference, approval, authorization, and persistence into one action.

## Playbook stages

| Stage | Required action | Exit condition | Failure signal |
|---|---|---|---|
| 1. Identify | Select form, target, and canonical identity | Form and target registry are declared | Ambiguous target or duplicate identity |
| 2. Capture | Record source, timestamp, actor, and evidence class | Evidence references are attributable | Missing source or unknown provenance |
| 3. Normalize | Normalize identifiers, versions, enums, and timestamps | Canonical record shape | Invalid or conflicting fields |
| 4. Validate | Run the declared schema and policy checks | Schema and policy checks pass | Invalid schema, unsupported state, policy violation |
| 5. Stage | Store a reviewable candidate without authoritative side effects | Candidate has stable ID and digest | Direct write attempted or idempotency conflict |
| 6. Review | Human reviewer evaluates evidence and impact | Decision and reason recorded | Self-review, missing reviewer, unresolved conflict |
| 7. Authorize | Named authority grants the specific write or transition | Authorization is explicit and scoped | Approval mistaken for authorization |
| 8. Persist | Use the designated persistence adapter | Write result is known | Timeout, partial write, unknown outcome |
| 9. Verify | Read back and compare canonical identity/digest | Persisted state matches intended record | Mismatch, stale read, missing record |
| 10. Audit | Append event and link evidence | Full lineage is navigable | Missing actor, timestamp, or provenance |

## State model

Submission state:
`DRAFT`, `SUBMITTED`, `VALIDATED`, `HELD`, `APPROVED`, `PUBLISHED`, `SUPERSEDED`, `RETIRED`, `REJECTED`.

Authorization state:
`NOT_REQUESTED`, `REQUESTED`, `AUTHORIZED`, `DENIED`, `REVOKED`.

Persistence outcome:
`NOT_ATTEMPTED`, `SUCCEEDED`, `FAILED`, `UNKNOWN`.

A state transition must be append-only in the audit history. A failed write with an unknown outcome must be reconciled by read-back before retrying.

## Minimum quality signals

Track the following independently:

- schema-valid submission rate;
- evidence completeness and freshness;
- duplicate/idempotency conflict rate;
- human review turnaround;
- authorization coverage;
- persistence success and unknown-outcome rate;
- read-back verification rate;
- correction, rejection, and supersession rates;
- record lineage completeness.

Do not optimize for submission volume. A high intake count with poor evidence or unresolved persistence is not progress.

## Boundaries

- No direct form-to-database writes.
- No automated admission or self-authorization.
- No auto-merge, branch protection, permission, or repository-setting changes.
- No secret values in records.
- No deletion of historical evidence to make a catalogue appear clean.
- No conversion of unavailable checks into passing checks.
- No semantic/vector index treated as a source of truth; it is a derived search index over governed records.

## Recovery loop

`detect → classify → hold → preserve evidence → assign owner → authorize repair → verify → reconcile → record lesson`

A remediation closes only when the original failure signal is no longer present and the verification evidence is attached. A changed status without a successful verification is not closure.
