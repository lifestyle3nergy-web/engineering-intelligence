#!/usr/bin/env node
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { isInsideDirectory, reconcilePublicRecords, toPublicRecord } from "./phase1-discovery-core.mjs";

const OWNER = process.env.GH_OWNER || "lifestyle3nergy-web";
const OUTPUT_INPUT = process.env.PHASE1_OUTPUT_DIR;
const ROOT = execFileSync("git", ["rev-parse", "--show-toplevel"], { encoding: "utf8" }).trim();

function gh(args) {
  return execFileSync("gh", args, {
    encoding: "utf8",
    maxBuffer: 100 * 1024 * 1024,
    stdio: ["ignore", "pipe", "pipe"]
  }).trim();
}

function requireOutputDirectory() {
  if (!OUTPUT_INPUT || !path.isAbsolute(OUTPUT_INPUT)) {
    throw new Error("E-PHASE1-OUTPUT-DIR: PHASE1_OUTPUT_DIR must be an absolute path");
  }
  const target = path.resolve(OUTPUT_INPUT);
  if (isInsideDirectory(ROOT, target)) {
    throw new Error("E-PHASE1-PRIVACY: output directory must be outside the checkout");
  }
  fs.mkdirSync(target, { recursive: true, mode: 0o700 });
  const resolved = fs.realpathSync(target);
  if (isInsideDirectory(ROOT, resolved)) {
    throw new Error("E-PHASE1-PRIVACY: resolved output directory is inside the checkout");
  }
  fs.chmodSync(resolved, 0o700);
  return resolved;
}

function enumerateOwnedRepositories() {
  const response = JSON.parse(gh([
    "api", "--paginate", "--slurp",
    "user/repos?per_page=100&affiliation=owner&type=all"
  ]));
  if (!Array.isArray(response)) throw new Error("E-PHASE1-INVENTORY: unexpected paginated response");
  const records = response.flat().filter(repository =>
    repository?.owner?.login?.toLowerCase() === OWNER.toLowerCase()
  );
  const ids = records.map(repository => Number(repository.id));
  if (ids.some(id => !Number.isInteger(id)) || new Set(ids).size !== ids.length) {
    throw new Error("E-PHASE1-INVENTORY: invalid or duplicate repository identity");
  }
  return records;
}

function readRateLimit() {
  const remaining = Number(gh(["api", "rate_limit", "--jq", ".resources.core.remaining"]));
  if (!Number.isInteger(remaining) || remaining < 0) {
    throw new Error("E-PHASE1-RATE-LIMIT: rate-limit state unavailable");
  }
  return remaining;
}

function readHead(repository) {
  if (!repository.default_branch) throw new Error("E-PHASE1-DEFAULT-BRANCH: missing default branch");
  const ref = encodeURIComponent(repository.default_branch);
  const sha = gh(["api", "repos/" + repository.full_name + "/commits/" + ref, "--jq", ".sha"]);
  if (!/^[a-f0-9]{40}$/.test(sha)) {
    throw new Error("E-PHASE1-HEAD-SHA: invalid default-branch commit SHA");
  }
  return sha;
}

function writeJson(directory, filename, value) {
  const target = path.join(directory, filename);
  const temporary = path.join(directory, "." + filename + "." + process.pid + ".tmp");
  fs.writeFileSync(temporary, JSON.stringify(value, null, 2) + "\n", { mode: 0o600 });
  fs.renameSync(temporary, target);
  fs.chmodSync(target, 0o600);
}

function loadPreviousPublicInventory() {
  const filename = path.join(ROOT, "registry/repositories/repository-inventory.json");
  const records = JSON.parse(fs.readFileSync(filename, "utf8"));
  if (!Array.isArray(records)) throw new Error("E-PHASE1-BASELINE: existing inventory is not an array");
  return records.filter(record =>
    record.visibility === "PUBLIC" && record.publication === "PUBLIC"
  );
}

async function main() {
  if (!process.env.GH_TOKEN) throw new Error("E-PHASE1-AUTH: configure a read-only repository inventory token");
  const outputDirectory = requireOutputDirectory();
  const all = enumerateOwnedRepositories();
  const publicRepositories = all.filter(repository => repository.private === false);
  const restrictedDetected = all.some(repository => repository.private === true);
  const unknownVisibilityDetected = all.some(repository =>
    repository.private !== true && repository.private !== false
  );

  const remaining = readRateLimit();
  if (remaining < publicRepositories.length + 25) {
    throw new Error("E-PHASE1-RATE-LIMIT: insufficient API budget for complete public HEAD verification");
  }

  const observedAt = new Date().toISOString();
  const publicInventory = publicRepositories
    .sort((a, b) => a.full_name.localeCompare(b.full_name))
    .map(repository => toPublicRecord(repository, readHead(repository), observedAt));
  const previous = loadPreviousPublicInventory();
  const reconciliation = reconcilePublicRecords(previous, publicInventory);

  const report = {
    schema_version: "1.0.0",
    assessment_id: "EI-PHASE1-" + observedAt.replace(/[-:.TZ]/g, ""),
    observed_at: observedAt,
    owner: OWNER,
    evidence_class: "EXECUTED",
    source: {
      endpoint: "user/repos?per_page=100&affiliation=owner&type=all",
      pagination: "COMPLETE",
      public_default_branch_shas: "VERIFIED",
      rate_limit_remaining_before_head_reads: remaining
    },
    public_scope: {
      status: "PASS",
      ...reconciliation
    },
    restricted_scope: {
      status: "HELD",
      reason: "Restricted repository metadata is excluded from public output; protected external storage is not configured."
    },
    visibility_quality: unknownVisibilityDetected ? "UNKNOWN" : "CLASSIFIED",
    overall_status: "HELD",
    limitations: [
      "This run produces public repository records only.",
      "Restricted repository names, identifiers, branches, SHAs and counts are never written to output or logs.",
      "Complete restricted inventory requires separately approved protected external storage.",
      "No repository, branch, setting, workflow, pull request or deployment is modified."
    ]
  };

  writeJson(outputDirectory, "public-repository-inventory.json", publicInventory);
  writeJson(outputDirectory, "phase1-reconciliation-report.json", report);
  console.log("Phase 1 public inventory: " + publicInventory.length + " records.");
  console.log("Public baseline reconciliation: +" + reconciliation.added_public_records +
    ", no-longer-returned=" + reconciliation.no_longer_returned_public_records + ".");
  console.log("Restricted scope: HELD; no restricted metadata was emitted.");
  console.log("Overall assessment: HELD pending protected restricted-inventory storage.");
}

main().catch(error => {
  console.error(error.message || "E-PHASE1-UNEXPECTED");
  process.exitCode = 1;
});
