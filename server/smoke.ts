import assert from 'node:assert/strict'
import { setTimeout as sleep } from 'node:timers/promises'
import { DbConnection, tables } from '../src/online/bindings'
import { defaults, verify, type Action, type Options } from '../src/game/rules'
import type { Snapshot } from '../src/session'

const uri = process.argv[2]
assert.match(uri, /^http:\/\/127\.0\.0\.1:\d+$/)
const name = 'kout-smoke'
const connections = new Set<DbConnection>()

function connect(token?: string) {
  return new Promise<DbConnection>((resolve, reject) => {
    DbConnection.builder().withUri(uri).withDatabaseName(name).withToken(token)
      .onConnectError((_, error) => reject(error))
      .onConnect(db => {
        connections.add(db)
        db.subscriptionBuilder()
          .onApplied(() => resolve(db))
          .onError(ctx => reject(ctx.event))
          .subscribe(tables.myTable)
      }).build()
  })
}

function state(db: DbConnection) {
  const rows = [...db.db.myTable.iter()]
  assert.equal(rows.length, 1, 'only own room')
  const snapshot: Snapshot = JSON.parse(rows[0].payload)
  return { ...snapshot, code: rows[0].code, revision: rows[0].revision }
}

async function waitFor(check: () => boolean, description: string) {
  const until = Date.now() + 8000
  while (!check()) {
    if (Date.now() > until) assert.fail('Timed out waiting for ' + description)
    await sleep(10)
  }
}

function enter(db: DbConnection, code = '', options: Options = defaults) {
  return db.reducers.enter({ name: 'بدر', avatar: 3, options: JSON.stringify(options), code })
}

function move(db: DbConnection, action: Action, revision = state(db).revision) {
  return db.reducers.move({ code: state(db).code, revision, action: JSON.stringify(action) })
}

function sql(db: DbConnection, query: string) {
  return fetch(uri + '/v1/database/' + name + '/sql', {
    method: 'POST', headers: { Authorization: 'Bearer ' + db.token }, body: query,
  })
}

async function verifyPrivacy(peers: DbConnection[], stranger: DbConnection) {
  const snapshots = peers.map(state)
  const allCards = snapshots.flatMap(s => s.view.hand)
  assert.equal(new Set(allCards).size, 36)
  for (const p of [...peers, stranger]) {
    for (const table of ['room', 'presence', 'clock']) {
      const result = await sql(p, 'SELECT * FROM ' + table)
      assert.equal(result.ok, false)
      assert.match(await result.text(), /no such table|private/i)
    }
    const query = await sql(p, 'SELECT * FROM my_table')
    assert.ok(query.ok)
    const [result] = await query.json()
    if (p === stranger) {
      assert.deepEqual(result.rows, [])
      assert.equal([...p.db.myTable.iter()].length, 0)
      continue
    }
    const own = state(p)
    assert.equal(result.rows.length, 1)
    const payload: string = result.rows[0][2]
    // Check the raw response as well as the generated SDK projection.
    assert.deepEqual(JSON.parse(payload).view, own.view)
    assert.doesNotMatch(payload, /"(?:seed|log|hands|owners)"/)
    assert.equal(own.view.reveal, null)
    for (const card of allCards) {
      if (!own.view.hand.includes(card)) assert.ok(!payload.includes(JSON.stringify(card)))
    }
  }
  console.log('✓ Four disjoint hands. SQL and WS isolate each caller. Unseated identity sees no rows.')
}

