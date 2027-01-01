#!/usr/bin/env node
"use strict";

// Compare committed tree entries only, never open a locator, fetch, or change a checkout.
const fs = require("node:fs");
const { spawnSync } = require("node:child_process");
const { createHash } = require("node:crypto");
const { validate } = require("./decision-record-validation");
const MAX_BYTES = 1024 * 1024;
const sha = value => typeof value === "string" && /^[0-9a-f]{40}$(?![\s\S])/.test(value);
const repoName = value => /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$(?![\s\S])/.test(value) &&
  value.split("/").every(s => s !== "." && s !== "..");
const safePath = value => value.length <= 512 &&
  value.split("/").every(s => /^[A-Za-z0-9_.-]+$(?![\s\S])/.test(s) && s !== "." && s !== "..");

function readRecord(file) {
  const fd = fs.openSync(file, fs.constants.O_RDONLY | fs.constants.O_NONBLOCK);
  try {
    const stat = fs.fstatSync(fd);
    if (!stat.isFile() || stat.size > MAX_BYTES) throw Error("expected bounded regular record");
    const raw = Buffer.alloc(MAX_BYTES + 1);
    let n = 0;
    while (n < raw.length) {
      const count = fs.readSync(fd, raw, n, raw.length - n, null);
      if (!count) break;
      n += count;
    }
    if (n > MAX_BYTES) throw Error("record too large");
    return raw.subarray(0, n);
  } finally { fs.closeSync(fd); }
}

function compare(raw, checkout, repository, target) {
  if (!Buffer.isBuffer(raw) || raw.length > MAX_BYTES) throw Error("invalid record size");
  if (!repoName(repository) || !sha(target)) throw Error("expected owner/repo and full SHA-1 target commit");
  const record = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(raw));
  if (validate(record).length || record.sources.length > 100) throw Error("invalid record or more than 100 sources");
  const cwd = fs.realpathSync(checkout);
  const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith("GIT_")));
  Object.assign(env, { GIT_ALLOW_PROTOCOL: "", GIT_TERMINAL_PROMPT: "0", GIT_CONFIG_NOSYSTEM: "1" });
  function git(args) {
    const result = spawnSync("git", ["--no-lazy-fetch", "--no-replace-objects", "--no-optional-locks",
      "--literal-pathspecs", ...args], { cwd, env, encoding: "utf8", timeout: 2000, maxBuffer: 65536 });
    return result.status === 0 ? result.stdout : null;
  }
  const commits = new Map(), entries = new Map();
  function commit(rev) {
    if (!commits.has(rev)) commits.set(rev, git(["cat-file", "-t", rev]) === "commit\n");
    return commits.get(rev);
  }
  if (!commit(target)) throw Error("target commit unavailable locally (requires Git with --no-lazy-fetch)");
  function entry(rev, path) {
    const key = rev + ":" + path;
    if (!entries.has(key)) {
      const output = git(["ls-tree", "--full-tree", "-z", rev, "--", path]);
      let result = { kind: "unavailable" };
      if (output === "") result = { kind: "missing" };
      else if (output !== null) {
        const match = /^(100644|100755) blob ([0-9a-f]{40})\t([^\0]+)\0$/.exec(output);
        if (match && match[3] === path) result = { kind: "file", mode: match[1], blob: match[2] };
        else result = { kind: "unsupported" };
      }
      entries.set(key, result);
    }
    return entries.get(key);
  }
  const prefix = "https://github.com/" + repository + "/blob/";
  const observations = record.sources.map(source => {
    const base = { sourceId: source.id, revision: source.revision };
    const unknown = reason => ({ ...base, status: "unverified", reason });
    if (!source.locator.startsWith(prefix)) return unknown("locator outside selected repository or unsupported");
    const suffix = source.locator.slice(prefix.length), i = suffix.indexOf("/");
    const rev = suffix.slice(0, i), path = suffix.slice(i + 1);
    if (i < 0 || !sha(rev) || rev !== source.revision || !safePath(path)) return unknown("requires matching pinned SHA and literal path");
    if (!commit(rev)) return unknown("recorded commit unavailable locally");
    const before = entry(rev, path), after = entry(target, path);
    if (before.kind !== "file") return unknown("recorded path not verified as a regular committed file");
    if (after.kind === "unavailable") return unknown("target tree entry unavailable locally");
    const status = after.kind === "missing" ? "missing_at_target" : after.kind !== "file" ? "type_changed" :
      before.blob === after.blob && before.mode === after.mode ? "unchanged" : "changed";
    return { ...base, path, status, before, after };
  });
  return { version: 1, recordId: record.id, recordSha256: createHash("sha256").update(raw).digest("hex"),
    repository, target, scope: "Local committed tree entries only; repository mapping is caller-supplied. No truth, deployment, freshness or approval certification.", observations };
}

function main(args) {
  if (args.length !== 4) {
    console.error("Usage: node plugin/bin/source-refresh.js <record.json> <local-checkout> <owner/repo> <target-commit-sha>");
    return 2;
  }
  try {
    console.log(JSON.stringify(compare(readRecord(args[0]), ...args.slice(1)), null, 2));
    return 0;
  } catch {
    console.error("Cannot compare evidence: invalid input or target commit unavailable locally.");
    return 1;
  }
}
if (require.main === module) process.exitCode = main(process.argv.slice(2));
module.exports = { compare };
