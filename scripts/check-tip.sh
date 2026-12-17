#!/usr/bin/env bash
set -euo pipefail

if [[ "$GITHUB_REF" != refs/heads/feat/integration || ! "$GITHUB_SHA" =~ ^[0-9a-f]{40}$ ]]; then
  echo "::error::Only feat/integration can ship."
  exit 1
fi
tip=$(gh api "repos/$GITHUB_REPOSITORY/git/ref/heads/feat/integration" --jq .object.sha)
if [[ "$tip" != "$GITHUB_SHA" || "$(git rev-parse HEAD)" != "$GITHUB_SHA" ]]; then
  echo "::error::A newer commit exists or checkout differs. Run Ship Kout from the latest feat/integration."
  exit 1
fi
