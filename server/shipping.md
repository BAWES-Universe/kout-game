# Maincloud delivery

After the checks on `feat/integration` pass, the release workflow builds the
module, checks the live migration plan and updates the existing
`kout-diwaniya` database before releasing the client to Pages.
The only server credential the job needs is `SPACETIMEDB_TOKEN`. Keep it in
the server publish step alone. Pull requests and browser builds do not need
this token. The deployment never reads, sends or rotates the database's
stored deal key.

## What runs

[Ship Kout](../.github/workflows/pages.yml) runs on every push to
`feat/integration`. It calls the entire [CI workflow](../.github/workflows/verify.yml)
on that commit, including the populated upgrade rehearsal. Pull requests
run those same checks without deploying. GitHub serializes production runs.
If multiple changes arrive together, the newest pending run includes earlier
merges. A branch-tip check prevents an old run publishing over a later release.

1. Verify rules, types, lint, server, recovery, mobile interaction and real gameplay.
2. Confirm the checkout is still at the integration tip and run the migration
   gate in a separate job. Only its publish step sees the publisher credential.
3. After Maincloud confirms the update, build the static website from the
   same commit, pointing at `https://maincloud.spacetimedb.com` and
   `kout-diwaniya`. Upload only `dist/` as the Pages artifact.
