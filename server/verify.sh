#!/usr/bin/env bash
# Run from any working directory. --serve uses KOUT_DEV_PORT or 3137.
set -euo pipefail
cd "$(dirname "$0")/.."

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

tmp=$(mktemp -d "$tool_dir/run.XXXXXXXX")
function finish_test() {
  if [[ -n "${server_pid:-}" ]]; then
    kill "$server_pid" 2>/dev/null || true
    wait "$server_pid" 2>/dev/null || true
  fi
  node -e 'require("node:fs").rmSync(process.argv[1], { recursive: true })' "$tmp"
}
trap finish_test EXIT
# Disposable auth and database. Neither real developer credentials nor a real
# Maincloud endpoint should participate in CI or local preview.
export HOME="$tmp" XDG_CONFIG_HOME="$tmp/config" XDG_DATA_HOME="$tmp/data"
unset SPACETIME_TOKEN

node_modules/.bin/tsc -p server
node_modules/.bin/eslint server/src server/smoke.ts
"$cli" build -p server
"$cli" generate --lang typescript -j server/dist/bundle.js -o "$tmp/bindings" --yes
diff -ru src/online/bindings "$tmp/bindings"

if [[ "${1:-}" == --serve ]]; then
  database=kout-diwaniya
  port="${KOUT_DEV_PORT:-3137}"
  if [[ ! "$port" =~ ^[1-9][0-9]{0,4}$ ]] || (( port > 65535 )); then
    echo "KOUT_DEV_PORT must be a port number between 1 and 65535" >&2
    exit 1
  fi
else
  database=kout-smoke
  port=$(node -e 'const s = require("node:net").createServer().listen(0, "127.0.0.1", () => {console.log(s.address().port); s.close()})')
fi
url="http://127.0.0.1:$port"
if curl -s --max-time 1 "$url/v1/ping" >/dev/null; then
  echo "Port $port already in use" >&2
  exit 1
fi
"$cli" start --in-memory --non-interactive --listen-addr "127.0.0.1:$port" > "$tmp/server.log" 2>&1 &
server_pid=$!
for attempt in {1..100}; do
  if curl -fs --max-time 1 "$url/v1/ping" >/dev/null; then break; fi
  sleep 0.1
done
if ! kill -0 "$server_pid" || ! curl -fsS --max-time 1 "$url/v1/ping" >/dev/null; then
  tail -n 20 "$tmp/server.log" >&2
  exit 1
fi
KOUT_DEAL_KEY=$(openssl rand -hex 32) "$cli" publish -s "$url" -j server/dist/bundle.js --yes=skip-login "$database"
if [[ "$database" == kout-smoke ]]; then
  node_modules/.bin/tsx server/smoke.ts "$url"
else
  echo "Ready on $url. Run npm run dev in another terminal. Ctrl-C stops this disposable server."
  wait "$server_pid"
fi
