"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const { buildView } = require("../bin/product-knowledge");

const examples = path.resolve(__dirname, "../../framework/examples");
const manifestName = "saved-search-knowledge.json";
const manifest = path.join(examples, manifestName);
const names = [manifestName, "saved-search-decision-record.json", "saved-search-follow-up-record.json"];
function withFixture(fn) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "product-knowledge-"));
  try {
    for (const name of names) fs.copyFileSync(path.join(examples, name), path.join(dir, name));
    const file = path.join(dir, manifestName);
    const m = JSON.parse(fs.readFileSync(file));
    const write = () => fs.writeFileSync(file, JSON.stringify(m));
    return fn(dir, file, m, write);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}
const reject = (edit, pattern) => withFixture((dir, file, m, write) => {
  edit(m, dir);
  write();
  assert.throws(() => buildView(file), pattern);
});

test("joins stable capability references across two records with provenance", () => {
  const view = buildView(manifest);
  assert.equal(view.capabilities.length, 3);
  assert.equal(view.records.length, 2);
  assert.deepEqual(view.unlinkedOutcomes, []);
  const share = view.capabilities.find(c => c.id === "team-sharing");
  assert.deepEqual(share.observations.map(o => o.behavior.state), ["not_found_in_scope", "present_in_scope"]);
  assert.deepEqual(share.observations.map(o => o.rollout.state), ["unknown", "unknown"]);
  assert.equal(share.observations[0].decision.approval.stage, "discovery_accepted");
  assert.equal(share.observations[1].decision.state, "unknown");
  assert.equal(share.reviewSignals.length, 1);
  assert.equal(share.reviewSignals[0].facet, "behavior");
  assert.equal(share.reviewSignals[0].kind, "different_known_states");
  for (const observation of share.observations) {
    const record = view.records.find(r => r.id === observation.recordId);
    for (const ref of observation.behavior.refs) assert.ok(record.sources.some(s => s.id === ref));
  }
});
test("selects one capability and preserves associated record metadata", () => {
  const view = buildView(manifest, "personal-reuse");
  assert.equal(view.capabilities.length, 1);
  assert.equal(view.records.length, 1);
  assert.equal(view.selectedCapability, "personal-reuse");
  assert.throws(() => buildView(manifest, "missing"), /unknown capability/);
});
test("does not select a current truth, infer rollout, or copy unrecognized fields", () => {
  withFixture((dir, file, m, write) => {
    const source = path.join(dir, names[1]);
    const r = JSON.parse(fs.readFileSync(source));
    r.sources[0].secret_extra = "not emitted";
    r.outcomes[1].behavior.extra = "not emitted";
    fs.writeFileSync(source, JSON.stringify(r));
    const view = buildView(file);
    assert.ok(!JSON.stringify(view).includes("not emitted"));
    assert.equal(view.capabilities[1].current, undefined);
    assert.match(view.projection, /no inferred current state/);
  });
});
test("preserves unlinked outcomes instead of silently mapping them", () => {
  withFixture((dir, file, m, write) => {
    m.capabilities.pop();
    write();
    assert.deepEqual(buildView(file).unlinkedOutcomes, [{recordId:"saved-search-discovery",outcomeId:"measurement"}]);
  });
});
test("rejects duplicate ids, duplicate paths and broken links", () => {
  reject(m => m.records.push(m.records[0]), /unique/);
  reject(m => m.capabilities.push(m.capabilities[0]), /unique/);
  reject(m => { m.records[1].path = m.records[0].path; }, /duplicate record path/);
  reject(m => { m.capabilities[0].outcomes[0].outcomeId = "missing"; }, /dangling outcome/);
  reject(m => { m.capabilities[0].outcomes[0].recordId = "missing"; }, /dangling outcome/);
  reject(m => m.capabilities[1].outcomes.push(m.capabilities[1].outcomes[0]), /duplicate outcome/);
});
test("rejects bad version, record identity or invalid underlying records", () => {
  reject(m => { m.version = 2; }, /version 1/);
  reject(m => { m.records[0].id = "another"; }, /record ID does not match/);
  reject((m, dir) => {
    const source = path.join(dir, names[1]);
    const r = JSON.parse(fs.readFileSync(source));
    r.outcomes[0].behavior.refs = ["missing"];
    fs.writeFileSync(source, JSON.stringify(r));
  }, /invalid decision record/);
});
test("rejects traversal, absolute, URL and ambiguous paths", () => {
  for (const loc of ["../outside.json", "/tmp/foo.json", "C:\\foo.json", "https://example.com/r.json",
    "sub/../foo.json", "./foo.json", "a//b.json", "foo.md"]) {
    reject(m => { m.records[0].path = loc; }, /relative JSON path|unsafe segments/);
  }
});
test("rejects symlinked record paths", { skip: process.platform === "win32" }, () => {
  reject((m, dir) => {
    fs.symlinkSync(path.join(dir, names[1]), path.join(dir, "alias.json"));
    m.records[0].path = "alias.json";
  }, /symlink/);
});
test("CLI is read-only, reports errors, and generates deterministic output", () => {
  withFixture((dir, file) => {
    const before = Object.fromEntries(names.map(n => [n, fs.readFileSync(path.join(dir, n))]));
    const cli = path.resolve(__dirname, "../bin/product-knowledge.js");
    const run = (...args) => spawnSync(process.execPath, [cli, ...args], {encoding:"utf8",cwd:dir});
    const first = run("view", file);
    const second = run("view", file);
    assert.equal(first.status, 0);
    assert.equal(first.stdout, second.stdout);
    assert.equal(JSON.parse(first.stdout).capabilities.length, 3);
    assert.deepEqual(fs.readdirSync(dir).sort(), [...names].sort());
    for (const n of names) assert.deepEqual(fs.readFileSync(path.join(dir, n)), before[n]);
    assert.equal(run("view", "missing.json").status, 1);
    assert.equal(run("view", file, "--capability", "missing").status, 1);
    assert.equal(run("write", file).status, 2);
  });
});
