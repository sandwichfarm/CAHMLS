# Phase 26 — UI Review

**Audited:** 2026-12-05
**Baseline:** `26-UI-SPEC.md`
**Screenshots:** Captured at 1440×900 and 520×900 from the local preview. The initial preview began at identity setup. A subsequent real-browser audit created a room, opened the rendered invite dialog, verified its canonical path, Copy control name and keyboard focus at desktop, then verified viewport containment and 520px document width after resizing. Screenshots are ignored by `.planning/ui-reviews/.gitignore` and contain no invitation payload.

---

## Pillar Scores

| Pillar | Score | Key Finding |
|---|---:|---|
| 1. Copywriting | 3/4 | Canonical-code guidance is clear, though the invite detail itself does not name the new `cordn1…` format. |
| 2. Visuals | 3/4 | The existing hierarchy and QR affordance remain intact, with a dense QR expand control at narrow widths. |
| 3. Color | 3/4 | The established dark green palette and focus treatment remain consistent, though secondary invite text is small and muted. |
| 4. Typography | 3/4 | Labels and actions use the existing compact hierarchy, while the two-line code clamp limits inspection of a long canonical link. |
| 5. Spacing | 4/4 | Desktop and narrow layouts use bounded containers and a responsive single-column invite card. |
| 6. Experience Design | 3/4 | Paste, scan, invalid-input, and same-shell redemption states are covered, while the busy state is too brief to offer meaningful progress feedback. |

**Overall: 19/24**

---

## Top 3 Priority Fixes

1. **Make the complete canonical link easier to inspect in the invite dialog** — users cannot visually verify a long `cordn1…` link after the two-line clamp — add an accessible expanded-text affordance or an untruncated copy-preview state beside the existing Copy action.
2. **Increase the compact QR-control hit area and text size** — the `Enlarge` control uses a `.52rem` label and tight `.28rem × .48rem` padding — use the existing normal compact button dimensions while retaining its current accessible name.
3. **Keep a visible redemption progress state until navigation begins** — `busy` is set and cleared synchronously after constructing the route — preserve the existing `Joining…` state through the navigation handoff or provide a live status message.

---

## Detailed Findings

### Pillar 1: Copywriting (3/4)

- **WARNING** — The redeemer copy explicitly accepts a `cordn1…` code and the invalid-input message matches the UI contract exactly. `src/components/InviteRedeemer.svelte:67,204`.
- **WARNING** — The sharing dialog labels the payload only as “Invite link”. That preserves the prior UI as required, but users presented with a long code have no compact explanation of why the path now begins with `cordn1…`. `src/components/HostWorkspace.svelte:2129-2146`.
- The message-card action stays task-specific and exposes its full action through its accessible name. `src/components/MessageGroup.svelte:92-102`.

### Pillar 2: Visuals (3/4)

- **WARNING** — The desktop dialog retains an obvious QR focal point, Copy action, and room heading. At `min-width: 640px` it preserves a two-column QR/detail layout. `src/components/HostWorkspace.svelte:2102-2159,2480-2481`.
- **WARNING** — The narrow QR expand action is visually compact relative to the surrounding controls. Its label and padding are `.52rem` and `.28rem .48rem`, which makes touch acquisition less forgiving. `src/components/HostWorkspace.svelte:2391-2394`.
- **Verified in a real browser** — a generated room’s rendered dialog exposed the “Copy invite link” control, accepted keyboard focus, and contained a `/chat/cordn1…` code at desktop. Resizing the still-open dialog to 520px kept all dialog edges inside the viewport and kept document width at 520px. The project’s own browser test additionally checks portrait and landscape modal containment. `tests/e2e/workspace-lifecycle.spec.ts:1670-1710`.

### Pillar 3: Color (3/4)

- **WARNING** — Invite details use the existing dark green surfaces and green focus accent consistently. `src/components/HostWorkspace.svelte:2386-2406`.
- **WARNING** — The canonical code itself uses `#91a59a` at `.56rem`, which is visually subordinate enough to make long identifiers difficult to inspect. This is most consequential because the format length increased. `src/components/HostWorkspace.svelte:2406`.
- The paste dialog preserves a high-contrast `:focus` outline and an alert-colored validation message. `src/components/InviteRedeemer.svelte:225-227`.

### Pillar 4: Typography (3/4)

- **WARNING** — Existing headings and actions keep their established hierarchy. The invite dialog title uses `text-xl font-semibold`, while supporting labels use compact uppercase text. `src/components/HostWorkspace.svelte:2105-2135`.
- **WARNING** — The canonical link is intentionally clamped to two lines at `.56rem`; this satisfies containment but reduces legibility and makes a value that the user may need to compare harder to inspect. `src/components/HostWorkspace.svelte:2406`.
- The message invite card has responsive wrapping and preserves its full button label for assistive technology. `src/components/MessageGroup.svelte:92-102,150-162`.

### Pillar 5: Spacing (4/4)

- The canonical-link display has `min-width: 0` plus `overflow-wrap: anywhere`, preventing the longer Bech32 reference from forcing horizontal overflow. `src/components/HostWorkspace.svelte:2397-2406`.
- At widths below 640px, the QR image is capped by viewport width and viewport height. At larger widths the dialog becomes a bounded two-column grid. `src/components/HostWorkspace.svelte:2480-2481,2551-2560`.
- **Verified in a real browser** — after creating a room and opening its actual sharing dialog, a 520×900 resize retained modal containment and no horizontal document overflow. Browser coverage also exercises 320×568 and 568×320. `tests/e2e/workspace-lifecycle.spec.ts:1670-1710`.

### Pillar 6: Experience Design (3/4)

- **WARNING** — Paste validation uses the required `role="alert"` region and leaves the user in the dialog. Camera failures offer a paste fallback. `src/components/InviteRedeemer.svelte:65-76,89-132,205-207`.
- **WARNING** — `busy` is reset immediately after `onNavigate(href)`, so the `Joining…` label rarely persists long enough to explain a slow route handoff. `src/components/InviteRedeemer.svelte:70-80,209`.
- **Verified in a real browser** — the generated sharing dialog retained its visible Copy action and keyboard focus after room creation. Browser tests validate canonical link generation, QR enlargement, same-shell redemption, invalid paste feedback, bare QR scanning, and camera cleanup. `tests/e2e/workspace-lifecycle.spec.ts:1736-1810,3072-3225`.
- The sharing dialog preserves keyboard labels for close, copy, QR enlargement, and the QR link. `src/components/HostWorkspace.svelte:2102-2146`.

---

## Registry Safety

Registry audit skipped. `components.json` is absent and the UI specification declares no third-party component registry.

## Files Audited

- `.planning/phases/26-cordn-bech32-group-references/26-CONTEXT.md`
- `.planning/phases/26-cordn-bech32-group-references/26-UI-SPEC.md`
- `.planning/phases/26-cordn-bech32-group-references/26-01-PLAN.md`
- `.planning/phases/26-cordn-bech32-group-references/26-02-PLAN.md`
- `.planning/phases/26-cordn-bech32-group-references/26-01-SUMMARY.md`
- `.planning/phases/26-cordn-bech32-group-references/26-02-SUMMARY.md`
- `src/components/InviteRedeemer.svelte`
- `src/components/HostWorkspace.svelte`
- `src/components/MessageGroup.svelte`
- `src/chat/room-navigation.ts`
- `src/navigation/workspace-route.ts`
- `tests/e2e/workspace-lifecycle.spec.ts`
- `tests/unit/chat-invite.test.ts`
- `tests/unit/workspace-route.test.ts`
