# Shared pinned module builder. Source from the project root.
root="$PWD"
version=2.18.0
tool_dir="$root/artifacts/spacetime-$version"
mkdir -p "$tool_dir"
if command -v spacetime >/dev/null && spacetime --version | grep -q "tool version $version;"; then
  cli="$(command -v spacetime)"
  # Prefer the real CLI over a version selector that reads the user's home.
  installed=$("$cli" --version | sed -n 's/^spacetime Path: //p')
  if [[ -x "$installed" ]]; then cli="$installed"; fi
else
  if [[ "$(uname -sm)" != 'Linux x86_64' ]]; then
    echo "Install SpacetimeDB $version before running this script" >&2
    exit 1
  fi
  archive="$tool_dir/spacetime.tar.gz"
  if [[ ! -f "$archive" ]]; then
    curl --retry 3 --fail --location --silent --show-error --remove-on-error \
      "https://github.com/clockworklabs/SpacetimeDB/releases/download/v$version/spacetime-x86_64-unknown-linux-gnu.tar.gz" \
      -o "$archive"
  fi
  echo "e793d1e01012c16d44bc71f0245afc95bb6a1f7812a8994284cbe2cd1ac821e5  $archive" | sha256sum --check
  tar xzf "$archive" -C "$tool_dir"
  cli="$tool_dir/spacetimedb-cli"
fi