async function match(peers: DbConnection[], stranger: DbConnection) {
  const first = peers[0]
  await enter(first, '', { ...defaults, timer: 0, target: 31 })
  const { code, view } = state(first)
  assert.equal(state(first).players.filter(p => p.bot).length, 3)
  for (const p of peers.slice(1)) await enter(p, code)
  await waitFor(() => peers.every(p => state(p).players.every(x => !x.bot)), 'bot takeover')
  assert.deepEqual(peers.map(p => state(p).view.seat), [0, 1, 2, 3])
  await assert.rejects(enter(stranger, code), /Table full/)
  await assert.rejects(stranger.reducers.move({ code, revision: 0, action: '{}' }), /Not seated/)
  await verifyPrivacy(peers, stranger)
  const actor = peers[view.turn]
  const other = peers[(view.turn + 1) % 4]
  await assert.rejects(move(other, { type: 'bid', bid: 5 }), /Illegal action/)
  await assert.rejects(move(actor, { type: 'bid', bid: 4 }), /Illegal action/)
  await assert.rejects(move(actor, { type: 'bid', bid: 9 }, 99), /Turn expired/)
  await assert.rejects(actor.reducers.react({ code, id: 8 }), /Invalid reaction/)
  await actor.reducers.react({ code, id: 4 })
  await waitFor(() => state(other).reaction?.seat === view.turn, 'reaction')
  assert.equal(state(other).reaction?.id, 4)
  assert.equal(state(actor).deadline, 0)
  for (let revision = 0; revision < 140; revision++) {
    await waitFor(() => peers.every(p => state(p).revision === revision), 'synchronized match')
    const current = state(first).view
    if (current.phase === 'end') {
      for (const p of peers) assert.ok(verify(state(p).view, view.commitment))
      console.log('✓ Server match, revisions, bids, ownership, reactions and seed replay verified for each seat.')
      return
    }
    const player = peers[current.turn]
    const seat = state(player).view
    assert.equal(seat.reveal, null)
    assert.ok(seat.legal.length > 0)
    if (seat.phase === 'play' && seat.hand.length === 9) {
      const foreign = state(peers[(current.turn + 1) % 4]).view.hand[0]
      await assert.rejects(move(player, { type: 'play', card: foreign }), /Illegal action/)
    }
    // Bid nine on each deal to finish within three deals at a target of 31.
    await move(player, seat.legal.at(-1)!)
  }
  assert.fail('Missing match end')
}

async function clocks(peers: DbConnection[]) {
  const [host] = peers
  await enter(host, '', { ...defaults, players: 6, difficulty: 'hard', timer: 3 })
  const { code, view } = state(host)
  assert.equal(view.hand.length, 9)
  assert.equal(state(host).players.filter(p => p.bot).length, 5)
  // A real human timeout and a real bot action, regardless of initial dealer.
  await waitFor(() => state(host).revision >= 1, 'automatic first turn')
  if (view.turn === 0) await waitFor(() => state(host).revision >= 2, 'bot turn')
  console.log('✓ Bo 6 scheduled hard bot made a legal bid.')
  // Fill remaining chairs so the next actor is certainly a human.
  for (const p of peers.slice(1)) await enter(p, code)
  await waitFor(() => peers.every(p => state(p).players.every(x => !x.bot)), 'six human seats')
  const before = state(host)
  assert.ok(before.deadline > 0)
  await waitFor(() => state(host).revision > before.revision, 'human timeout')
  assert.equal(state(host).view.bids[before.view.turn] !== null, true)
  console.log('✓ Human timeout automatically played by server.')

  // Keep an observer live while the active player disconnects and returns.
  const seat = state(host).view.turn
  const observer = peers[(seat + 1) % peers.length]
  const active = peers[seat]
  await waitFor(() => state(active).revision === state(host).revision, 'active turn')
  const snapshot = state(active)
  const token = active.token
  assert.ok(token)
  active.disconnect()
  await waitFor(() => !state(observer).players[seat].connected, 'disconnect')
  const resumed = await connect(token)
  await enter(resumed, code)
  const after = state(resumed)
  assert.equal(after.view.seat, seat)
  assert.deepEqual(after.view.hand, snapshot.view.hand)
  assert.equal(after.deadline, snapshot.deadline)
  assert.equal(after.revision, snapshot.revision)
  await move(resumed, after.view.legal[0])
  console.log('✓ Identity restored the same chair, cards and original deadline.')
}

try {
  const peers = await Promise.all(Array.from({ length: 6 }, () => connect()))
  await match(peers.slice(0, 4), peers[4])
  await assert.rejects(enter(peers[4], '', { ...defaults, players: 6, old: true }), /Invalid settings/)
  await enter(peers[4], '', { ...defaults, old: true })
  assert.equal(state(peers[4]).view.hand.length, 8)
  console.log('✓ Old Kout allows four seats and rejects six.')
  await clocks(peers)
} finally {
  for (const p of connections) p.disconnect()
}
