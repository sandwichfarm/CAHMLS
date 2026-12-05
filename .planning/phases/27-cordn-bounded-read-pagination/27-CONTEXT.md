# Phase 27: Cordn Bounded Read Pagination — Context

**User outcome:** Resolve issue #20 in its own pull request so CAHMLS implements current Cordn bounded reads and restores the mandatory live upstream gate.

## Decisions

- **D-01:** Implement the exact Cordn §5.1 model for `msg_fetch_many`, `kp_list`, `welcome_take`, and `join_request_take_many`. `limit` is opt-in and positive; omission retains the complete legacy response and never silently produces a partial page.
- **D-02:** Apply both a whole-response record-count bound and an encoded-record byte budget. Return an oversized record alone, advance past it, and never split, skip, truncate, or repeat it.
- **D-03:** Capture a finite per-stream high-water snapshot on the first bounded request. Continuations echo server-authored state verbatim; inserts after the snapshot remain for a later catch-up/subscription.
- **D-04:** Multi-group results remain in request group order then group-local cursor/insertion order. Page limits are global across the response, and `next` preserves independent positions and high-water bounds for every unfinished group, including an unreached group.
- **D-05:** Message continuation keeps numeric per-group `after` separate from server-owned exclusive `before`. Join-request continuation uses opaque per-group cursors. Key-package and welcome reads use opaque insertion-sequence keysets rather than offsets or record identifiers, so deletion between pages is safe.
- **D-06:** Acks are processed before the first page. Continuations reject acks; cursors reject missing limits; duplicate group IDs reject the request. Acks remain idempotent and splitting them at the request maximum does not change the eventual first real page.
- **D-07:** Add monotonic internal insertion sequences for key packages, welcomes, and join requests, including snapshot serialization/restoration. Legacy snapshots lacking sequences receive deterministic, non-colliding order during migration. The browser SQLite snapshot adapter and localStorage fallback preserve the same domain snapshot behavior as memory.
- **D-08:** `kp_list.search` canonicalizes non-empty hex/npub identities, rejects any invalid member atomically, filters before pagination, keeps global insertion order, and repeats canonical search in every continuation.
- **D-09:** Repair the live parity checker so multiline/refined Zod declarations are compared without weakening method/schema drift detection. Remove/adapt genuinely obsolete method surface only when current upstream requires it, with regression evidence.
- **D-10:** Phase 27 owns only issue #20. It ships a separate pagination branch/PR, runs live parity and current pinned CLI interop plus every repository gate, and hands evidence to an independent verifier after executor work stops.

## Non-goals

- Cordn Bech32 group-reference invitations (Phase 26).
- UI changes, visual review, or changes to MLS encryption/admission semantics.
- Client-derived continuation state, offset pagination, or arbitrary wire extensions.

## Authoritative Evidence

- Cordn `spec/00.md` §5.1 and §5.2 at commit `4754fb63f5f52bb0b7c363dfe823871a7dbc6479`.
- Upstream current contracts and server/storage implementations under `/tmp/cahmls-cordn-reference-26`.
- CAHMLS issue #20, which identifies the live parser failure and actual pagination contract drift.
