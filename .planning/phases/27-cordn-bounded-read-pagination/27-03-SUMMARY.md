# Phase 27 client and upstream verification

`ChatCoordinatorClient` follows each server-provided continuation to exhaustion before returning a result. It rejects a repeated request. When a caller has over 500 acknowledgements, earlier chunks are retired separately and the final chunk accompanies the first page retained for the caller. Same-tab clients continue to read the coordinator directly.

- Three failing remote-client cases preceded the implementation in `f6459e2`. The client and same-tab test suites then passed.
- The pinned Cordn client requested a single record at a time from two groups over a real relay. The original implementation served both in one call. With the new implementation the client made two calls, followed the returned continuation, and received the records in group order. The three existing admission and direct-invitation paths also exchanged encrypted messages in both directions. The wire test and pin are in `8744eb5`.
- Live contract comparison now reads the actual Zod schemas, including nested groups, continuations, required fields and bounds. A mutation changed a method name, removed the nested `before` cursor, required `limit`, and increased its maximum. The gate reported all four changes. The unchanged upstream matched all 11 methods and 12 checked schemas at `4754fb63`.

The independent phase verification records the final package, browser, coverage, and interoperability results for [issue #20](https://github.com/sandwichfarm/CAHMLS/issues/20).
