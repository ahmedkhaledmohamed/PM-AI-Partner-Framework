## Problem
A manual evidence follow-up can be useful without authorizing a connected agent to run a tool. A prior local replay showed the need to distinguish the reviewed source from an actual read.

## Decision
Prepare one bounded opaque review proposal from an explicitly selected decision-record outcome and exact candidate artifact path. Exclude decision approval, source text, tool arguments and execution privileges. Keep installed workflows and authorization unchanged; no automatic handoff.

## Verification
Exercise structural record validation, exact input byte fingerprints, path rejection and the CLI. Compare against Khalil's standalone preview; no runtime or live tool verification.
