#!/usr/bin/env bash
set -euo pipefail

upstream_url="${CORDN_UPSTREAM_URL:-https://github.com/Cordn-msg/cordn.git}"
upstream_ref="${CORDN_UPSTREAM_REF:-master}"
workdir="$(mktemp -d /tmp/cordn-upstream-parity-XXXXXX)"

cleanup() {
  if command -v gio >/dev/null 2>&1; then
    gio trash "$workdir" >/dev/null 2>&1 || true
    return
  fi

  printf 'Temporary upstream checkout remains at %s\n' "$workdir" >&2
}
trap cleanup EXIT

git clone --depth=1 --filter=blob:none --sparse --branch "$upstream_ref" "$upstream_url" "$workdir" >/dev/null
git -C "$workdir" sparse-checkout set packages/core >/dev/null
upstream_commit="$(git -C "$workdir" rev-parse HEAD)"
pnpm --dir "$workdir" --filter @cordn/core install --ignore-scripts --frozen-lockfile >/dev/null

# Read the actual Zod shapes, including nested groups and continuation schemas.
node --experimental-strip-types scripts/compare-cordn-contracts.mjs \
  "$workdir/packages/core/src/contracts.ts" packages/sdk/src/contracts/index.ts "$upstream_commit"
