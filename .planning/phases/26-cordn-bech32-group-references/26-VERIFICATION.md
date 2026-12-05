---
phase: 26-cordn-bech32-group-references
verified: 2026-12-05T13:30:24Z
status: gaps_found
score: 5/6 must-haves verified
behavior_unverified: 0
overrides_applied: 0
gaps:
  - truth: "The integrated invite branch passes the complete required release gate, including live upstream parity."
    status: partial
    reason: "Phase 27 owns Cordn coordinator pagination and the invite branch has not yet been stacked on its verified published branch. The required complete post-integration gate therefore has no evidence yet."
    artifacts:
      - path: ".planning/phases/26-cordn-bech32-group-references/26-CONTEXT.md"
        issue: "D-09 requires the Phase 27 integration and a green stacked rerun before ready delivery."
    missing:
      - "Merge the verified Phase 27 pagination branch into this published invite branch, run every AGENTS.md gate including pnpm check:upstream, and attach terminal evidence."
---

# Phase 26: Cordn Bech32 Group References Verification Report

**Phase Goal:** CAHMLS creates and consumes Cordn's `cordn1…` group references across every invitation entry point without breaking existing shared links or admission behavior.

**Verified:** 2026-12-05T13:30:24Z

**Status:** gaps_found

**Re-verification:** No. This is the pre-stack verification required by D-09. Re-run after Phase 27 is integrated.

## Goal Achievement

### Observable Truths

| # | Truth | Status | Evidence |
| --- | --- | --- | --- |
| 1 | Newly copied and QR-encoded invitations carry exact coordinates in `/chat/cordn1…`. | VERIFIED | `createInviteUrl` calls the published `@cordn/core` encoder with the original gid, lowercase key, and `shareableRelayUrls`. `InvitePanel` gives its result to both clipboard and QR generation. The targeted SDK suite passed 105 tests. |
| 2 | Path links, bare references, HTTPS fragment or `g` wrappers, paste, scan, address-bar, and message cards resolve validated coordinates while malformed candidates fail closed. | VERIFIED | `parseInviteUrl` selects canonical coordinates before outer wrapper data and returns `null` on malformed candidates. It is wired to `InviteRedeemer`, `workspaceIntentFromHref`, `ChatRoute`, `WorkspaceNav`, and `MessageGroup`. Focused unit tests passed 37 tests. The browser suite passed 100 tests, including foreign-link paste and bare-reference camera redemption. |
| 3 | Legacy `/chat/<gid>?c=…` links retain metadata and admission capability. | VERIFIED | Legacy coordinator decoding remains after canonical parsing. Tests cover hex, npub, nprofile, metadata, `i`, malformed coordinators, and local same-shell reopening of a legacy gid larger than the Bech32 TLV limit. |
| 4 | CAHMLS and pinned current Cordn preserve coordinates and complete real membership and encrypted-message flows. | VERIFIED | `scripts/check-cordn-upstream-interop.sh` pins commit `4754fb63f5f52bb0b7c363dfe823871a7dbc6479`. Its independent log shows 3 passing real ContextVM/Nostr paths, including a CAHMLS link decoded by Cordn, a CAHMLS direct invitation, and a Cordn-created reference parsed by CAHMLS, with encrypted messages in both directions. |
| 5 | A separate verifier and UI review examine the entry points and invitation surfaces. | VERIFIED | This report is independently authored. The separate UI report checks the dialog, QR, paste, scan, message card, link wrapping, and responsive states. Its three advisory usability items do not identify a UI-spec failure. |
| 6 | The integrated invite branch passes every required release gate, including live upstream parity. | FAILED | The branch has not yet been stacked on the Phase 27 pagination branch. D-09 explicitly makes that integration and rerun a completion condition. |

**Score:** 5/6 truths verified

### Required Artifacts

| Artifact | Expected | Status | Details |
| --- | --- | --- | --- |
| `packages/sdk/src/client/invite.ts` | Canonical creation, strict extraction and decoding, legacy compatibility | VERIFIED | Imports `encodeGroupRef` and `decodeGroupRef` from `@cordn/core`, separates portable sharing from same-shell navigation, and preserves outer `m` and `i` values. |
| `packages/sdk/tests/invite.test.ts` | Vectors, failures, wrappers, round trips, compatibility | VERIFIED | 105 focused tests passed. It covers wrong checksums, invalid TLV structures, wrappers, relay handling, metadata, legacy parsing, and oversized legacy gids. |
| `tests/e2e/workspace-lifecycle.spec.ts` | Normal browser entry points | VERIFIED | The completed pre-stack browser gate exited successfully with 100 passing Chromium tests. Relevant cases cover generated canonical links, foreign Cordn paste, invalid paste feedback, same-shell retention, and bare camera scans. |
| `packages/sdk/tests/cordn-upstream-interop.test.ts` | Cross-client codec and real transport proof | VERIFIED | Uses an upstream `CliSession` and upstream `encodeGroupRef` or `decodeGroupRef`, instead of CAHMLS on both sides. |
| `src/components/InviteRedeemer.svelte` | Validated current-shell paste and scan redemption | VERIFIED | It parses before navigation and calls `createSameShellAutoJoinHref`, which retains validated incoming relay hints without trusting a foreign wrapper origin. |

