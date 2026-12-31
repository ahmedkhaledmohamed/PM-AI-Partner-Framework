# Optional decision reviewer — first-use source preview

Try the [fictional decision review](https://ahmedkhaledmohamed.github.io/PM-AI-Partner-Framework/decision-review.html) after the source site deploys, or open `docs/decision-review.html` in a browser from a checkout. Click an outcome, inspect its four independent facets, open linked sources, and review record-wide conflicts and the proposed next action. No agent or install is required to see this example.

## Review your own record locally

Obtain the self-contained HTML from a trusted, reviewed framework checkout (the public demo also offers a download). Open it from disk, not a hosted URL, and select an existing version 1 decision-record JSON file. Use only a private authorized location. The public page's local-file input is absent. In the downloaded page, data is read from the explicitly selected file into browser memory, with no connection or storage APIs, no external fonts or scripts, no locator resolution and a restrictive content security policy. Reload or load the example to clear the current record; normal browser/device policies still apply. Do not share your private source file or record to obtain help with the public example.

The viewer uses the same pure structural validator as the existing CLI. It accepts local UTF-8 JSON at most 1 MiB and up to 500 items in each source, outcome and conflict list. The CLI contract is unchanged; these are viewer-specific limits. Invalid inputs show diagnostics rather than leaving the previous record displayed. Data is rendered as text, never as executable markup or external links. Recorded source roles, claims, scope, dates, revision and approval assertions remain explicit, including unknown facets and unresolved uncertainty. A matching structure is not truth, permission, evidence freshness or completeness. A recorded approval is a claim to verify, not execution authority.

## Use the review to resume work

Compare the record with the maintained task and actual source systems; follow the task's handoff, correct the original record when needed, then reopen the revised file. The reviewer does not edit or save decisions, build a knowledge store, invoke a model, connect The Hub or dispatch Khalil. The [decision-record guide](decision-record.md) remains authoritative. For a real owner task, record setup and review friction and whether the viewer helps identify a correction or next action faster than reading JSON/Markdown. No commercial demand or productivity gain follows from a working UI.

## Maintainer verification

Run the existing Node test suite and `node plugin/bin/build-site.js --check`. For real-browser verification with Playwright and Chromium already available, run `node plugin/test/decision-review.browser.cjs` (set `CHROMIUM_PATH` only if a local browser executable is necessary). The browser check uses the fictional record and simulated hosted page; no account or external request is made.
