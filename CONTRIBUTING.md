# Contribute to the framework

Use a feature branch and reviewed pull request. Follow the repository owner's applicable approval, contribution-record and publication policy. Do not push to the default branch. Merge reviewed pull requests only with explicit owner authorization and applicable checks. Keep private context, company material, conversations, credentials and local account configuration outside the repository.

## Change the maintained source

The current priority is [founder-led usefulness evaluation](framework/core/founder-evaluation.md). The owner has selected bounded optional decision-record, product-knowledge-view, Hub evidence-handoff and Khalil review-preview experiments; further focused changes require observed friction, a completion test and normal review. Avoid generic personas, additional installation infrastructure and mandatory integrations. The [independent usefulness pilot](framework/core/usefulness-pilot.md) is deferred, not passed; its external-usefulness threshold remains intact. Existing proposals remain separate review decisions; this policy neither merges nor withdraws them.

| Change | Source | Verification |
| --- | --- | --- |
| Workspace behavior and source authority | `framework/core/workspace-operating-model.md` | Check consistency with templates, commands and a representative task |
| Scaffold instructions or structure | `framework/templates/workspace/` | Regenerate package copy; run bundle and workspace checks |
| Initialization, diagnostics, recipe export or launch | `plugin/bin/workspace.js` | Test round trips and meaningful failure paths in temporary projects; exclude private bindings/content from recipes |
| Portable imported skill | Reviewed source collection, then explicit export | Read full skill/references; compare export hashes and outcomes |
| Framework-owned specialist skill | `plugin/skills/` | Keep trigger precise, references useful and boundaries explicit; regenerate manifest |
| Website and local decision review | `site/index.html`, `site/decision-review.html`, `site/decision-review.js`; derive published HTML with `node plugin/bin/build-site.js` | Run site checks and inspect desktop/mobile behavior, invalid input and offline privacy |
| Optional decision record | `framework/core/decision-record.md`, `plugin/bin/decision-record.js` and fictional example | Run offline record and CLI tests; compare pinned Git entries in a temporary repo; preserve existing task authority |
| Optional product knowledge view | `framework/core/product-knowledge.md`, `plugin/bin/product-knowledge.js`, fictional records and manifest | Run offline view tests; preserve record-level evidence and avoid inferring current truth |
| Optional Hub evidence handoff | `framework/core/hub-evidence.md`, `plugin/bin/hub-evidence.js`, fictional snapshots | Check bounded input, exact excerpts, role selection and provenance; no live account configuration |
| Optional Khalil review handoff | `framework/core/khalil-review-handoff.md`, `plugin/bin/khalil-handoff.js` | Check exact record fingerprint, explicit outcome/path and proposal-only contract; no runtime configuration |
| Workflow guide | `framework/core/workflows/` | State actual inputs, decision, output and stopping condition |

The retired skill-template directories are navigation only. Do not manually maintain another copy there. See [skill distribution](framework/core/skill-distribution.md) for the explicit local export procedure.

## Skill quality

A skill should improve a distinct repeatable task. Short precise descriptions help routing; full instructions and references supply the procedure only when relevant. Do not require a personality, a fixed count of patterns or mandatory phases for every small request. Keep non-obvious constraints and concrete failure handling; remove repeated generic coaching.

Use fictional examples that do not reproduce private work under changed names. Do not copy third-party plugins or assume their licensing. Distinguish installed capability, inspected source, deployed behavior and measured outcomes.

## Checks

```sh
node --test plugin/test/*.test.js
node plugin/bin/build-workspace-bundle.js --check
node plugin/bin/build-site.js --check
python3 plugin/skills/evidence-backed-specs/scripts/validate_bundle.py plugin/skills/evidence-backed-specs/examples/bundle.json
```

Also verify affected Markdown links and publication content. A clean pattern check does not prove safe disclosure; review binaries, history and repository surfaces before any visibility change. Do not include private findings in a public review comment.

## Release boundary

Tests and source approval do not authorize publishing an npm package, changing visibility, modifying user installations or merging. Inspect a temporary package archive and verify its self-contained commands before a separately approved release. Keep the npm registry explicit and preserve existing user settings.
