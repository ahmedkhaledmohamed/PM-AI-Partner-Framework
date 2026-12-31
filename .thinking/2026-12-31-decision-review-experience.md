## Problem
The product's structured record is useful for machines but difficult for a first-time reader to review without setup; real decision replays required manual inspection of raw JSON and source references.

## Decision
Make the first experience a fictional decision review reachable from the existing landing page. Produce a self-contained offline reviewer using the maintained structural validator. Actual private records can be explicitly selected only from the local file copy. No data persistence, model invocation, new schema, live connector, runtime approval or account system.

## Verification
Check existing CLI behavior, generated HTML parity, sample, local record rendering, source navigation, diagnostics, hostile strings, reset, hosted private-import exclusion and offline behavior. Founder usefulness and live deployment remain separate gates.
