---
phase: 26-cordn-bech32-group-references
plan: 01
subsystem: sdk-invites
tags: [cordn, bech32, invites, sdk, compatibility]
requires: []
provides: [canonical-cordn-group-reference-codec, legacy-invite-compatibility]
affects: [chat-routing, invite-redemption, room-navigation]
tech-stack:
  added: ["@cordn/core@0.8.0", "@scure/base@2.2.0 (test-only)"]
  patterns: [official-codec, strict-candidate-decoding, legacy-reader-compatibility]
key-files:
  modified:
    - packages/sdk/src/client/invite.ts
    - packages/sdk/tests/invite.test.ts
    - tests/unit/chat-invite.test.ts
decisions:
  - "createRoomNavigationUrl(origin, invite) retains validated ws/wss hints for same-shell routes; createInviteUrl remains the portable, filtered public-share writer."
  - "Canonical path coordinates take precedence over outer g/hash wrapper coordinates and malformed cordn1 candidates never fall back to legacy gids."
metrics:
  tasks_completed: 2
  sdk_coverage: "100% statements, branches, functions, and lines"
status: complete
---

# Phase 26 Plan 01: Cordn Bech32 Group References Summary

CAHMLS SDK invitations now emit and strictly parse official Cordn `cordn1…` Bech32/TLV group references while preserving metadata, admission tokens, same-shell relay hints, and legacy link support.

## Completed Tasks

1. Canonical codec tracer — `40098ce`, `628ece7`
2. External, malformed, and legacy parsing coverage — `b8f879f`, `6dd447a`

## Decisions Made

- Added `createRoomNavigationUrl(origin, invite)` for internal same-shell navigation. It keeps validated incoming `ws:` and `wss:` hints; portable `createInviteUrl` continues to use `shareableRelayUrls` so stored-room/public links do not leak local relay hints.
- Delegated Bech32 and TLV validation to the direct, browser-safe `@cordn/core@0.8.0` dependency. The test-only `@scure/base` helper constructs independent malformed TLV vectors.
- Accept both HTTP and HTTPS URL wrappers, matching canonical link support and Cordn Web behavior, while rejecting non-web schemes.

## Verification

- `pnpm --filter @cahmls/sdk test:coverage` — 39 passed test files, 1 skipped; 1,554 passed tests, 3 skipped; 100% statements, branches, functions, and lines.
- `pnpm --filter @cahmls/sdk typecheck` — passed.
- `pnpm --filter @cahmls/sdk exec vitest run tests/invite.test.ts` — 104 passed.
- `pnpm exec vitest run tests/unit/chat-invite.test.ts` — 24 passed.
- `pnpm sdk:verify-package` — passed; verified 10 entry points and 163 packed files.
- `git diff --check` — passed.

## Deviations from Plan

### Auto-fixed Issues

1. [Rule 1 - Compatibility] Permit HTTP URL wrappers
   - **Found during:** Task 2 verification.
   - **Issue:** Restricting `g`/fragment wrappers to HTTPS contradicted existing canonical HTTP development-shell support and Cordn Web behavior.
   - **Fix:** Accept both HTTP and HTTPS wrappers, maintaining the pre-existing non-web scheme rejection.
   - **Files modified:** `packages/sdk/src/client/invite.ts`, `packages/sdk/tests/invite.test.ts`.
   - **Commit:** `6dd447a`.

## Known Stubs

None.

## Self-Check: PASSED

- `packages/sdk/src/client/invite.ts` and both invite test suites exist.
- Commits `40098ce`, `628ece7`, `b8f879f`, and `6dd447a` exist on the feature branch.
