# Maincloud delivery

After the checks on `feat/integration` pass, the release workflow builds the
module, checks the live migration plan and updates the existing
`kout-diwaniya` database before releasing the client to Pages.
The only server credential the job needs is `SPACETIMEDB_TOKEN`. Keep it in
the server publish step alone. Pull requests and browser builds do not need
this token. The deployment never reads, sends or rotates the database's
stored deal key.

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

On failure read the Actions step summary. It uses fixed messages and omits
remote response bodies and credentials. If a request timed out or the final
confirmation failed, verify the live database version before another
attempt. The server may already have updated. If Pages failed after the
server succeeded, keep the data and fix forward. Releasing the same reviewed
module again can pass with an empty plan. Never clear or recreate the
database to unblock the client.
