# Private tables

SpacetimeDB 2.18.0 runs the TypeScript module in [src/index.ts](src/index.ts).
Run commands from the repository root with Node 22. A single root `npm ci`
installs the shared engine, SDK, compiler, and test tools.

## Local play

```sh
npm ci
bash server/verify.sh --serve
```

In a second terminal, run `npm run dev`. Vite proxies `/stdb` HTTP and WebSocket
traffic to the disposable database at `127.0.0.1:3137`. To try two seats on one
device, open the invite in another browser profile. Tabs in the same profile
share an identity. The latest tab to enter controls that seat.

The script checks the CLI version. On Linux x86-64 it can fetch the pinned
[release](https://github.com/clockworklabs/SpacetimeDB/releases/tag/v2.18.0)
and verify the archive digest. Other platforms need the matching `spacetime`
CLI on PATH. The script isolates CLI credentials in a temporary home, creates a
local-only publisher and generates a fresh secret. Stopping the process discards
all tables, local logins and invites. Refresh if an old development token expires.

## Verify

```sh
npm run server:test
```

This typechecks and lints server code, builds the module, compares generated
bindings against the checked-in SDK, starts a clean standalone server and runs
[smoke.ts](smoke.ts) with six independent WebSocket identities. Tests include
SQL access as seated and unseated callers, full-room rejection, one hand per
identity, a complete match and seed replay, illegal moves, reactions, variants,
bot takeover, a scheduled bot turn, a human timeout and restoring an identity
with its original deadline. The script stops the disposable server on exit.

After intentional schema changes, regenerate bindings with the pinned CLI.

```sh
spacetime build -p server
spacetime generate --lang typescript -j server/dist/bundle.js -o src/online/bindings --yes
```

## Test the invite in two browsers

Keep `bash server/verify.sh --serve` running in the first terminal. In a second
terminal, build with the default local endpoint and run the Playwright check.

```sh
npx playwright install chromium
npm run build
npm run rooms
```

Use `CHROMIUM_PATH=/usr/bin/chromium npm run rooms` to select an existing
Chromium installation. The script serves the production build through Vite
preview, then creates a private table on an English desktop and follows the
invite on an Arabic phone in a separate browser context. It checks bot
replacement, distinct hands, identity recovery after reload and a coffee
reaction. Both players complete a trick through the UI and compare the cards,
winner and shuffle commitment in their scoreboards.

## Publish to Maincloud

The BAWES publisher needs permission to create or update the selected database.
Use the organization's authorized account. Pick a free database name if
`kout-diwaniya` is taken. Run this once on the approved release.

```sh
spacetime login
npm ci
npm run verify
npm run server:test
spacetime build -p server
KOUT_DEAL_KEY=$(openssl rand -hex 32) spacetime publish \
  --server maincloud --js-path server/dist/bundle.js kout-diwaniya
```

The CLI sends the key to the database's required environment variable. Keep it
out of source control, browser settings, screenshots and logs. On subsequent
publishes omit the `KOUT_DEAL_KEY=...` prefix to preserve the deployed secret.
Check the migration plan and preserve live data. Private game JSON requires a
migration before an incompatible engine or snapshot change.

Build the static client with the matching endpoint and database name.
The two Vite variables are public.

```sh
VITE_STDB_URI=https://maincloud.spacetimedb.com VITE_STDB_DB=kout-diwaniya npm run build
```

Publish `dist/` from the repository root to the approved static host. When the
host uses GitHub Pages, enable **Settings → Pages → GitHub Actions** and give the
deployment workflow Pages write access. Keep `server/dist/` out of the website.
Without a configured URI the browser uses the same-origin `/stdb` proxy, which
requires a running local server or a host that provides that route.

## Trust and fairness

- All three tables are private. The only client view, `my_table`, looks up the
  sender's active room and checks its seat ownership. It returns one hand,
  legal choices for that seat, public cards, scores and player metadata. A
  database operator is trusted with all hands. No room directory is exposed.
- The invitation is a 60-bit bearer capability. Anyone with the link can take
  a vacant bot seat. Keep it in the intended group. Anonymous identities
  prevent a login wall but cannot stop one person using several browser
  profiles to occupy multiple seats. Only the original token recovers a
  claimed seat. Clearing site storage loses that token.
- A server key from the operating system CSPRNG drives HMAC-SHA256, with
  separate labels for invitation codes and 256-bit match seeds. Input includes
  the database, creator identity and server timestamp. The platform's
  timestamp-based gameplay PRNG is only used for bot think time.
- Save the opening commitment. After the match, [verify](../src/game/rules.ts)
  checks the revealed seed and options against it, reproduces every dealer,
  shuffle and cut, replays legal actions and compares the final view. This
  proves consistency with the observed commitment. It cannot rule out an
  operator selecting a favorable seed before committing or players colluding.
- Timers and bots use one private scheduled row per active table. The server
  checks ownership, connection, revision, deadline and legal action in the
  same transaction. A bot plays for a disconnected human. Their seat remains
  reserved while the room exists. With everybody offline the game pauses
  and expires after two hours. Practice games use the same rules locally
  and carry no multiplayer trust guarantees.
