# Optional product knowledge view (source preview)

A product's understanding develops across multiple decisions and investigations. Link independently maintained [decision records](decision-record.md) to stable product capability IDs, then generate a dated evidence view on demand. This is an experimental navigation layer, not a second fact store, database, or authoritative product model.

The existing task owns the handoff, source systems own facts, approved planning records own scope, and the product catalog/published artifacts remain reader-facing. A capability manifest owns only the human-reviewed grouping and navigation. It does not own implementation status, approval, measurement or next actions.

## Try it

From the framework checkout:

```sh
node plugin/bin/product-knowledge.js view framework/examples/saved-search-knowledge.json
node plugin/bin/product-knowledge.js view framework/examples/saved-search-knowledge.json --capability team-sharing
```

The [fictional manifest](../examples/saved-search-knowledge.json) links the [first saved-search investigation](../examples/saved-search-decision-record.json) and a [fictional prototype follow-up](../examples/saved-search-follow-up-record.json). The earlier inspection did not find a sharing path in its declared scope; the later inspection found a handler in a prototype. Both retain their scope and date, and rollout remains unknown. No automatic conclusion about overall support or priority follows.

## Maintain the minimal navigation map

In an authorized private product workspace, optionally create one manifest at a common parent of the selected task record files. Adapt the example. Keep each decision record beside its existing task, and do not copy the same decision into multiple authoritative artifacts. Store private evidence, paths and manifests only in approved private locations.

| Manifest field | Purpose |
| --- | --- |
| `version` | 1 (experimental format; not a stable API) |
| `productId`, `label` | Stable product identifier and readable name |
| `records[]` | Unique record `id` (matching the record itself), relative JSON `path` |
| `capabilities[]` | Unique capability `id`, readable `label`, `outcomes[]` references |
| Outcome reference | `recordId` and `outcomeId` (scoped to that record) |

Link outcomes deliberately; labels are not identity, and the checker does not infer that similarly named outcomes describe the same capability. One outcome may inform more than one capability without creating another authoritative copy. Duplicate links inside a capability are errors. The full view lists unlinked outcomes for human review rather than silently inventing a mapping.

A record path must be an explicitly specified relative JSON file below the manifest directory. No absolute paths, parent traversal, URL paths, globbing, or symlinked components. The command reads the manifest and all declared record files only, checks each with the existing decision-record validator, then emits JSON to standard output. It does not open `task` or evidence locators, scan a workspace or write any file. The optional capability filter limits the view, not what is read or who can access it; full metadata and sources of associated records remain visible. Authorize all files before including them. A path check is not an access-control system or publication permission.

## Read the view

Each capability contains observations ordered by record date, with the underlying record and outcome IDs, notes, evidence references, proposed next actions and four distinct facets. A separate record list preserves the scoped source statements, dates, revisions and record-level conflicts. Interpret each reference within its own record; identical source IDs in different records need not identify the same evidence. No source-role or approval assertion is upgraded by joining records.

A review signal is emitted when a facet contains different known states. This is a prompt to read the source scope and decide whether the difference reflects evolution, differing populations, or a real contradiction. Unknown states remain unknown. Dates are not decision authority. Identical states do not guarantee agreement, and differing text under the same state is not detected. The command cannot establish source freshness, claim meaning, completeness, logical contradictions or actual authorization. The independent [decision evidence benchmark](https://github.com/ahmedkhaledmohamed/ai-thinking-partner-evals-framework/tree/main/benchmarks/decision-evidence) is a separate evaluation mechanism, not live validation of this view.

When resuming, read the relevant maintained tasks and recheck mutable source revisions. Correct the underlying record before regenerating the view. Preserve stable capability IDs where meaning still matches; adjust explicit links when the owner's grouping changes. Never treat generated output as approval or write it over source records. Review private output before sharing; it may contain sensitive evidence.

## Scope and evaluation

This opt-in source preview preserves existing installations, commands, templates, record format and product catalog. No automatic population, persistence of derived views, database, retrieval service, connector, runtime or hosted application is added. Use the [founder-led evaluation](founder-evaluation.md) to decide whether this navigation view reduces repeat work on actual tasks. Synthetic checks establish mechanical correctness only; owner usefulness and independent judgment remain unvalidated. If the map is not worth maintaining, use the existing Markdown tasks and records instead.
