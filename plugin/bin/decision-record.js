#!/usr/bin/env node
"use strict";

// Read-only structural validator. It never opens locators, grants approval or verifies claims.
const fs = require("node:fs");

const roles = new Set(["request", "scope", "implementation", "rollout", "measurement", "constraint", "tracker", "correction"]);
const facets = {
  behavior: { states: ["unknown", "present_in_scope", "not_found_in_scope"], roles: ["implementation"] },
  rollout: { states: ["unknown", "enabled_in_scope", "disabled_in_scope"], roles: ["rollout"] },
  measurement: { states: ["unknown", "coverage_incomplete", "observed_in_scope"], roles: ["measurement"] },
  decision: { states: ["unknown", "not_selected", "discovery_accepted", "build_accepted"], roles: ["scope"] },
};

const object = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
const nonempty = (v) => typeof v === "string" && v.trim().length > 0;
const id = (v) => nonempty(v) && /^[a-z0-9][a-z0-9._-]*$/.test(v);
const date = (v) => {
  if (typeof v !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
  const time = Date.parse(v + "T00:00:00Z");
  return Number.isFinite(time) && new Date(time).toISOString().slice(0, 10) === v;
};

function validate(record) {
  const errors = [];
  const check = (ok, message) => { if (!ok) errors.push(message); };
  if (!object(record)) return ["record must be an object"];
  check(record.version === 1, "version must be 1");
  check(id(record.id), "record.id must be a stable ID");
  check(nonempty(record.task), "task must point to the maintained task document");
  check(nonempty(record.question), "question is required");
  check(date(record.asOf), "asOf must be a valid YYYY-MM-DD date");

  const sources = new Map();
  const covered = new Set();
  check(Array.isArray(record.sources) && record.sources.length > 0, "sources must be a nonempty array");
  (Array.isArray(record.sources) ? record.sources : []).forEach((s, i) => {
    const p = `sources[${i}]`;
    if (!object(s)) { errors.push(p + " must be an object"); return; }
    check(id(s.id) && !sources.has(s.id), p + ".id must be unique and valid");
    if (id(s.id) && !sources.has(s.id)) sources.set(s.id, s);
    check(roles.has(s.role), p + ".role is invalid");
    for (const f of ["locator", "scope", "statement"]) check(nonempty(s[f]), p + "." + f + " is required");
    check(date(s.observedOn), p + ".observedOn must be a valid date");
    check(s.revision === null || nonempty(s.revision), p + ".revision must be a string or explicit null");
    if (date(s.observedOn) && date(record.asOf)) check(s.observedOn <= record.asOf, p + ".observedOn is after asOf");
  });

  function refs(value, p, allowed, required = false, mark = false) {
    if (!Array.isArray(value)) { errors.push(p + " must be an array"); return []; }
    check(!required || value.length > 0, p + " needs evidence");
    const seen = new Set();
    const found = [];
    value.forEach((key, i) => {
      const loc = `${p}[${i}]`;
      if (!id(key) || !sources.has(key)) { errors.push(loc + " is a dangling or invalid source ID"); return; }
      check(!seen.has(key), loc + " is a duplicate source reference");
      seen.add(key);
      const source = sources.get(key);
      if (!allowed || allowed.includes(source.role)) {
        found.push(source);
        if (mark) covered.add(key);
      } else errors.push(loc + " has an incompatible source role");
    });
    return found;
  }

  const outcomes = new Set();
  check(Array.isArray(record.outcomes) && record.outcomes.length > 0, "outcomes must be a nonempty array");
  (Array.isArray(record.outcomes) ? record.outcomes : []).forEach((outcome, i) => {
    const p = `outcomes[${i}]`;
    if (!object(outcome)) { errors.push(p + " must be an object"); return; }
    check(id(outcome.id) && !outcomes.has(outcome.id), p + ".id must be unique and valid");
    if (id(outcome.id)) outcomes.add(outcome.id);
    check(nonempty(outcome.label), p + ".label is required");
    check(nonempty(outcome.next), p + ".next is required (not execution authority)");
    refs(outcome.originRefs, p + ".originRefs", ["request", "scope", "correction"], true, true);
    refs(outcome.constraintRefs, p + ".constraintRefs", ["constraint"], false, true);
    for (const [name, rule] of Object.entries(facets)) {
      const facet = outcome[name];
      const fp = p + "." + name;
      if (!object(facet)) { errors.push(fp + " must be an object"); continue; }
      check(rule.states.includes(facet.state), fp + ".state is invalid");
      check(nonempty(facet.note), fp + ".note is required (include limitations)");
      const known = facet.state !== "unknown";
      const linked = refs(facet.refs, fp + ".refs", rule.roles, known, name === "measurement");
      if (name === "decision" && ["discovery_accepted", "build_accepted"].includes(facet.state)) {
        const a = facet.approval;
        const valid = object(a) && nonempty(a.approver) && nonempty(a.statement)
          && a.stage === facet.state && linked.some((s) => s.id === a.sourceRef);
        check(valid, fp + " requires an explicit approval record for this stage linked to scope authority");
      }
    }
  });

  // Every declared request, constraint and measurement source needs at least one typed disposition.
  // This does not establish that all relevant sources or outcomes have been discovered.
  for (const [key, s] of sources) {
    if (["request", "constraint", "measurement"].includes(s.role)) {
      check(covered.has(key), "declared request, constraint or measurement source has no outcome linkage");
    }
  }

  check(Array.isArray(record.conflicts), "conflicts must be an array (empty if none recorded)");
  (Array.isArray(record.conflicts) ? record.conflicts : []).forEach((conflict, i) => {
    const p = `conflicts[${i}]`;
    if (!object(conflict)) { errors.push(p + " must be an object"); return; }
    const linked = refs(conflict.refs, p + ".refs", null, true);
    check(new Set(linked.map((s) => s.id)).size >= 2, p + " needs two distinct sources");
    check(["open", "resolved_for_scope"].includes(conflict.state), p + ".state is invalid");
    check(nonempty(conflict.note), p + ".note is required (explain resolution or open question)");
    check(nonempty(conflict.remaining), p + ".remaining is required (state uncertainty or none)");
  });
  return errors;
}

function main(args) {
  if (args.length !== 2 || args[0] !== "check") {
    console.error("Usage: node plugin/bin/decision-record.js check <record.json>");
    return 2;
  }
  let record;
  try {
    record = JSON.parse(fs.readFileSync(args[1], "utf8"));
  } catch {
    console.error("Cannot read or parse the specified JSON record.");
    return 1;
  }
  const errors = validate(record);
  if (errors.length) {
    for (const error of errors) console.error(error);
    return 1;
  }
  console.log("PASS: structural checks only; evidence, freshness, completeness and approval not certified.");
  return 0;
}

if (require.main === module) process.exitCode = main(process.argv.slice(2));
module.exports = { validate };
