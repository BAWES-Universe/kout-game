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

To select another local port set the same `KOUT_DEV_PORT` in both terminals.
For example, run `KOUT_DEV_PORT=3138 bash server/verify.sh --serve` in one
terminal, then `KOUT_DEV_PORT=3138 npm run dev` in the other. Pass the same
setting to `npm run rooms` and `npm run career` when testing this port.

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
[smoke.ts](smoke.ts) with independent WebSocket identities. Tests include
SQL access as seated and unseated callers, full-room rejection, one hand per
identity, a complete match and seed replay, illegal moves, reactions, variants,
private seat changes, locked starts, a scheduled bot turn, a human timeout and restoring an identity
with its original deadline. The same run checks the new private tables,
rejects forged credits, compares personal records after a replay attempt,
and plays a full competition deal against scheduled Expert bots. Allow
one to two minutes for real bot actions and a complete invite cooldown. The
test checks the scheduled expiration of both types of room, cancellation
on reconnect, the actual deletion of failed attempts, and that pressure from
a second tab cannot interrupt the first. The server stops on exit.

Run the full suite through a data-preserving upgrade with the previous
release commit `f70028e` available locally (CI checks out full history).

```sh
npm run server:test -- --upgrade
```

The rehearsal compiles Danah from that commit and populates one loopback
database. It upgrades in place using the [release gate](shipping.md),
checks a rejected downgrade and repeats the upgrade without a new deal key.
It compares four hands and revisions, XP, contacts, a sealed lobby
and a reserved challenge, finishes the old match, verifies the original
commitment and runs the normal checks on that same database. The test uses
no live credentials or data.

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
npm run seating
npm run career
```

Use `CHROMIUM_PATH=/usr/bin/chromium npm run rooms` to select an existing
Chromium installation. The script serves the production build through Vite
preview, then creates a private table on an English desktop and follows the
invite on an Arabic phone in a separate browser context. It checks pre-game seating,
distinct hands, identity recovery after reload and a coffee
reaction. Both players play a hand through the UI and compare the cards,
winner and shuffle commitment in their scoreboards.

The [seating check](../scripts/seating.mjs) drives three browsers in both
languages at phone and desktop sizes. It decodes the actual QR pixels with
jsQR, checks both sides of a seat exchange and rejects a late visitor.
Set `GALLERY_DB` if the database runs on a different loopback port.

The [career check](../scripts/career.mjs) uses the same local endpoint. A
touch player opens the challenge immediately after naming their character.
A second browser cannot join that challenge. Reloading and resuming keep the
same hand and original commitment. The player finishes a deal, opens their
award, checks the three standings and switches language. The recorded XP and
attempt count must survive another reload. No browser storage is injected.

## Levels, records and the competition

Every online match is scored inside the game transaction. The client can
ask to sit down, play a legal action, react or edit its name and portrait.
There is no points, result or replay submission API. A failed action rolls
back both the move and any rewards. The match log revision rejects repeats.
The terminal move settles the deal once, including when a bot plays last.
Reopening the same summary may show the same award again without crediting it
again. Starting the next deal clears that receipt.

### Which games count

| Table | Record and levels | Competition points |
| --- | --- | --- |
| Local practice | No | No |
| Private online, including bots | Yes | No |
| Competition | Yes | First five competition deals started each Kuwait day |

For a deal to count, the player must bid or pass themselves and play at least
seven cards themselves, or every card required if the deal ends earlier.
Bot substitutions and timeouts do not count as manual
actions. There is no reward for a passed-out deal. A match counts towards wins,
losses and streaks if the player qualifies on the last deal and at least half
the deals overall. A personal bid counts when the player is the highest bidder.
Each hand taken counts for the player who won it.

Each of the first twenty qualifying deals completed per Kuwait day earns 10 XP.
Winning the deal adds 5 XP. Winning a counted match adds 10 more. Level 1 begins
at zero and every 100 XP advances one level. Calls, wins, streaks, playing with
others and special finishes unlock eight persistent medals. The
[ledger](src/ledger.ts) implements the thresholds. Tests in
[progress.test.ts](../tests/progress.test.ts) cover caps, eligibility, every
unlock, rank ties and rollover. Capped games still count in the personal record.

### Competition

A competition request passes `ranked` in `enter.options`. Send an empty code
only for a fresh start when there is no active challenge. The server opens
one owner-only Bo 4 match to 31,
with the standard house rules, no timer and three Expert bots. Remote clients
cannot occupy bot seats, even with a valid link. Switching rooms or reloading
can resume that match until the normal empty-table timeout. The reservation
is made **before the hand is shown**. Re-entry reuses the commitment, deal
and attempt. Letting the table expire consumes the attempt.

The owner's private career response includes their active challenge code.
The Continue button sends that exact code with the ranked request. The server
rejects stale confirmations, including a blank code if another tab started
a challenge, before changing tables or using another attempt.
The player can then check the current challenge and choose whether to play.

Winning one of the first five competition deals started per Kuwait day earns
10 points. Losing earns zero. After five, play continues for records and XP.
Days begin at midnight in Kuwait (UTC+3). Weekly standings reset at the start
of Sunday. A Saturday deal finished on Sunday can still improve lifetime
points, but cannot count towards the new week.

### What other players can see

`member` and `competitor` are private. Opening the profile or rankings calls
`career`, which uses the caller's SpacetimeDB identity, updates its name and
avatar and returns its personal record and three standings. It cannot request
another player's full record. Display names are unverified and need not be
unique. Public rows contain only name, avatar, level, points, place and whether
that row belongs to the caller. No seat codes, tokens, contacts or identity
keys appear in these rows.

The private `my_table` projection reads one member by sender key. Only the
player’s own level, XP, lifetime points, remaining starts and current deal
scoring eligibility appear in `progress`. The fifth started deal still counts
when the remaining balance reaches zero. Joining or checking the profile,
reserving a ranked deal and settlement update daily counts using Kuwait
time. Board calculations run only on a career request.

The overall and weekly boards show the top twenty positive scores plus the
caller's place if lower. Equal scores share a place. The friends board includes
up to fifty recent players who also qualified in a shared private deal. It uses
the same lifetime competition points and includes ties at zero. A friendship
here means play history, with no address book upload or access to contacts.
Each player sees only their own list.

The authenticated browser token is the account key. It survives ordinary
reloads in the same browser profile. Web Locks coordinate first-use requests
across tabs. Where Web Locks are unavailable, an IndexedDB transaction selects
a single token in local storage before either tab requests a profile or seat.
With both locking mechanisms blocked, simultaneous first visits can still
create separate identities. Blocking site storage limits identity reuse
to the tab session. Clearing the token loses access to this record. A local
database restart can invalidate old development tokens.

### Operational boundaries

The controls protect scoring integrity under the server rules. Someone can
still create separate anonymous accounts or automate legal moves. Cooperation
in a private room can affect personal records. Only the isolated challenge
contributes to competition standings. There is no paid or redeemable prize.
The lifetime board scans the compact rows of previous competition winners
on request. Weekly queries select only the current week by index. Measure
procedure time and database budgets before large promotions.

Danah added two private tables and a procedure. Fields added inside existing
room JSON are optional so a previous private room can finish. Old moves
without attendance tracking do not count retroactively. Keep the database
and its key on upgrade. Deploy the module before the client. Do not publish
a disposable test database or its credentials.

### Upgrade and recovery

See [Maincloud delivery](shipping.md) for publisher setup, the migration
policy, phone instructions and recovery. The release workflow targets
the existing `kout-diwaniya` database and preserves its data and deal key.
It deploys Pages only after the module update is confirmed.

Qaffal adds the private, scheduled `invite_limit` table and the `join`
procedure. Existing room and member schemas stay intact. Already empty
Danah lobbies retain their current cleanup schedule until visited again.
Keep the same origin and browser storage so identities can reconnect.
Retain an operator-controlled backup. If a deployment fails, keep the
live data and fix forward. Never run the Diwaniya server over Danah or
Qaffal rooms. It predates sealed waiting rooms and exclusive challenges.
A full reversion would need both pre-upgrade state and matching builds,
with owner approval for any loss of subsequent progress.

## Client configuration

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

- All six tables are private. The only client view, `my_table`, looks up the
  sender's active room and checks its seat ownership. It returns one hand,
  legal choices for that seat, public cards, scores and player metadata. A
  database operator is trusted with all hands. No room directory is exposed.
- A new private table begins in a waiting room. The server withholds hands,
  legal actions, turns and the commitment until the host starts. Before play,
  the host and guests may use `move` with `sit` and a zero-based seat number.
  Taking a bot seat is immediate. Two people must request each other’s seats
  to swap. Either participant or the host may cancel with `decline`. An explicit
  `leave` releases the seat and passes hosting rights if needed. A pending swap
  blocks `start`. Only the host can start. Use the latest `my_table.revision`
  for each action. A seating change invalidates a delayed acceptance, even
  when an identical offer comes from a new player in the same chair.
  Starting the game switches to the play log revision, initially zero.
- The invitation uses five characters from a 32-symbol alphabet. The server
  skips codes already in use. Anyone who knows or guesses the code can join
  an open seat before the host starts. The link and QR carry the same code.
  Older links still let the original players reconnect. Ranked games have
  private identifiers and never take guests. Once the host starts,
  every seat stays locked for the entire match, including between deals.
  No new identity can occupy a bot seat. Anonymous identities
  prevent a login wall but cannot stop one person using several browser
  profiles to occupy multiple seats. Only the original token recovers a
  claimed seat. Clearing site storage loses that token.
- New guests call `join({ code, name, avatar })` over their WebSocket.
  Empty string means success. Expected failures return a message instead
  of throwing so the server can commit the failure count. Six misses within
  a rolling minute block further joins to new tables until the oldest miss
  expires. Unknown, full and started tables all count. A retry during cooldown
  gets `Too many invites` without extending the wait. Creating tables and
  reconnecting to owned seats still work and do not clear misses. The
  Danah client’s `enter` reducer uses the same limit. The temporary
  private record stores only identity, timestamps and scheduler metadata.
  It expires a minute after the last miss. The limit follows an identity
  across connections. A new anonymous identity has a separate limit.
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
  and expires after two hours. A waiting room with nobody connected expires
  after five minutes. Reconnecting cancels that alarm. Practice games use
  the same rules locally and carry no multiplayer trust guarantees.
