# Optional product decision record (source preview)

Keep a product investigation useful across sessions, without making a new decision store. The optional version 1 JSON record is a dated, reviewable projection of a task's product evidence and decisions, not a replacement for the [Markdown task](../templates/workspace/working/task.md), approved planning records, tracker or source systems. It is an experimental format, not a stable integration API.

## Try it without changing your setup

From a framework checkout, run the read-only checker against the [fictional saved-search record](../examples/saved-search-decision-record.json):

```sh
node plugin/bin/decision-record.js check framework/examples/saved-search-decision-record.json
```

For a real task with sufficient complexity, create a JSON record alongside the existing task document in your authorized private workspace (for example, `working/search-decision.json`). Adapt the fictional structure; do not copy fictional facts into real work. Link it from the task and set `task` to the maintained task document. Run the same checker with the actual path. No initialization, migration, dependency install, network access, or connector is required. The checker reads only the explicitly named JSON file, prints diagnostics, and does not write to any workspace. Do not commit sensitive records in this public repo; folder names do not guarantee privacy. Source locators and notes can themselves be sensitive.

## Record contract

| Field | Meaning |
| --- | --- |
| `version`, `id`, `task`, `question`, `asOf` | Version 1, stable record ID, task locator, decision question and date of projection |
| `sources[]` | Unique ID, role, locator, scope, statement, observation date and revision (explicit null if unknown) |
| `outcomes[]` | Stable ID, label, origin references, applicable constraint references, four independent facets, proposed next action |
| `conflicts[]` | At least two relevant source references, open or resolved-for-scope state, explanation and remaining uncertainty |

Source roles: `request`, `scope`, `implementation`, `rollout`, `measurement`, `constraint`, `tracker`, `correction`. Dates use YYYY-MM-DD. Stable IDs use lowercase letters, digits, periods, underscores or hyphens, beginning with a letter or digit. Source locators are descriptive references; the checker does not resolve them. An optional [Hub evidence handoff](hub-evidence.md) can prepare a candidate from a selected indexed snapshot. Record bounded inspection scope and observation date even if a revision is unavailable; do not invent one.

Each outcome has `behavior`, `rollout`, `measurement` and `decision` objects with `state`, `note`, and source-ID array `refs`. Only the indicated source role can support a known state. Unknowns require a note, not invented evidence. Separate `originRefs` (request, scope or correction) and `constraintRefs` (constraint) preserve why the outcome exists and what must hold.

| Facet | States | Supporting role |
| --- | --- | --- |
| Behavior | unknown, present_in_scope, not_found_in_scope | implementation |
| Rollout | unknown, enabled_in_scope, disabled_in_scope | rollout |
| Measurement | unknown, coverage_incomplete, observed_in_scope | measurement |
| Decision | unknown, not_selected, discovery_accepted, build_accepted | scope |

An accepted discovery or build decision additionally requires an `approval` with `stage` (matching the facet state), `approver`, `statement` and `sourceRef` (a linked scope source ID). This captures asserted provenance, not authorization. A reviewer must examine whether the actual owner statement supports the stated stage. Missing telemetry must not imply absent behavior. A tracker is not scope authority. Keep corrections and conflicts rather than flattening them into a new narrative. The checker requires every declared request, constraint and measurement source to be linked to an outcome; it cannot know what has been omitted from the source list.

## Resume and review

Read the maintained task and its record together. Reinspect mutable sources before relying on their dated claims. Update authoritative artifacts first, then revise the projection, preserve stable IDs where the underlying outcomes still match and recheck. The task retains the handoff, verification, unresolved owner decisions and authorization boundaries. No record state, command success or derived view authorizes external writes, publication or commitment.

### Optional Git source refresh

For a record containing pinned GitHub file locators, compare the recorded tree entries against a specific commit in an existing authorized local Git checkout:

```sh
node plugin/bin/source-refresh.js record.json /path/to/local-checkout owner/repo TARGET_FULL_COMMIT_SHA
```

Requires a local Git supporting `--no-lazy-fetch`, already-available SHA-1 commits, and an explicit owner/repo-to-checkout mapping supplied by the caller. The command never fetches, follows remote locators, reads file contents, changes the working tree, or updates the record. It emits a JSON report to stdout for at most 100 sources in a valid record of at most 1 MiB. Only exact `https://github.com/owner/repo/blob/<40-lowercase-hex-SHA>/<literal-path>` locators with a matching source revision and conservative ASCII path segments (letters, digits, underscore, dot and hyphen; no traversal or line fragments) qualify.

- `unchanged`: same committed regular-file blob and mode at both revisions. This does not establish that other relevant files are unchanged.
- `changed`: different committed regular-file blob or mode.
- `missing_at_target`: regular file in the recorded tree, exact path absent in target tree; no rename inference.
- `type_changed`: target path is not a matching regular-file entry.
- `unverified`: unsupported locator, other repository, missing recorded commit, missing original file or unavailable tree entry; manually review.

A target commit that cannot be located fails the command. The target need not be newer or deployed; it is only the selected revision. A caller must check the actual repository identity, relevant additions outside previously recorded paths, changed claims, approval, and runtime evidence. The report is disposable; the original task and record remain authoritative. No network or connector is needed. This does not automate remote GitHub source discovery or replace The Hub.

The checker catches selected structural mistakes, not source truth, freshness, confidentiality, full outcome coverage or semantic support. It intentionally cannot detect every incorrect claim with a valid link. Human review remains required. The independent [decision evidence benchmark](https://github.com/ahmedkhaledmohamed/ai-thinking-partner-evals-framework/tree/main/benchmarks/decision-evidence) provides an opt-in evaluation fixture; live independent judgment has not been established.

For a product with multiple records, optionally link reviewed outcomes through the [product knowledge view](product-knowledge.md). The map owns navigation only; the task and original evidence remain authoritative.

## Evaluation and compatibility

This is an opt-in source-preview addition. Existing workspace CLI commands, templates, skills and installations are unchanged. There is no release, database, automatic extraction, background processing, integration or hosted service. Use the [founder-led evaluation](founder-evaluation.md) before broadening the format. The framework may remain a guide if the record adds maintenance cost without improving real investigations.