4. Check the tip again. GitHub Pages deploys the artifact in the
   `github-pages` environment. The run summary links
   [kout.bawes.net](https://kout.bawes.net/) and records each outcome.

Keep GitHub Pages configured for **GitHub Actions** with the domain
`kout.bawes.net` and allow `feat/integration` in the Pages environment.
A required reviewer there would pause automatic delivery.

### Emergency from GitHub Mobile

Open the repository, choose **Actions → Ship Kout → Run workflow**, select
**feat/integration** and tap **Run**. No fields to fill in and no server to
choose. If the app does not show dispatch, open the **latest integration**
run and choose **Re-run all jobs**, or open
[Ship Kout in the phone browser](https://github.com/BAWES-Universe/kout-game/actions/workflows/pages.yml)
and use **Run workflow**. A new run always repeats the checks. Do not replay
the old **Publish reviewed client** workflow from the run history.

## One-time publisher setup

Use a private terminal and the **BAWES account with update access to
`kout-diwaniya`**. A player token, a GitHub token and the CLI's web session
credential cannot publish the module.

1. With the SpacetimeDB 2.18.0 CLI installed, run `spacetime login --no-browser`.
   Open the link in your browser, sign in with the publisher account and
   approve that CLI session. Check the identity with `spacetime login show`.
2. In the same private terminal, run `spacetime login show --token`. Copy
   **only the token** following “Your auth token (don't share this!) is”.
   Keep it out of issue descriptions, pull requests, chat, screenshots,
   shell history and logs.
3. In [repository Actions secrets](https://github.com/BAWES-Universe/kout-game/settings/secrets/actions)
   choose **New repository secret**, name it `SPACETIMEDB_TOKEN`, paste
   the token without surrounding quotes or a Bearer prefix, and save.
   Rotations use **Update secret** on the same entry. Reauthenticate and
   update the secret if the token expires or access changes.

### From a phone

Open a private GitHub Codespace from a trusted checkout of the reviewed
branch in your browser. With the terminal at the repository root, the
following Bash commands load the pinned CLI on x86-64 Linux and start a
browser sign-in. Open the printed authorization link in another tab and
approve the BAWES login. Keep this terminal private.

```bash
source server/cli.sh
"$cli" login --no-browser
"$cli" login show
```

If GitHub CLI has permission to administer Actions secrets, this sends
the token directly to the intended repository without displaying it.

```bash
(
  set +x
  set -euo pipefail
  token=$("$cli" login show --token | awk '/^Your auth token / {print $NF}')
  test -n "$token"
  printf '%s' "$token" | gh secret set SPACETIMEDB_TOKEN --repo BAWES-Universe/kout-game
)
```

Otherwise use `"$cli" login show --token` in the private terminal and the
repository settings in steps 2–3. Delete the temporary Codespace after use.
The GitHub web settings alone can store a credential. Creating the publisher
token here uses the SpacetimeDB CLI.

## What the gate permits

[ship.sh](ship.sh) builds with the pinned CLI and a fresh home directory.
[ship.mjs](ship.mjs) uses the [2.18.0 publish protocol](https://github.com/clockworklabs/SpacetimeDB/blob/v2.18.0/crates/cli/src/subcommands/publish.rs)
to inspect a migration before any update. It resolves the existing database
name and posts the exact module bytes to that identity’s `pre_publish`
endpoint. Only two complete plans are recognized.

- No schema changes.
- Add precisely the private `invite_limit` table, unique keys, indexes,
  ID sequence and one-shot cleanup schedule reviewed in Qaffal.

A missing database, failed authorization, redirect, unknown response,
manual migration, major upgrade, client break or other plan stops delivery.
A new additive schema change needs review and a new tested plan. Even a
cosmetic change in the host's plan format can stop publication.

An older Diwaniya database needs a separate cutover review. Its migration
would also create `member` and `competitor`. Its old website cannot start
sealed lobbies or use five-character invitations. The gate deliberately
blocks this unreviewed source version. Do not broaden the allowlist to
unblock a run. Rehearse the required compatibility change and obtain review.

Before updating, the script confirms the identity again and compares a
second approval and migration token. It sends the same bytes to that
identity with the server's `Compatible` policy and no data reset or
environment options. Identity URLs prevent accidental database creation.
Only a confirmed update for the same database lets Pages proceed.
[Compatible mode](https://github.com/clockworklabs/SpacetimeDB/blob/v2.18.0/crates/client-api/src/routes/database.rs)
does not enforce the migration token atomically. Keep deployments serialized
and avoid manual publishes during a release. The database plan covers schema
compatibility. Continue reviewing changes to JSON payloads and application
logic, and keep recoverable backups.

## Verification and recovery

From a checkout containing `f70028e`, run `npm ci` and
`npm run server:test -- --upgrade`. The test publishes Danah to a disposable
loopback database, starts real games, applies the same gate, attempts a
blocked downgrade and checks a repeat publish. It reopens the original
hands, verifies the match and checks member and challenge data. No Maincloud
credential is required.

A Danah client can still enter an open table during the rollout. The
legacy reducer uses the same invite limiter. Failed new invites on that
client time out because it has no procedure return value. Current clients
get a localized failure or cooldown. Both versions can recover owned seats.
An old page left open across releases should be refreshed to load the new
client and its assets.

Hamam introduces a v3 receipt reader and changes how a pending room alarm
works. After the server upgrade, **fix forward** with a Hamam-aware module.
Never publish an older bundle over these rooms, even with an empty schema
plan. It could treat a sweep alarm as a timeout or skip a committed redraw.
The deployment workflow refuses stale revisions. Keep the v3 dealer and
alarm handling in any later revert. A stale browser can still play. It sees
only its own accepted hand during a redraw, so its stored fingerprint stays
valid across a refresh. Refresh after Pages ships to verify new receipts,
including those with an in-progress match upgrade. For independent verification
use a checkout containing the [v3 reader](../docs/rules.md).

On failure read the Actions step summary. It uses fixed messages and omits
remote response bodies and credentials. If a request timed out or the final
confirmation failed, verify the live database version before another
attempt. The server may already have updated. If Pages failed after the
server succeeded, keep the data and fix forward. Releasing the same reviewed
module again can pass with an empty plan. Never clear or recreate the
database to unblock the client.

Yikhees keeps v3 commitments and introduces the `bawan` opening rule in
the stored room options. After this upgrade, retain both the Bawan rule
and all four legacy rule readers in any fix or revert. A pre-Yikhees
server can wrongly kill a legal Bawan opening even with a compatible
schema. Use **Ship Kout** on the latest integration revision for recovery.
A tab running Hamam can report a shuffle mismatch for a new rule it
doesn't recognize. Refresh after Pages ships, then verify the receipt
with the current reader. Keep the downloaded match for independent checks.

Optional joker replies widen the legal moves reported by the server.
Keep that rule in any follow-up build or rollback. A previous client
can report a shuffle mismatch for a receipt containing a newly legal
discard. After Pages updates, load the current client before starting a
match. For a match already in progress, keep the first hash and download
the final replay before leaving the tab. Use the [independent check](../docs/rules.md#check-a-match-independently)
with that hash. If session storage was blocked, refreshing destroys the
old tab’s in-memory observations. An independent replay checks the deal
against the hash but cannot recover that tab’s hand fingerprints.
The database schema, action format, commitments and deal key are unchanged.

Awwal Talab introduces v4 commitments for new tables, including waiting
rooms when they start. Started rooms keep their original commitment and
fixed dealer order. Keep both orders and the v4 reader in future builds.
An older module can cut the deck from the wrong seat even when the schema
plan is empty. Fix forward if Pages fails after the module upgrade.
A tab already running the v3 reader can report a shuffle mismatch for a
valid v4 match because it cannot recognize the new commitment. Preserve the
first hash and replay as described above and verify in the current build.
Refresh after Pages ships before starting a new match. The v4 reader asks
for a refresh when it sees an unfamiliar dealer policy. This release needs
no schema change, key rotation or new secret.
