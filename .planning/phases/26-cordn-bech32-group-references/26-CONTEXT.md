# Phase 26: Cordn Bech32 Group References — Context

**User outcome:** CAHMLS interoperates with Cordn's current checksummed `cordn1…` invitation format everywhere users create, paste, scan, open, or share an invitation.

## Decisions

- **D-01:** Implement the upstream Cordn group-reference specification exactly: Bech32 (not Bech32m), HRP `cordn`, NIP-19-style TLV type `0` UTF-8 `gid`, type `1` raw 32-byte coordinator pubkey, and repeatable type `2` UTF-8 relay hints. Preserve the decoded `gid` byte-for-byte as an opaque delivery identifier.
- **D-02:** New CAHMLS links use `/chat/<cordn1…>?m=…&i=…`. Protocol coordinates move into `cordn1…`; existing display metadata and the CAHMLS admission capability remain outer URL parameters because the Cordn entity does not define them.
- **D-03:** Accept a bare `cordn1…`, canonical `/chat/<cordn1…>`, and an HTTPS wrapper whose fragment begins with the reference or whose `g` query parameter equals the reference. Metadata adjacent to an embedded reference may be consumed only through the existing bounded metadata decoder.
- **D-04:** Preserve legacy `/chat/<gid>?c=<hex|npub|nprofile>&m=…&i=…` decoding. A string beginning with `cordn1` that fails Bech32/checksum/TLV validation must fail closed and must never fall back to a legacy bare `gid`.
- **D-05:** Use `@cordn/core`'s browser-safe published codec when dependency/version/package verification succeeds. Keep the framework-free SDK browser safe and do not import application code into `packages/sdk`.
- **D-06:** Normalize decoded relay hints through CAHMLS's existing WebSocket relay validation and generated links through `shareableRelayUrls`. Duplicate/invalid hints must not alter the exact group ID or coordinator key.
- **D-07:** The format migration applies to copy, QR, room actions, address-bar routing, paste, camera scan, and complete invite messages. Existing visible fields, labels, focus, errors, and layout stay unchanged; the encoded payload changes.
- **D-08:** Verification includes exact codec vectors, malformed inputs, legacy compatibility, external wrappers, browser-created and externally shaped links, plus the pinned upstream Cordn `CliSession` real transport flows required by `AGENTS.md`.
- **D-09:** Repository issue #20 is a separate master-wide release-readiness blocker for current Cordn coordinator pagination/contract drift and is owned by Phase 27 on a separate feature branch/PR. Phase 26 feature development, focused evidence, and the fully exercised current pinned upstream CLI proceed independently first. Once Phase 27 is verified, integrate the published pagination branch into Phase 26 without rewriting published history, base the invite PR on pagination, and rerun every gate before marking the Phase 26 PR ready. Until that stacked run makes `pnpm check:upstream` green, Phase 26 delivery is limited to a clearly labelled draft PR and must not claim a clean global gate, ready-for-review status, or completion.

## Deferred Ideas

- Removing legacy invite decoding after migration evidence exists.
- Adding new Cordn entity types or encoding CAHMLS-only metadata inside reserved TLV fields.
- Changing invite-token admission semantics.

## Research Evidence

- Cordn commit `4754fb63f5f52bb0b7c363dfe823871a7dbc6479` defines the current group reference in `spec/applications/group-ref.md`; `@cordn/core@0.8.0` exports `encodeGroupRef`, `decodeGroupRef`, and `isGroupRef`.
- Cordn Web commit `09242664fb6753bdc30cbed4adbb75fe02f3915c` generates `/chat/<cordn1…>?m=…`, accepts legacy links, and rejects malformed reference-looking IDs without fallback.
- CAHMLS's live `pnpm check:upstream` baseline currently exposes master-wide coordinator pagination/contract drift tracked by issue #20 and owned by Phase 27. It remains a required release gate and blocks Phase 26 completion/ready delivery until the verified published pagination branch is integrated into the invite branch and the complete stacked gate rerun passes.

## Package Legitimacy Audit

| Package | Status | Evidence |
|---|---|---|
| `@cordn/core@0.8.0` | VERIFIED | Official package from the user-named `Cordn-msg/cordn` repository, published with repository metadata pointing to `packages/core`, browser-safe codec tests, MIT license, and the exact implementation/spec being adopted. |

## Non-goals

- No coordinator wire-method or storage-schema change.
- No visual redesign and no new invite metadata.
- No logging of invitation capabilities, private keys, or decrypted content.
