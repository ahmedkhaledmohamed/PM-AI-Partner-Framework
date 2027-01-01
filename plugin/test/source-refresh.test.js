"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { execFileSync } = require("node:child_process");
const { compare } = require("../bin/source-refresh");
const fixture = require("../../framework/examples/saved-search-decision-record.json");

test("compares only exact pinned committed entries and never updates the record or checkout", t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "pm-refresh-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const git = (...args) => execFileSync("git", args, { cwd: dir, encoding: "utf8" }).trim();
  git("init", "-q");
  git("config", "user.email", "test@example.invalid");
  git("config", "user.name", "Fictional test");
  for (const f of ["same.md", "changed.md", "gone.md", "type.md"]) fs.writeFileSync(path.join(dir, f), f);
  git("add", ".");
  git("commit", "-qm", "initial");
  const old = git("rev-parse", "HEAD");
  fs.writeFileSync(path.join(dir, "changed.md"), "new");
  fs.unlinkSync(path.join(dir, "gone.md"));
  fs.unlinkSync(path.join(dir, "type.md"));
  fs.mkdirSync(path.join(dir, "type.md"));
  fs.writeFileSync(path.join(dir, "type.md", "child"), "child");
  git("add", "-A"); git("commit", "-qm", "updated");
  const target = git("rev-parse", "HEAD");
  // Dirty worktree content must not affect committed comparisons.
  fs.writeFileSync(path.join(dir, "same.md"), "uncommitted");
  const record = structuredClone(fixture);
  const prefix = "https://github.com/fictional/project/blob/";
  const paths = ["same.md", "changed.md", "gone.md", "type.md", "../bad", "same.md"];
  record.sources.forEach((s, i) => {
    s.revision = i === 5 ? "1".repeat(40) : old;
    s.locator = prefix + s.revision + "/" + paths[i];
  });
  const raw = Buffer.from(JSON.stringify(record));
  const status = git("status", "--porcelain");
  const report = compare(raw, dir, "fictional/project", target);
  assert.deepEqual(report.observations.map(o => o.status),
    ["unchanged", "changed", "missing_at_target", "type_changed", "unverified", "unverified"]);
  assert.equal(report.observations[0].before.blob, report.observations[0].after.blob);
  assert.equal(report.observations[4].reason, "requires matching pinned SHA and literal path");
  assert.equal(report.observations[5].reason, "recorded commit unavailable locally");
  assert.equal(git("status", "--porcelain"), status);
  assert.equal(raw.toString(), JSON.stringify(record));
  assert.throws(() => compare(raw, dir, "fictional/project", "HEAD"));
  assert.throws(() => compare(raw, dir, "fictional/project", "2".repeat(40)));
  assert.ok(compare(raw, dir, "other/project", target).observations.every(o => o.status === "unverified"));
  record.sources[0].revision = target;
  assert.equal(compare(Buffer.from(JSON.stringify(record)), dir, "fictional/project", target).observations[0].status, "unverified");
});
