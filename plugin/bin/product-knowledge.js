#!/usr/bin/env node
"use strict";

// A read-only projection of explicitly selected, already-maintained decision records.
// It does not discover files, retrieve evidence, resolve conflicts or grant permissions.
const fs = require("node:fs");
const path = require("node:path");
const { validate } = require("./decision-record");

const object = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
const text = (v) => typeof v === "string" && v.trim().length > 0;
const id = (v) => text(v) && /^[a-z0-9][a-z0-9._-]*$/.test(v);
const need = (ok, message) => { if (!ok) throw new Error(message); };
const facets = ["behavior", "rollout", "measurement", "decision"];
const select = (obj, fields) => Object.fromEntries(fields.map(key => [key, obj[key]]));

function index(items, what) {
  need(Array.isArray(items) && items.length > 0, what + " must be a nonempty array");
  const result = new Map();
  for (const item of items) {
    need(object(item) && id(item.id) && !result.has(item.id), what + " needs unique valid IDs");
    result.set(item.id, item);
  }
  return result;
}

function readJson(file) {
  need(fs.statSync(file).isFile(), "input must be a regular file");
  return JSON.parse(fs.readFileSync(file, "utf8"));
}

// Portable, explicit descendant paths only. No globbing, symlinks or automatic traversal.
// This is not a substitute for selecting authorized files and controlling filesystem access.
function recordPath(root, locator) {
  need(text(locator) && !locator.includes("\\") && !locator.includes(":") &&
    !path.isAbsolute(locator) && locator.endsWith(".json"), "record path must be a relative JSON path");
  const parts = locator.split("/");
  need(parts.every(part => part && part !== "." && part !== ".."), "record path contains unsafe segments");
  let current = root;
  for (const part of parts) {
    current = path.join(current, part);
    need(!fs.lstatSync(current).isSymbolicLink(), "record path may not contain a symlink");
  }
  const real = fs.realpathSync(current);
  const relative = path.relative(root, real);
  need(relative && relative !== ".." && !relative.startsWith(".." + path.sep) && !path.isAbsolute(relative),
    "record path escapes manifest directory");
  return real;
}

function buildView(manifestFile, selected) {
  const file = fs.realpathSync(manifestFile);
  const manifest = readJson(file);
  need(object(manifest) && manifest.version === 1 && id(manifest.productId) && text(manifest.label),
    "manifest requires version 1, productId and label");
  const root = path.dirname(file);
  const definitions = index(manifest.records, "records");
  const capabilities = index(manifest.capabilities, "capabilities");
  if (selected !== undefined) need(capabilities.has(selected), "unknown capability ID");
  const records = new Map();
  const paths = new Set();
  for (const [recordId, def] of definitions) {
    const target = recordPath(root, def.path);
    need(target !== file && !paths.has(target), "duplicate record path or manifest self-reference");
    paths.add(target);
    const record = readJson(target);
    const errors = validate(record);
    need(errors.length === 0, "invalid decision record " + recordId + ": " + errors.join("; "));
    need(record.id === recordId, "record ID does not match manifest");
    records.set(recordId, { record, locator: def.path, outcomes: new Map(record.outcomes.map(o => [o.id, o])) });
  }

  const linked = new Map([...records.keys()].map(k => [k, new Set()]));
  const observations = new Map();
  // Validate every explicit relationship even when emitting only one capability.
  for (const [capabilityId, capability] of capabilities) {
    need(text(capability.label), "capability label is required");
    need(Array.isArray(capability.outcomes) && capability.outcomes.length > 0,
      "capability needs at least one outcome reference");
    const seen = new Map();
    const items = [];
    for (const link of capability.outcomes) {
      need(object(link) && id(link.recordId) && id(link.outcomeId), "invalid outcome reference");
      const entry = records.get(link.recordId);
      need(entry && entry.outcomes.has(link.outcomeId), "dangling outcome reference");
      if (!seen.has(link.recordId)) seen.set(link.recordId, new Set());
      need(!seen.get(link.recordId).has(link.outcomeId), "duplicate outcome reference within capability");
      seen.get(link.recordId).add(link.outcomeId);
      linked.get(link.recordId).add(link.outcomeId);
      const outcome = entry.outcomes.get(link.outcomeId);
      const item = {
        recordId: link.recordId, outcomeId: link.outcomeId, observedAsOf: entry.record.asOf,
        ...select(outcome, ["label", "originRefs", "constraintRefs", "next"]),
      };
      for (const facet of facets) {
        item[facet] = select(outcome[facet], ["state", "note", "refs"]);
        if (facet === "decision" && ["discovery_accepted", "build_accepted"].includes(outcome[facet].state)) {
          item[facet].approval = select(outcome[facet].approval, ["stage", "approver", "statement", "sourceRef"]);
        }
      }
      items.push(item);
    }
    // The date orders the observations, not the authority of their assertions.
    items.sort((a, b) => a.observedAsOf.localeCompare(b.observedAsOf) ||
      a.recordId.localeCompare(b.recordId) || a.outcomeId.localeCompare(b.outcomeId));
    const reviewSignals = facets.flatMap(facet => {
      const known = items.filter(item => item[facet].state !== "unknown");
      const states = new Set(known.map(item => item[facet].state));
      if (states.size < 2) return [];
      return [{
        facet, kind: "different_known_states",
        observations: known.map(item => ({ ...select(item, ["recordId", "outcomeId", "observedAsOf"]), state: item[facet].state })),
      }];
    });
    observations.set(capabilityId, {
      id: capabilityId, label: capability.label, observations: items, reviewSignals,
    });
  }

  const views = [...observations.values()].filter(c => selected === undefined || c.id === selected);
  const included = new Set(views.flatMap(c => c.observations.map(o => o.recordId)));
  const recordViews = [...records].filter(([recordId]) => included.has(recordId)).map(([recordId, entry]) => ({
    id: recordId, path: entry.locator, ...select(entry.record, ["asOf", "task", "question"]),
    sources: entry.record.sources.map(s => select(s, ["id", "role", "locator", "scope", "statement", "observedOn", "revision"])),
    conflicts: entry.record.conflicts.map(c => select(c, ["refs", "state", "note", "remaining"])),
  }));
  const unlinkedOutcomes = [];
  if (selected === undefined) for (const [recordId, entry] of records) {
    for (const outcomeId of entry.outcomes.keys()) {
      if (!linked.get(recordId).has(outcomeId)) unlinkedOutcomes.push({ recordId, outcomeId });
    }
  }
  return {
    version: 1, productId: manifest.productId, label: manifest.label,
    projection: "dated observations only; no inferred current state, conflict resolution or approval",
    capabilities: views, records: recordViews,
    ...(selected === undefined ? { unlinkedOutcomes } : { selectedCapability: selected }),
  };
}

function main(args) {
  if (!((args.length === 2 || (args.length === 4 && args[2] === "--capability" && id(args[3]))) && args[0] === "view")) {
    console.error("Usage: node plugin/bin/product-knowledge.js view <manifest.json> [--capability <id>]");
    return 2;
  }
  try {
    const view = buildView(args[1], args[3]);
    console.log(JSON.stringify(view, null, 2));
    return 0;
  } catch (e) {
    console.error("Cannot build product knowledge view: " + e.message);
    return 1;
  }
}

if (require.main === module) process.exitCode = main(process.argv.slice(2));
module.exports = { buildView };
