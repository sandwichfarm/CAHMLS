# Phase 26 UI Specification

## Design Contract

This phase changes invitation payloads while retaining the existing CAHMLS invitation UI. All current field labels, button labels, invite cards, room-action menus, QR presentation, focus order, responsive containment, and error regions remain the visual contract.

## Observable States

| Surface | Required behavior |
|---|---|
| Room invite detail | Copy and QR encode the same canonical HTTPS `/chat/cordn1…` invitation. The visible code may wrap but never causes horizontal page overflow. |
| Paste redeemer | Accept canonical links, bare references, and supported HTTPS wrappers. Invalid input retains `Paste a valid invite link or scan its QR code.` in the existing error region. |
| Camera scan | Resolve the exact same payload forms as paste and stop the scanner only after successful validation. |
| Address bar | A canonical `/chat/cordn1…` route resolves to the decoded opaque group ID and coordinator coordinates without exposing the encoded reference as the stored room ID. |
| Message invite card | A complete validated bare reference or wrapper becomes the existing invite card. Malformed or surrounding prose remains ordinary text. |
| Legacy invite | Existing `/chat/<gid>?c=…` links retain their current titles, host/coordinator presentation, and join affordance. |

## Accessibility and Responsive Contract

- Existing controls retain their accessible names and keyboard behavior.
- No new modal, animation, icon, or navigation layer is introduced.
- Status and error feedback continues through the current `role="alert"`/status behavior.
- At 520px and desktop widths, long canonical links wrap inside their current container with no document overflow; QR maximization and camera layouts remain usable.

## Stable Evidence

- Existing `[data-testid="invite-link"]`, invitation detail controls, paste dialog, camera scan, invite card, and QR tests remain authoritative.
- Browser assertions additionally prove the generated route segment begins with `cordn1`, the old `c` query coordinate is absent from new links, and all entry points target the decoded raw group ID.

## UI Review Gate

After execution stops, a separate GSD UI-review agent checks only the user-visible surfaces affected by the payload change: existing invite detail link wrapping/QR payload, paste/scan validation feedback, and the existing invite card. Unchanged application-wide layout and unrelated surfaces are outside this bounded review. Any regression caused by Phase 26 blocks completion.
