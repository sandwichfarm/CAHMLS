# Phase 26 browser and transport evidence

The room dialog and QR share a URL whose path contains the Cordn group reference. Guests can paste a reference, open a web link, or scan a bare code. The workspace rebuilds a validated invite on the current shell while retaining the incoming WebSocket hints. Existing room actions continue to filter outgoing relay hints.

- `b695a0e` updates shell navigation and documents the formats.
- `1564ea2` exercises the browser surfaces. The foreign-link test builds its input with the published Cordn codec from the host room's public coordinates and verifies the guest stored the same group, key, and relay. The camera test redeems the bare reference.
- `08e9ceb` exercises both directions with the codec and CLI from Cordn commit `4754fb63` over the real ContextVM/Nostr transport. All three join and direct invitation paths exchanged encrypted messages in both directions.

On the invite branch, lint, both TypeScript checks, unit tests (1,746 passed), SDK coverage (100% across all four measures), package verification, JSR dry run, docs, and build passed. The first completed Chromium run had 99 passes and one timeout waiting for the old-link guest to connect. Routing its advertised relay through the test's own relay removed the public-network dependency. That test passed in isolation and the full suite is rerunning.

The live parity gate exposed pre-existing coordinator pagination drift tracked by [issue #20](https://github.com/sandwichfarm/CAHMLS/issues/20). Final transport and repository gates run again after integration with the pagination branch. Independent UI review covers the existing dialog, QR, paste, and message surfaces. Independent requirement verification follows integration.
