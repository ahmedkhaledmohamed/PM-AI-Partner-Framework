"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const { validate } = require("../bin/decision-record");
const fixture = path.resolve(__dirname, "../../framework/examples/saved-search-decision-record.json");
const fresh = () => JSON.parse(fs.readFileSync(fixture, "utf8"));
const reject = (edit, pattern) => {
  const r = fresh();
  edit(r);
  assert.match(validate(r).join("\n"), pattern);
};

test("accepts fictional saved-search snapshot", () => assert.deepEqual(validate(fresh()), []));
test("rejects malformed input and unsupported versions", () => {
  assert.ok(validate(null).length);
  reject(r => { r.version = 2; }, /version/);
  reject(r => { r.sources = {}; }, /sources must/);
  reject(r => { r.outcomes[0] = null; }, /must be an object/);
});
test("requires source scope, valid date and explicit revision", () => {
  reject(r => { delete r.sources[1].scope; }, /scope/);
  reject(r => { r.sources[1].observedOn = "2026-02-30"; }, /valid date/);
  reject(r => { r.sources[1].observedOn = "2027-01-01"; }, /after asOf/);
  reject(r => { delete r.sources[1].revision; }, /revision/);
});
test("rejects duplicate IDs and dangling references", () => {
  reject(r => r.sources.push(r.sources[0]), /unique/);
  reject(r => r.outcomes.push(r.outcomes[0]), /unique/);
  reject(r => { r.outcomes[1].behavior.refs = ["missing"]; }, /dangling/);
  reject(r => { r.outcomes[1].originRefs = ["request", "request"]; }, /duplicate/);
});
test("does not treat a request as implementation or code as rollout", () => {
  reject(r => { r.outcomes[0].behavior.refs = ["request"]; }, /incompatible source role/);
  reject(r => { r.outcomes[0].rollout = {state:"enabled_in_scope",note:"Observed",refs:["code"]}; }, /incompatible source role/);
});
test("rejects a tracker as scope authority and unlinked approvals", () => {
  reject(r => { r.sources[4].role = "tracker"; }, /incompatible source role/);
  reject(r => { delete r.outcomes[1].decision.approval; }, /explicit approval/);
  reject(r => { r.outcomes[1].decision.approval.sourceRef = "code"; }, /explicit approval/);
  reject(r => { r.outcomes[1].decision.state = "build_accepted"; }, /explicit approval/);
});
test("requires declared constraints and measurement evidence to be linked", () => {
  reject(r => { r.outcomes[1].constraintRefs = []; }, /no outcome linkage/);
  reject(r => { r.outcomes.pop(); }, /no outcome linkage/);
  reject(r => { r.outcomes[2].measurement.refs = ["code"]; }, /incompatible source role/);
});
test("rejects unsupported universal availability and missing conflict information", () => {
  reject(r => { r.outcomes[0].rollout.state = "enabled_everywhere"; }, /state is invalid/);
  reject(r => { r.conflicts[0].refs = ["code"]; }, /two distinct/);
  reject(r => { r.conflicts[0].remaining = ""; }, /remaining/);
});
test("documents semantic limits: incorrect claims with valid role links may pass", () => {
  const r = fresh();
  r.outcomes[1].behavior.state = "present_in_scope";
  r.outcomes[1].decision.state = "build_accepted";
  r.outcomes[1].decision.approval.stage = "build_accepted"; // falsely labelled; approval text says discovery only
  r.outcomes[2].measurement.state = "observed_in_scope"; // coverage is actually incomplete
  assert.deepEqual(validate(r), []);
});
test("CLI checks only the selected local file without modifying it", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "decision-record-"));
  try {
    const file = path.join(dir, "record.json");
    fs.copyFileSync(fixture, file);
    const before = fs.readFileSync(file);
    const cli = path.resolve(__dirname, "../bin/decision-record.js");
    const run = (...args) => spawnSync(process.execPath, [cli, ...args], {encoding:"utf8",cwd:dir});
    const success = run("check", file);
    assert.equal(success.status, 0);
    assert.match(success.stdout, /structural checks only/);
    assert.deepEqual(fs.readFileSync(file), before);
    assert.deepEqual(fs.readdirSync(dir), ["record.json"]);
    fs.writeFileSync(file, "{");
    assert.equal(run("check", file).status, 1);
    assert.equal(run("check", "missing.json").status, 1);
    assert.equal(run("write", file).status, 2);
  } finally { fs.rmSync(dir, {recursive:true,force:true}); }
});
