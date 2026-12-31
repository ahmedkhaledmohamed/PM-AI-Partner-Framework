# Optional Khalil evidence-review handoff (source preview)

A decision record can suggest a follow-up without authorizing it. The optional offline handoff prepares one review proposal for a previously selected The Hub artifact. Keep the [decision record](decision-record.md) and actual task authoritative; the proposal is disposable, not a job, approval receipt, or executable instruction.

## Prepare and inspect

From a framework checkout, with a fictional record:

```sh
node plugin/bin/khalil-handoff.js prepare-review \
  framework/examples/saved-search-decision-record.json \
  sharing fictional/docs/sharing.md > /tmp/pm-review.json
```

For real work select the outcome and exact artifact path yourself, using only already-authorized information. The command checks the decision record structure, hashes its exact input bytes and exports only the record ID, hash, outcome ID and selected artifact path. It never reads the artifact, exports record text or approval fields, registers tools or contacts a service. The stdout redirect in this example is the caller's file write, not an automatic workspace change. Keep actual proposals private; even a path can be sensitive.

In a compatible [Khalil](https://github.com/ahmedkhaledmohamed/khalil) checkout, separately review the selected path and run:

```sh
python3 pm_review_preview.py /tmp/pm-review.json --allow-path fictional/docs/sharing.md
```

This checks one exact path selected outside the proposal, rejects unknown fields (including purported approvals or execution parameters), and prints a preview with `executionAllowed: false` and `status: review_required`. It cannot grant access, dispatch a tool, create a pending action, or enter Khalil's execution bus. No environment or connector is configured. This is not an automatic bridge. A fingerprint is not a signature, evidence of actual approval, or an authenticated document reference.

## Version 1 contract

Six exact fields: `version: 1`, `kind: "pm-hub-evidence-review"`, `recordId`, `recordSha256` (lowercase SHA-256 of record bytes), `outcomeId`, `artifactPath`. IDs are 1–80 lowercase ASCII alphanumeric/dot/underscore/hyphen characters, starting alphanumeric. Path is at most 256 ASCII characters, relative, slash-separated, each segment 1–64 ASCII alphanumeric/dot/underscore/hyphen characters starting alphanumeric. No traversal, percent encoding, spaces, absolute paths or URLs; unsupported paths require the ordinary manual process, not rewriting or escaping an actual locator. Exact case matters. PM reads one bounded regular record up to 1 MiB; Khalil accepts one bounded proposal up to 4 KiB. The record validator is structural only. Khalil does not resolve the record hash or verify the artifact exists.

## Separate authorization

If the operator chooses to continue, explicitly establish the authorized Hub session, underlying access and review scope before a separately initiated manual read. Use the [Hub evidence handoff](hub-evidence.md) to review and import an actual snapshot. A changed proposal or record must be reviewed again. Neither record approval nor matching preview scope grants runtime permission. Do not feed the preview into an action dispatcher. Future runtime integration requires separate authenticated approval bound to exact operation, arguments, principal, digest and expiry, explicit tool allowlisting (not name heuristics), enforcement through Khalil's existing execution policy, idempotency/replay tests and audit receipts. No live runtime or authorization path is included here.

This limited experiment addresses the observed manual follow-up boundary, not adoption. Full GitHub CI and real authorized use remain separate. Existing PM commands and installs are unchanged.
