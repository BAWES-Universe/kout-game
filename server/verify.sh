#!/usr/bin/env bash
# Run from any working directory. --serve uses KOUT_DEV_PORT or 3137.
set -euo pipefail
cd "$(dirname "$0")/.."

source server/cli.sh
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
unset SPACETIME_TOKEN SPACETIMEDB_TOKEN KOUT_DEAL_KEY

node_modules/.bin/tsc -p server
node_modules/.bin/eslint server/src server/smoke.ts server/ship*.mjs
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
bundle=server/dist/bundle.js
if [[ "${1:-}" == --upgrade ]]; then
  # Compile the actual Danah sources in isolation without moving HEAD.
  previous=f70028e5626c4d511784ecc3821d55c0c376c30a
  mkdir "$tmp/danah"
  git archive "$previous" server src/game src/session.ts | tar xf - -C "$tmp/danah"
  "$cli" build -p "$tmp/danah/server"
  bundle="$tmp/danah/server/dist/bundle.js"
fi
KOUT_DEAL_KEY=$(openssl rand -hex 32) "$cli" publish -s "$url" -j "$bundle" --yes=skip-login "$database"
if [[ "$database" == kout-smoke ]]; then
  KOUT_TEST_CLI="$cli" KOUT_TEST_BASELINE="$bundle" node_modules/.bin/tsx server/smoke.ts "$url" "${1:-}"
else
  echo "Ready on $url. Run npm run dev in another terminal. Ctrl-C stops this disposable server."
  wait "$server_pid"
fi
