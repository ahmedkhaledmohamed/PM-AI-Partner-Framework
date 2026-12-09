# Optional activity setup routing

## Problem Framing
The user requested a clear setup entry point while retaining a public framework that does not depend on a private bootstrap repository.

## Approach
The assistant clarified the distinction between the framework initializer, an owner-specific bootstrap and the optional separately pinned activity-review bundle.

## Key Decisions
The framework initializer and recipe remain unchanged. Runtime hooks, private content, account bindings and activity-tool installation are not represented as automatically restored by the core recipe.

## Outcome
The guide describes preserving the optional bundle/checksum and validating native behavior separately. No package release, service installation or global runtime mutation was performed.
