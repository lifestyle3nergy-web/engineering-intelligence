import path from "node:path";

export function isInsideDirectory(root, target) {
  const relative = path.relative(path.resolve(root), path.resolve(target));
  return relative === "" ||
    (relative !== ".." && !relative.startsWith(".." + path.sep) && !path.isAbsolute(relative));
}

export function toPublicRecord(repository, headSha, observedAt) {
  if (repository?.private !== false) {
    throw new Error("E-PHASE1-NONPUBLIC-RECORD");
  }
  if (!Number.isInteger(repository.id) || !repository.full_name ||
      !repository.default_branch || !/^[a-f0-9]{40}$/.test(headSha || "")) {
    throw new Error("E-PHASE1-INVALID-PUBLIC-RECORD");
  }

  const parentIsPublic = repository.parent && repository.parent.private === false;
  return {
    repo_id: repository.id,
    full_name: repository.full_name,
    visibility: "PUBLIC",
    publication: "PUBLIC",
    fork: Boolean(repository.fork),
    archived: Boolean(repository.archived),
    default_branch: repository.default_branch,
    observed_sha: headSha,
    upstream_parent_full_name: parentIsPublic ? repository.parent.full_name : null,
    upstream_parent_id: parentIsPublic && Number.isInteger(repository.parent.id)
      ? repository.parent.id
      : null,
    upstream_identity_status: repository.fork
      ? (parentIsPublic ? "VERIFIED_PUBLIC_PARENT" : "UNKNOWN")
      : "NOT_APPLICABLE",
    observed_at: observedAt
  };
}

export function reconcilePublicRecords(previous, current) {
  const previousById = new Map(previous.map(record => [Number(record.repo_id), record]));
  const currentById = new Map(current.map(record => [Number(record.repo_id), record]));
  if (previousById.size !== previous.length || currentById.size !== current.length) {
    throw new Error("E-PHASE1-DUPLICATE-REPOSITORY-ID");
  }

  const added = current.filter(record => !previousById.has(Number(record.repo_id)));
  const removed = previous.filter(record => !currentById.has(Number(record.repo_id)));
  const unchanged = current.filter(record => previousById.has(Number(record.repo_id)));
  return {
    previous_public_records: previous.length,
    current_public_records: current.length,
    added_public_records: added.length,
    no_longer_returned_public_records: removed.length,
    previously_registered_public_records: unchanged.length,
    added_public_repositories: added.map(record => record.full_name).sort(),
    no_longer_returned_public_repositories: removed.map(record => record.full_name).sort()
  };
}
