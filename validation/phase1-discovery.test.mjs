import test from "node:test";
import assert from "node:assert/strict";
import { isInsideDirectory, reconcilePublicRecords, toPublicRecord } from "../pipeline/phase1-discovery-core.mjs";

const sha = "a".repeat(40);

test("public records retain only explicitly public metadata", () => {
  const result = toPublicRecord({
    id: 10,
    full_name: "lifestyle3nergy-web/example",
    private: false,
    fork: false,
    archived: false,
    default_branch: "main"
  }, sha, "2026-12-31T00:00:00.000Z");
  assert.equal(result.visibility, "PUBLIC");
  assert.equal(result.publication, "PUBLIC");
  assert.equal(result.observed_sha, sha);
});

test("private and unknown visibility records are rejected by the public serializer", () => {
  assert.throws(() => toPublicRecord({ private: true }, sha, "now"), /E-PHASE1-NONPUBLIC-RECORD/);
  assert.throws(() => toPublicRecord({ private: null }, sha, "now"), /E-PHASE1-NONPUBLIC-RECORD/);
});

test("public inventory reconciliation identifies additions and removals by stable ID", () => {
  const previous = [
    { repo_id: 1, full_name: "owner/one" },
    { repo_id: 2, full_name: "owner/two" }
  ];
  const current = [
    { repo_id: 2, full_name: "owner/two" },
    { repo_id: 3, full_name: "owner/three" }
  ];
  const result = reconcilePublicRecords(previous, current);
  assert.equal(result.added_public_records, 1);
  assert.equal(result.no_longer_returned_public_records, 1);
  assert.deepEqual(result.added_public_repositories, ["owner/three"]);
  assert.deepEqual(result.no_longer_returned_public_repositories, ["owner/one"]);
});

test("duplicate repository identities fail closed", () => {
  assert.throws(() => reconcilePublicRecords([{ repo_id: 1 }, { repo_id: 1 }], []),
    /E-PHASE1-DUPLICATE-REPOSITORY-ID/);
});

test("output paths inside or equal to the checkout are rejected", () => {
  assert.equal(isInsideDirectory("/workspace/repo", "/workspace/repo"), true);
  assert.equal(isInsideDirectory("/workspace/repo", "/workspace/repo/out"), true);
  assert.equal(isInsideDirectory("/workspace/repo", "/workspace/private"), false);
});
