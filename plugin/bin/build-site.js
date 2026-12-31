#!/usr/bin/env node
"use strict";
const fs = require("node:fs");
const path = require("node:path");
const { validate } = require("./decision-record-validation.js");
const root = path.resolve(__dirname, "../..");

function read(relative) { return fs.readFileSync(path.join(root, relative), "utf8"); }
function renderReview() {
  const template = read("site/decision-review.html");
  const validator = read("plugin/bin/decision-record-validation.js");
  const example = JSON.parse(read("framework/examples/saved-search-decision-record.json"));
  if (validate(example).length) throw new Error("Fictional review example is not a valid record.");
  const controller = read("site/decision-review.js");
  // JSON is script data, not markup. Prevent a script-end sequence or HTML parsing ambiguity.
  const embeddedExample = JSON.stringify(example).replace(/[<>&\u2028\u2029]/g, c =>
    "\\u" + c.charCodeAt(0).toString(16).padStart(4,"0"));
  const parts = {
    "/*__VALIDATOR__*/": "const validate = (() => { const module = {exports:{}};\n" + validator + "\nreturn module.exports.validate; })();",
    "/*__EXAMPLE__*/": "const EXAMPLE = " + embeddedExample + ";",
    "/*__CONTROLLER__*/": controller
  };
  for (const code of Object.values(parts)) if (/<\/script/i.test(code)) throw new Error("Unsafe inline script boundary.");
  return template.replace(/\/\*__(VALIDATOR|EXAMPLE|CONTROLLER)__\*\//g, marker => parts[marker]);
}
function main(args) {
  if (args.length > 1 || (args[0] && args[0] !== "--check")) {
    console.error("Use build-site.js [--check]"); return 2;
  }
  const outputs = [["docs/index.html", read("site/index.html")], ["docs/decision-review.html", renderReview()]];
  for (const [relative, content] of outputs) {
    const target = path.join(root, relative);
    if (args[0] === "--check") {
      if (!fs.existsSync(target) || fs.readFileSync(target,"utf8") !== content) {
        console.error(relative+" differs from maintained sources; regenerate it."); return 1;
      }
    } else fs.writeFileSync(target,content);
  }
  console.log(args[0] === "--check" ? "Published site and decision reviewer match maintained sources." : "Updated published site and decision reviewer.");
  return 0;
}
if (require.main === module) process.exitCode = main(process.argv.slice(2));
module.exports = { renderReview };
