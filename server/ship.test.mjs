/* global process, fetch, structuredClone, Response, console */
// Called by the populated database rehearsal only. No external requests.
import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { ship } from './ship.mjs'

const local = process.argv[2]
assert.match(local, /^http:\/\/127\.0\.0\.1:\d+$/)
const base = local + '/v1/database/'
const summary = join(process.env.HOME, 'test-summary.md')
const missing = spawnSync('bash', ['server/ship.sh'], {
  env: { PATH: process.env.PATH, HOME: process.env.HOME, GITHUB_STEP_SUMMARY: summary },
})
assert.equal(missing.status, 1)
assert.match(readFileSync(summary, 'utf8'), /Stopped before migration check/)

// The CLI uses a temporary home and a fresh login on this single local host.
const token = execFileSync(process.env.KOUT_TEST_CLI, ['login', 'show', '--token'], {
  encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'],
}).trim().split(/\s+/).at(-1)
const bundle = readFileSync('server/dist/bundle.js')
const messages = []
let writes = 0
let actual
async function request(path, options) {
  assert.ok(path.startsWith(base))
  assert.equal(options.redirect, 'error')
  assert.deepEqual(Object.keys(options.headers), ['authorization'])
  if (options.method === 'PUT') {
    assert.match(path.slice(base.length), /^[0-9a-f]{64}\?host_type=Js&policy=Compatible$/)
    assert.ok(options.body === bundle)
    writes++
  }
  const response = await fetch(path, options)
  if (options.method === 'POST' && !actual) actual = await response.clone().json()
  return response
}
const args = { base, token, bundle, report: text => messages.push(text), request }
await ship(args)
assert.equal(writes, 1)
assert.match(messages[0], /Create private invite_limit/)

// SpacetimeDB 2.18 can reject the real downgrade at the metadata
// check before a plan is classified. No rejection may reach PUT.
const baseline = readFileSync(process.env.KOUT_TEST_BASELINE)
let inspectedDowngrade = false
await assert.rejects(ship({
  ...args, bundle: baseline,
  request(path, options) {
    assert.notEqual(options.method, 'PUT')
    if (options.method === 'POST') {
      assert.equal(options.body, baseline)
      inspectedDowngrade = true
    }
    return request(path, options)
  },
}), /Manual|Client-breaking|differs from reviewed|Unrecognized migration metadata\./)
assert.equal(inspectedDowngrade, true)
assert.equal(writes, 1)
await ship(args)
assert.equal(writes, 2)
assert.match(messages.at(-2), /No schema changes/)

// Test both initial and last-second failures using copies of the genuine
// plan. Failures must never send a PUT or include server data in summaries.
async function deny(transform, pattern) {
  let lookups = 0
  let checks = 0
  const responses = []
  const request = async (_path, { method }) => {
    assert.notEqual(method, 'PUT')
    const data = method === 'GET'
      ? { database_identity: { __identity__: '0x' + 'a'.repeat(64) }, host_type: { Js: [] } }
      : structuredClone(actual)
    const count = method === 'GET' ? ++lookups : ++checks
    return Response.json(transform(data, method, count) ?? data)
  }
  await assert.rejects(ship({ ...args, request, report: text => responses.push(text) }), pattern)
  assert.ok(responses.every(text => !text.includes('untrusted')))
}
for (const changes of [
  { break_clients: true }, { major_version_upgrade: true }, { new_field: true },
  { migrate_plan: 'untrusted' }, { token: '' }, { break_clients: undefined },
]) {
  await deny(data => {
    if (data.AutoMigrate) Object.assign(data.AutoMigrate, changes)
  }, /Client-breaking|Unrecognized|differs from reviewed/)
}
await deny((data, method) => method === 'POST' ? { ManualMigrate: { reason: 'untrusted' } } : data, /Manual/)
await deny((data, method, n) => {
  if (method === 'POST' && n === 2) data.AutoMigrate.migrate_plan += 'untrusted'
}, /differs from reviewed/)
await deny((data, method, n) => {
  if (method === 'POST' && n === 2) data.AutoMigrate.token = '0x' + 'b'.repeat(64)
}, /changed during inspection/)
await deny((data, method, n) => {
  if (method === 'GET' && n === 2) data.database_identity.__identity__ = '0x' + 'c'.repeat(64)
}, /identity changed/)
console.log('✓ Upgrade gate accepted the reviewed plan and repeat, blocked a real downgrade, unknown plans, version changes and concurrent updates.')