### Key Link Verification

| From | To | Via | Status | Details |
| --- | --- | --- | --- | --- |
| SDK invite codec | `@cordn/core` | `encodeGroupRef` and `decodeGroupRef` | WIRED | Direct runtime imports in `packages/sdk/src/client/invite.ts`. |
| `createInviteUrl` | `parseInviteUrl` | Canonical path plus `m` and `i` | WIRED | The focused round-trip tests pass. |
| Invite redeemer | `createSameShellAutoJoinHref` | Decoded `ChatInvite` | WIRED | `InviteRedeemer` parses first, then rebuilds an active-shell route. |
| Upstream `encodeGroupRef` | CAHMLS `parseInviteUrl` | Pinned current real transport test | WIRED | The Cordn-origin invitation test passed in the independent upstream suite. |

### Data-Flow Trace

| Surface | Data source | Flow | Status |
| --- | --- | --- | --- |
| Copy and QR | `createInviteUrl` result | `InvitePanel` assigns the same value to clipboard and QR generation | FLOWING |
| Paste and camera | textbox or `BarcodeDetector.rawValue` | `redeem` parses, rebuilds same-shell auto-join href, and invokes app navigation | FLOWING |
| Message invite card | `StoredMessage.content` | `parseInviteMessage` returns a `ChatInvite` only for complete validated input, then invokes the existing join action | FLOWING |
| External wrapper route | browser URL or history state | `workspaceIntentFromHref` validates and rebuilds an active-shell href | FLOWING |

### Behavioral Spot-Checks

| Behavior | Command or evidence | Result | Status |
| --- | --- | --- | --- |
| Codec, wrappers, legacy support, malformed rejection | `pnpm --filter @cahmls/sdk exec vitest run tests/invite.test.ts --reporter=dot` | 105 passed | PASS |
| App routing and same-shell redemption | `pnpm exec vitest run tests/unit/chat-invite.test.ts tests/unit/chat-room-navigation.test.ts tests/unit/workspace-route.test.ts --reporter=dot` | 37 passed | PASS |
| Browser invitation entry points | recorded `pnpm test:e2e --workers=3` | 100 passed in 7.5 minutes | PASS |
| Pinned upstream Cordn transport | recorded `pnpm test:upstream-interop` | 3 passed | PASS |

### Probe Execution

No phase-declared or repository `probe-*.sh` script exists for this phase.

### Requirements Coverage

| Requirement | Source plan | Status | Evidence |
| --- | --- | --- | --- |
| GRREF-01 | 26-01 | SATISFIED | Canonical encoder plus codec round-trip and portable relay tests. |
| GRREF-02 | 26-01, 26-02 | SATISFIED | Canonical, bare, fragment, and query extraction in SDK and browser routing. |
| GRREF-03 | 26-01 | SATISFIED | Legacy coordinator, metadata, capability, and oversized-id navigation coverage. |
| GRREF-04 | 26-01 | SATISFIED | Bad checksum, invalid TLV, wrong structure, and no-fallback tests. |
| GRREF-05 | 26-02 | SATISFIED | Copy, QR, paste, camera, address-bar, room-action, and message-card wiring and browser evidence. |
| GRREF-06 | 26-02 | SATISFIED | Published codec dependency and current pinned upstream CLI interoperability. |

### Anti-Patterns Found

No blocker debt markers, stubs, hardcoded invitation payloads, or sensitive invitation data in new logs, fixtures, or snapshots were found in Phase 26 files. The codebase-memory graph was used at verification tier and its direct evidence paths have no recorded coverage gaps. Its indexed branch source predates the invite branch, so all material conclusions above use current-worktree source and runtime evidence.

### UI Review

The separate [UI review](/Users/sandwich/Develop/CAHMLS-cordn-invites/.planning/ui-reviews/26-cordn-bech32-group-references-UI-REVIEW.md) records bounded warnings about long-link inspection, QR-control sizing, and transient redemption progress. The review found no UI-spec breach. Preserve those suggestions as follow-up work if product priority warrants them.

## Gaps Summary

The invitation behavior is implemented and independently evidenced. Delivery remains blocked by the explicit D-09 integration condition. Phase 27 must first provide the coordinator pagination branch, then the invite branch must merge it without rewriting published history and rerun the complete repository and upstream gates. This report must be re-verified against that stack before Phase 26 can be marked complete.

---

_Verified: 2026-12-05T13:30:24Z_

_Verifier: gsd-verifier_
