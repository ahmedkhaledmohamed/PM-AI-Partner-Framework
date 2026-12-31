#!/usr/bin/env node
"use strict";

// Read-only structural validator. It never opens locators, grants approval or verifies claims.
const fs = require("node:fs");

const { validate } = require("./decision-record-validation.js");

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
