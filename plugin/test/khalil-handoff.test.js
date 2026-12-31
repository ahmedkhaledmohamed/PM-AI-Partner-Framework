"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");
const { spawnSync } = require("node:child_process");
const { createHash } = require("node:crypto");
const { prepareProposal } = require("../bin/khalil-handoff.js");
const example = path.join(__dirname, "../../framework/examples/saved-search-decision-record.json");
const raw = fs.readFileSync(example);
const artifact = "fictional/docs/sharing.md";

test("proposal binds exact record bytes and outcome, never exports approval or task content", () => {
  const result = prepareProposal(raw, "sharing", artifact);
  assert.deepEqual(result, {
    version: 1, kind: "pm-hub-evidence-review", recordId: "saved-search-discovery",
    recordSha256: createHash("sha256").update(raw).digest("hex"),
    outcomeId: "sharing", artifactPath: artifact,
  });
  assert.notEqual(prepareProposal(Buffer.concat([raw, Buffer.from("\n")]), "sharing", artifact).recordSha256, result.recordSha256);
});

test("reject wrong outcome, invalid record, malformed UTF-8, empty/oversized input", () => {
  for (const args of [[raw, "missing"], [Buffer.from("{}"), "sharing"], [Buffer.from([0xff]), "sharing"], [Buffer.alloc(0), "sharing"], [Buffer.alloc(1024*1024+1), "sharing"]]) {
    assert.throws(() => prepareProposal(...args, artifact));
  }
});

test("reject ambiguous path forms and unsafe characters", () => {
  for (const p of ["", "/x", "../x", "x/../y", "x//y", "x/./y", "a\\b", "https://x", "x%2fy", "x\n", "x y", "x/ä", "x".repeat(65), Array(5).fill("x".repeat(60)).join("/")]) {
    assert.throws(() => prepareProposal(raw, "sharing", p), undefined, p);
  }
  assert.throws(() => prepareProposal(raw, "sharing\n", artifact));
});

test("CLI emits only JSON proposal for a named regular file and no files are changed", () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "pm-review-"));
  try {
    const input = path.join(tmp, "record.json");
    fs.writeFileSync(input, raw);
    const cli = path.join(__dirname, "../bin/khalil-handoff.js");
    const run = (...args) => spawnSync(process.execPath, [cli, ...args], {encoding:"utf8"});
    const result = run("prepare-review", input, "sharing", artifact);
    assert.equal(result.status, 0, result.stderr);
    assert.deepEqual(JSON.parse(result.stdout), prepareProposal(raw, "sharing", artifact));
    assert.deepEqual(fs.readFileSync(input), raw);
    assert.deepEqual(fs.readdirSync(tmp), ["record.json"]);
    assert.equal(run("execute", input, "sharing", artifact).status, 2);
    assert.equal(run("prepare-review", tmp, "sharing", artifact).status, 1);
    assert.equal(run("prepare-review", input, "sharing", "../x").stdout, "");
  } finally { fs.rmSync(tmp, {recursive:true, force:true}); }
});
