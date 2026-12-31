"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");
const { spawnSync } = require("node:child_process");
const { prepareSource } = require("../bin/hub-evidence");
const { validate } = require("../bin/decision-record");
const fixture = path.resolve(__dirname, "../../framework/examples/hub-evidence");
const snap = () => JSON.parse(fs.readFileSync(path.join(fixture,"snapshot.json")));
const review = () => JSON.parse(fs.readFileSync(path.join(fixture,"review.json")));

test("produces one source candidate with exact excerpt and explicit role", () => {
  const source = prepareSource(snap(), review());
  assert.equal(source.id, "planning-note");
  assert.equal(source.role, "scope");
  assert.equal(source.locator, "the-hub:fictional/planning.md");
  assert.equal(source.statement, review().excerpt);
  assert.equal(source.revision, null);
  assert.equal(source.observedOn, "2026-12-31");
  assert.ok(source.scope.includes(snap().contentSha256));
  assert.match(source.scope, /live source revision and freshness not verified/);
  assert.ok(!("content" in source));
  assert.ok(!("approval" in source));
});
test("rejects unsupported provider, version, kind and asserted source revision", () => {
  for (const edit of [{provider:"else"},{version:2},{kind:"live-file"},{sourceRevision:"guess"}]) {
    assert.throws(() => prepareSource({...snap(),...edit}, review()), /unsupported/);
  }
});
test("rejects altered text or review of another snapshot", () => {
  assert.throws(() => prepareSource({...snap(),content:"Changed"}, review()), /hash mismatch/);
  assert.throws(() => prepareSource(snap(), {...review(),expectedPath:"other.md"}), /does not match/);
  assert.throws(() => prepareSource(snap(), {...review(),expectedContentSha256:"0".repeat(64)}), /does not match/);
});
test("rejects missing/invalid role, scope or excerpt", () => {
  for (const edit of [{role:"authority"},{role:null},{id:"bad id"}]) assert.throws(() => prepareSource(snap(), {...review(),...edit}), /explicit source role/);
  for (const edit of [{scope:""},{excerpt:"fabricated text"},{excerpt:""}]) assert.throws(() => prepareSource(snap(), {...review(),...edit}), /exact excerpt/);
});
test("rejects empty/oversized text and invalid timestamps", () => {
  for (const content of [" ", "é".repeat(256*1024)]) assert.throws(() => prepareSource({...snap(),content}, review()), /empty or too large/);
  for (const edit of [{indexedAt:"2027-01-01T00:00:00.000Z"},{retrievedAt:"bad"},{modifiedAt:"2026-02-30T00:00:00.000Z"}]) {
    assert.throws(() => prepareSource({...snap(),...edit}, review()), /timestamps/);
  }
});
test("candidate fits the existing decision-record contract without authorizing a decision", () => {
  const source = prepareSource(snap(), review());
  const record = JSON.parse(fs.readFileSync(path.join(fixture,"../saved-search-decision-record.json")));
  record.asOf = source.observedOn;
  record.sources.push(source);
  record.outcomes[1].decision = {state:"unknown", note:"Indexed note is not independently confirmed scope authority.", refs:[source.id]};
  assert.deepEqual(validate(record), []);
});
test("CLI reads named inputs only, fails closed, and writes no files", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(),"hub-evidence-"));
  try {
    for (const n of ["snapshot.json","review.json"]) fs.copyFileSync(path.join(fixture,n),path.join(dir,n));
    const cli = path.resolve(__dirname,"../bin/hub-evidence.js");
    const run = (...args) => spawnSync(process.execPath,[cli,...args],{cwd:dir,encoding:"utf8"});
    const r=run("prepare-source","snapshot.json","review.json");
    assert.equal(r.status,0);
    assert.deepEqual(JSON.parse(r.stdout),prepareSource(snap(),review()));
    assert.deepEqual(fs.readdirSync(dir).sort(),["review.json","snapshot.json"]);
    assert.equal(run("prepare-source","missing.json","review.json").status,1);
    assert.equal(run("write","snapshot.json","review.json").status,2);
    fs.writeFileSync(path.join(dir,"snapshot.json"),"{truncated");
    assert.equal(run("prepare-source","snapshot.json","review.json").status,1);
  } finally { fs.rmSync(dir,{recursive:true,force:true}); }
});
