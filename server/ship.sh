#!/usr/bin/env bash
# Live target only. Tests import the same gate with a disposable loopback URL.
set +x
set -euo pipefail
cd "$(dirname "$0")/.."
umask 077

summary() {
  printf '%s\n' "$1"
  if [[ -n "${GITHUB_STEP_SUMMARY:-}" ]]; then
    printf '%s\n' "$1" >> "$GITHUB_STEP_SUMMARY"
  fi
}
summary '### Maincloud · kout-diwaniya'
if [[ -z "${SPACETIMEDB_TOKEN:-}" ]]; then
  summary '- Stopped before migration check. Set the SPACETIMEDB_TOKEN Actions secret for the publisher.'
  exit 1
fi
# Keep credentials out of build tools, persistent CLI config and process arguments.
publisher_token="$SPACETIMEDB_TOKEN"
unset SPACETIMEDB_TOKEN
step='Stopped before migration check. Module build failed.'
finish() {
  if [[ -n "$step" ]]; then summary "- $step"; fi
  if [[ -n "${build_home:-}" ]]; then
    node -e 'require("node:fs").rmSync(process.argv[1], { recursive: true })' "$build_home"
  fi
}
trap finish EXIT
source server/cli.sh
build_home=$(mktemp -d "$tool_dir/ship.XXXXXXXX")
env -i HOME="$build_home" PATH="$PATH" "$cli" build -p server
step='Upgrade did not complete. Pages must remain on the previous release.'
SPACETIMEDB_TOKEN="$publisher_token" node server/ship.mjs
step=''
