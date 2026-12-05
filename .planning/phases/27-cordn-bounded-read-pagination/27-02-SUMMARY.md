---
phase: 27-cordn-bounded-read-pagination
plan: 02
subsystem: sdk-coordinator-wire
tags: [cordn, pagination, keyset, zod, coordinator]
dependency_graph:
  requires: [27-01]
  provides: [bounded-coordinator-read-adapters, current-cordn-pagination-schemas]
  affects: [sdk-client, upstream-interop, coordinator-server]
tech_stack:
  added: []
  patterns: [opt-in-bounded-read, opaque-snapshot-cursor, global-record-byte-budget]
key_files:
  created: []
  modified:
    - packages/sdk/src/contracts/index.ts
    - packages/sdk/src/server/coordinatorMethods.ts
    - packages/sdk/tests/coordinator-methods.test.ts
decisions:
  - Preserve CAHMLS legacy unbounded calls while making Cordn-compatible bounded reads opt-in through limit.
  - Carry opaque exclusive sequence bounds in continuations to keep pagination finite despite inserts or deletes.
  - Canonicalize kp_list search references to lowercase hex before filtering and pagination.
metrics:
  tasks_completed: 2
  focused_tests: 214
status: complete
---

# Phase 27 Plan 02: Bounded Coordinator Wire Adapters Summary

Cordn-compatible bounded reads now cover key packages, welcomes, join requests, and multi-group messages while CAHMLS legacy complete responses remain unchanged when `limit` is omitted.

## Delivered

- Added current Cordn request limits, continuation schemas, duplicate-group validation, and byte-safe payload limits.
- Added a shared count-and-encoded-byte collector with oversized-record progress and opaque snapshot cursors.
- Implemented finite `kp_list`, `welcome_take`, `join_request_take_many`, and `msg_fetch_many` adapter paths over Plan 01 iterators.
- Preserved CAHMLS `invite_token` and `since_epoch` compatibility fields, while canonicalizing exact hex/npub key-package filters.
- Added regression coverage for legacy calls, filters, acknowledgements, deletion, cross-group continuations, byte cutoffs, and validation rules.

## Verification

- `pnpm --filter @cahmls/sdk exec vitest run tests/coordinator-methods.test.ts tests/coordinator.test.ts tests/cordn-conformance.test.ts --reporter=dot` — 221 passed.
- `pnpm --filter @cahmls/sdk typecheck` — passed.
- `pnpm sdk:coverage` — 100% statements, branches, functions, and lines.
- JSR `deno publish --dry-run` — passed without slow public types.
- `pnpm check:upstream` — matched all 11 methods and 12 wire schemas at Cordn `4754fb63f5f52bb0b7c363dfe823871a7dbc6479`.
- `pnpm test:upstream-interop` — 4 remote Cordn interoperability scenarios passed.
- `git diff --check` — passed.

## Commits

- `3939344` — feat(27-02): add bounded coordinator read adapters
- `e40f9a4` — test(27-02): cover coordinator page boundaries
- `910fb2b` — fix(27-02): complete bounded read pagination

## Deviations from Plan

### Auto-fixed Issues

1. [Rule 1 - Correctness] Filter bounded key-package pages before collection
- **Found during:** Task 2 adapter review.
- **Issue:** Filtering mapped page items after collection would spend global count and byte budgets on nonmatching records.
- **Fix:** Lazily filter storage records by canonical identity before the shared collector.
- **Files modified:** `packages/sdk/src/server/coordinatorMethods.ts`
- **Commit:** `3939344`

2. [Rule 1 - Regression coverage] Use distinct requesters for independent join-request continuations
- **Found during:** Task 2 test execution.
- **Issue:** Storage intentionally coalesces repeated join requests from one requester, so a test could not establish two pending records with Alice alone.
- **Fix:** Used Bob for the second request and asserted both group continuations.
- **Files modified:** `packages/sdk/tests/coordinator-methods.test.ts`
- **Commit:** `e40f9a4`

3. [Rule 1 - Pagination] Avoid empty terminal continuation pages
- **Found during:** Task 2 integration preflight.
- **Issue:** An exact page in one group followed only by empty groups could emit a `next` request that returned no records.
- **Fix:** Let the collector inspect each later group and emit a continuation only when a snapshot record remains.
- **Files modified:** `packages/sdk/src/server/coordinatorMethods.ts`, `packages/sdk/tests/coordinator-methods.test.ts`
- **Commit:** `910fb2b`

4. [Rule 3 - Publication] Restore JSR public type and full-coverage gates
- **Found during:** Package dry run and full coverage verification.
- **Issue:** Refined public Zod schemas lacked declaration-safe annotations, and new defensive page paths were not fully covered.
- **Fix:** Added explicit schema and handler declarations plus focused regression vectors for cursor, filtering, acknowledgements, and continuations.
- **Files modified:** `packages/sdk/src/contracts/index.ts`, `packages/sdk/src/server/coordinatorMethods.ts`, `packages/sdk/tests/coordinator-methods.test.ts`
- **Commit:** `910fb2b`

## Self-Check: PASSED

- Contract, adapter, and regression test files exist in commits `3939344`, `e40f9a4`, and `910fb2b`.
- All listed commits are present on `feat/cordn-pagination`.
