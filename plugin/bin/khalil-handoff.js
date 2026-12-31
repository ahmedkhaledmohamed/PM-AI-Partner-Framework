#!/usr/bin/env node
"use strict";

// Proposal only: no network, tool registration, invocation or approval.
const fs = require("node:fs");
const { createHash } = require("node:crypto");
const { validate } = require("./decision-record.js");

const MAX_RECORD_BYTES = 1024 * 1024;
const stableId = value => typeof value === "string" && /^[a-z0-9][a-z0-9._-]{0,79}$(?![\s\S])/.test(value);
const artifactPath = value => typeof value === "string" && value.length <= 256 &&
  value.split("/").every(part => /^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$(?![\s\S])/.test(part));

function prepareProposal(raw, outcomeId, path) {
  if (!Buffer.isBuffer(raw) || !raw.length || raw.length > MAX_RECORD_BYTES) throw Error("invalid record size");
  if (!stableId(outcomeId) || !artifactPath(path)) throw Error("invalid outcome ID or artifact path");
  // Fatal UTF-8 decode prevents silently hashing different bytes than were parsed.
  const record = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(raw));
  if (validate(record).length || !stableId(record.id) || !record.outcomes.some(o => o.id === outcomeId)) {
    throw Error("record failed structural checks or outcome is absent");
  }
  return {
    version: 1, kind: "pm-hub-evidence-review",
    recordId: record.id,
    recordSha256: createHash("sha256").update(raw).digest("hex"),
    outcomeId, artifactPath: path,
  };
}

function readRecord(path) {
  const fd = fs.openSync(path, fs.constants.O_RDONLY | fs.constants.O_NONBLOCK);
  try {
    const stat = fs.fstatSync(fd);
    if (!stat.isFile() || stat.size > MAX_RECORD_BYTES) throw Error("expected bounded regular record file");
    const raw = Buffer.alloc(MAX_RECORD_BYTES + 1);
    let n = 0;
    while (n < raw.length) {
      const read = fs.readSync(fd, raw, n, raw.length - n, null);
      if (!read) break;
      n += read;
    }
    return raw.subarray(0, n);
  } finally { fs.closeSync(fd); }
}

function main(args) {
  if (args.length !== 4 || args[0] !== "prepare-review") {
    console.error("Usage: node plugin/bin/khalil-handoff.js prepare-review <record.json> <outcome-id> <exact-hub-artifact-path>");
    return 2;
  }
  try {
    console.log(JSON.stringify(prepareProposal(readRecord(args[1]), args[2], args[3]), null, 2));
    return 0;
  } catch {
    console.error("Cannot prepare review: invalid input, record, outcome or path.");
    return 1;
  }
}
if (require.main === module) process.exitCode = main(process.argv.slice(2));
module.exports = { prepareProposal };
