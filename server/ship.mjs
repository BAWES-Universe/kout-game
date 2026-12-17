/* global process, fetch, AbortSignal */
import { appendFileSync, readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'

// Match the full 2.18.0 NoColor plan. Unknown output, even a seemingly
// additive change, requires review and a new upgrade rehearsal.
const line = '━'.repeat(60)
const header = [line, 'Database Migration Plan', line].join('\n')
const addInvites = header + `

▸ Created user table: invite_limit (private)
    Columns:
        • id: U64
        • scheduled_at: (Interval: (__time_duration_micros__: I64) | Time: (__timestamp_micros_since_unix_epoch__: I64))
        • owner: String
        • misses: Array<U64>
    Unique constraints:
        • invite_limit_id_key on [id]
        • invite_limit_owner_key on [owner]
    Indexes:
        • invite_limit_id_idx_btree on [id]
        • invite_limit_owner_idx_btree on [owner]
    Auto-increment constraints:
        • invite_limit_id_seq on id
    Schedule:
        • Calls reducer: expire_invites`

const maincloud = 'https://maincloud.spacetimedb.com/v1/database/'
const hash = /^0x[0-9a-f]{64}$/
const exactKeys = (obj, keys) => !!obj && typeof obj === 'object' &&
  Object.keys(obj).sort().join(' ') === keys

class Stop extends Error {}

function approve(response) {
  if (!exactKeys(response, 'AutoMigrate')) throw new Stop('Manual or unrecognized migration plan.')
  const plan = response.AutoMigrate
  if (!exactKeys(plan, 'break_clients major_version_upgrade migrate_plan token') ||
      typeof plan.migrate_plan !== 'string' || typeof plan.token !== 'string' || !hash.test(plan.token)) {
    throw new Stop('Unrecognized migration metadata.')
  }
  if (plan.break_clients !== false || plan.major_version_upgrade !== false) {
    throw new Stop('Client-breaking or major version migration.')
  }
  const text = plan.migrate_plan.trimEnd()
  if (text === header) return 'No schema changes.'
  if (text === addInvites) return 'Create private invite_limit with its indexes, ID sequence and cleanup schedule. Existing tables unchanged.'
  throw new Stop('Migration differs from reviewed plans. Inspect the schema and rehearse the change locally.')
}

// Use the same inspection endpoint as the 2.18.0 CLI. The CLI can publish
// immediately after inspecting an automatic migration, before we can vet it.
export async function ship({ token, bundle, report, base = maincloud, request = fetch }) {
  const production = base === maincloud
  if (!production && !/^http:\/\/127\.0\.0\.1:\d+\/v1\/database\/$/.test(base)) throw new Stop('Unexpected target.')
  const name = production ? 'kout-diwaniya' : 'kout-smoke'
  if (typeof token !== 'string' || !token || /\s/.test(token)) throw new Stop('Missing or invalid publisher credential.')
  async function call(path, method = 'GET') {
    const res = await request(base + path, {
      method,
      redirect: 'error',
      signal: AbortSignal.timeout(60_000),
      headers: { authorization: 'Bearer ' + token },
      body: method === 'GET' ? undefined : bundle,
    })
    if (res.status === 401 || res.status === 403) throw new Stop('Publisher authorization failed. Check the account and token.')
    if (res.status !== 200) throw new Stop('Maincloud rejected the request. No successful upgrade confirmed.')
    return res.json()
  }
  async function resolve() {
    const info = await call(name)
    const id = info?.database_identity?.__identity__
    if (typeof id !== 'string' || !hash.test(id) || JSON.stringify(info.host_type) !== '{"Js":[]}') {
      throw new Stop('Existing JavaScript database could not be identified.')
    }
    return id.slice(2)
  }
  // An identity URL cannot silently create a new database if the name goes away.
  const id = await resolve()
  const inspect = () => call(id + '/pre_publish?host_type=Js&style=NoColor', 'POST')
  const first = await inspect()
  const allowed = approve(first)
  report('Reviewed plan accepted. ' + allowed)
  if (await resolve() !== id) throw new Stop('Database identity changed during inspection.')
  const last = await inspect()
  if (approve(last) !== allowed || last.AutoMigrate.token !== first.AutoMigrate.token) {
    throw new Stop('Deployment changed during inspection. Run again after checking the current version.')
  }
  // Compatible refuses client breaks. No clear flag, replacement environment,
  // environment values or removals. Do not retry ambiguous PUT responses.
  const result = await call(id + '?host_type=Js&policy=Compatible', 'PUT')
  if (result?.Success?.op !== 'updated' || result.Success.database_identity !== id || await resolve() !== id) {
    throw new Stop('Database update could not be confirmed. Check the live version before retrying.')
  }
  report('Confirmed update of the existing database. Pages may proceed.')
}

function summarize(message) {
  const item = '- ' + message + '\n'
  process.stdout.write(item)
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, item)
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    await ship({
      token: process.env.SPACETIMEDB_TOKEN,
      bundle: readFileSync('server/dist/bundle.js'),
      report: summarize,
    })
  } catch (error) {
    // Never print response bodies, headers, remote plan text or raw exceptions.
    summarize('Stopped. ' + (error instanceof Stop ? error.message :
      'Failed to inspect or confirm the migration. Check connectivity and the current deployment.'))
    process.exitCode = 1
  }
}
