## Problem
Repeated resumption of product investigations required manual comparison of pinned source paths before reusing earlier observations. New implementation outside those paths still required separate scope review.

## Decision
Offer a narrow local Git tree-entry comparison for explicitly selected records and commit, without fetching, automatic source discovery, new evidence authority or changes to existing schemas and commands. Unchanged paths do not imply unchanged product behavior. Keep connector-based remote rechecks manual.

## Verification
Use a temporary fictional repository to exercise unchanged, changed, deleted, type-changed, unavailable and unsupported sources, revision mismatch and dirty worktree isolation. Check the existing test suite, bundle, site and evidence fixture. Founder utility and remote automation are not established.
