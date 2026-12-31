#!/usr/bin/env node
"use strict";

// Prepare one candidate source entry from an explicitly selected Hub snapshot.
// No network, discovery, file writes, role inference, or approval.
const fs = require("node:fs");
const { createHash } = require("node:crypto");

const MAX_TEXT_BYTES = 256 * 1024;
const MAX_INPUT_BYTES = 2 * 1024 * 1024;
const roles = new Set(["request", "scope", "implementation", "rollout", "measurement", "constraint", "tracker", "correction"]);
const text = v => typeof v === "string" && v.trim().length > 0;
const object = v => v !== null && typeof v === "object" && !Array.isArray(v);
const id = v => text(v) && /^[a-z0-9][a-z0-9._-]*$/.test(v);
const digest = v => createHash("sha256").update(v, "utf8").digest("hex");
const need = (ok, message) => { if (!ok) throw new Error(message); };
function iso(v) {
  if (typeof v !== "string") return false;
  const t = Date.parse(v);
  return Number.isFinite(t) && new Date(t).toISOString() === v;
}
function readJson(file) {
  const stat = fs.statSync(file);
  need(stat.isFile() && stat.size <= MAX_INPUT_BYTES, "input must be a bounded regular JSON file");
  const raw = fs.readFileSync(file);
  need(raw.length <= MAX_INPUT_BYTES, "input too large");
  return JSON.parse(raw.toString("utf8"));
}

function prepareSource(snapshot, review) {
  need(object(snapshot) && snapshot.version === 1 && snapshot.provider === "the-hub" &&
    snapshot.kind === "indexed-text" && snapshot.sourceRevision === null, "unsupported indexed evidence envelope");
  need(text(snapshot.path) && !/[\r\n\0]/.test(snapshot.path), "invalid artifact path");
  need(text(snapshot.content) && Buffer.byteLength(snapshot.content, "utf8") <= MAX_TEXT_BYTES,
    "indexed text is empty or too large");
  need(typeof snapshot.contentSha256 === "string" && digest(snapshot.content) === snapshot.contentSha256,
    "indexed text hash mismatch");
  need(iso(snapshot.indexedAt) && iso(snapshot.modifiedAt) && iso(snapshot.retrievedAt) &&
    snapshot.indexedAt <= snapshot.retrievedAt, "invalid indexed evidence timestamps");
  need(object(review) && review.expectedPath === snapshot.path &&
    review.expectedContentSha256 === snapshot.contentSha256, "review does not match selected path and text hash");
  need(id(review.id) && roles.has(review.role), "review requires source ID and explicit source role");
  need(text(review.scope) && text(review.excerpt) && snapshot.content.includes(review.excerpt),
    "review requires bounded scope and an exact excerpt from indexed text");

  // The reviewed excerpt is from indexed text, not necessarily the original bytes.
  // Keep the fingerprint in scope, not revision; a hash is not a source revision.
  return {
    id: review.id,
    role: review.role,
    locator: "the-hub:" + snapshot.path,
    scope: review.scope + "; indexed text only; SHA-256 " + snapshot.contentSha256 +
      "; indexed " + snapshot.indexedAt + "; file modification recorded " + snapshot.modifiedAt +
      "; retrieved " + snapshot.retrievedAt + "; live source revision and freshness not verified",
    statement: review.excerpt,
    observedOn: snapshot.retrievedAt.slice(0, 10),
    revision: null,
  };
}

function main(args) {
  if (args.length !== 3 || args[0] !== "prepare-source") {
    console.error("Usage: node plugin/bin/hub-evidence.js prepare-source <snapshot.json> <review.json>");
    return 2;
  }
  try {
    console.log(JSON.stringify(prepareSource(readJson(args[1]), readJson(args[2])), null, 2));
    return 0;
  } catch (e) {
    // Avoid printing JSON parse excerpts or source contents from private inputs.
    console.error("Cannot prepare source: " + (e instanceof SyntaxError ? "invalid JSON" : e.message));
    return 1;
  }
}
if (require.main === module) process.exitCode = main(process.argv.slice(2));
module.exports = { prepareSource };
