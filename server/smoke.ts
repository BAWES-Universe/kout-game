import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { setTimeout as sleep } from 'node:timers/promises'
import { DbConnection, tables } from '../src/online/bindings'
import { act, createGame, defaults, isHamam, isJoker, suit, suits, verify, view as seatView, winner, type Action, type Options, type View } from '../src/game/rules'
import { kuwaitDay, weekOf } from './src/ledger'
import { settle } from '../tests/dealer'
import { chooseAction } from '../src/game/bots'
import type { Career } from '../src/game/progress'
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

function recover(db: DbConnection, code = '', options: Options = defaults) {
  return db.reducers.enter({ name: 'بدر', avatar: 3, options: JSON.stringify(options), code })
}

async function enter(db: DbConnection, code = '', options: Options = defaults) {
  if (code.length !== 5) return recover(db, code, options)
  const error = await db.procedures.join({ name: 'بدر', avatar: 3, code })
  if (error) throw new Error(error)
  await waitFor(() => [...db.db.myTable.iter()].some(row => row.code === code), 'invite response')
}

function inspect(query: string) {
  // Disposable loopback publisher only, never in the browser or the module.
  return JSON.parse(execFileSync(process.env.KOUT_TEST_CLI!, [
    'sql', '-s', uri, '--format', 'json', '--yes', name, query,
  ], { encoding: 'utf8' }))[0].rows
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
  assert.ok(snapshots.every(s => s.view.hand.length === 9))
  assert.equal(new Set(allCards).size, peers.length * 9)
  for (const p of [...peers, stranger]) {
    for (const table of ['room', 'presence', 'clock', 'member', 'competitor', 'invite_limit']) {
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
    assert.deepEqual(JSON.parse(payload).progress, own.progress)
    assert.doesNotMatch(payload, /"(?:friends|misses|starts|active|stats|identity|token)"/)
    assert.doesNotMatch(payload, /"(?:seed|log|hands|owners)"/)
    assert.equal(own.view.reveal, null)
    for (const card of allCards) {
      if (!own.view.hand.includes(card)) assert.ok(!payload.includes(JSON.stringify(card)))
    }
  }
  console.log('✓ Disjoint hands. SQL and WS isolate each caller. Unseated identity sees no rows.')
}

function assertSettled(v: View) {
  assert.ok(v.phase === 'round' || v.phase === 'end')
  const result = v.history.at(-1)!
  assert.equal(result.round, v.round)
  assert.deepEqual(result.won, v.won)
  const total = v.options.old ? 8 : 9
  assert.ok(v.tricks.length >= 1 && v.tricks.length <= total)
  assert.equal(v.tricks.length, v.won[0] + v.won[1])
  assert.equal(v.won[result.team], result.made ? v.bid : total + 1 - v.bid)
}

async function match(peers: DbConnection[], stranger: DbConnection) {
  const first = peers[0]
  await enter(first, '', { ...defaults, timer: 0, target: 31 })
  const { code } = state(first)
  assert.equal(state(first).players.filter(p => p.bot).length, 3)
  for (const p of peers.slice(1)) await enter(p, code)
  await waitFor(() => peers.every(p => state(p).players.every(x => !x.bot)), 'bot takeover')
  assert.deepEqual(peers.map(p => state(p).view.seat), [0, 1, 2, 3])
  await setup(first, { type: 'start' })
  await waitFor(() => peers.every(p => !state(p).lobby && !state(p).hamam), 'first deal')
  const { view } = state(first)
  await assert.rejects(enter(stranger, code), /Table full|Table started/)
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
    await waitFor(() => peers.every(p => state(p).revision === revision && !state(p).hamam), 'synchronized match')
    const current = state(first).view
    if (current.phase === 'round' || current.phase === 'end') {
      assertSettled(current)
      // Closing a deal must never reopen seating, even between deals.
      await assert.rejects(enter(stranger, code), /Table started/)
      await assert.rejects(setup(first, { type: 'sit', seat: 1 }), /Illegal action/)
      await assert.rejects(setup(first, { type: 'start' }), /Illegal action/)
      assert.ok(peers.every(p => state(p).reward?.xp), 'every active player earned the deal')
    }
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

async function career(db: DbConnection, name = 'بدر'): Promise<Career> {
  const payload = await db.procedures.career({ name, avatar: 2 })
  assert.doesNotMatch(payload, /"(?:seed|owners?|code|token|room|hand|log|identity)"/)
  return JSON.parse(payload)
}

function checkProgress(db: DbConnection, board: Career) {
  const { level, xp, points } = board.player
  const { ranked, progress } = state(db)
  // The ranked test covers the first two eligible deals.
  assert.deepEqual(progress, { level, xp, points, remaining: board.remaining, scoring: !!ranked })
}

async function progression(peers: DbConnection[], stranger: DbConnection) {
  for (const db of peers) {
    const { view, reward, revision, code } = state(db)
    const initial = await career(db, '<بدر>\u202E')
    checkProgress(db, initial)
    assert.equal(initial.player.name, 'بدر')
    assert.deepEqual(initial.all, [])
    assert.deepEqual(initial.weekly, [])
    assert.equal(initial.player.points, 0)
    assert.equal(initial.player.deals, view.round)
    assert.equal(initial.player.played, 1)
    assert.equal(initial.player.wins, Number(view.winner === view.seat % 2))
    assert.ok(initial.player.achievements.includes('circle'))
    assert.ok(initial.player.achievements.includes('debut'))
    assert.equal(initial.friends.length, 4)
    assert.equal(initial.friends.filter(p => p.me).length, 1)
    assert.ok(reward && reward.xp >= 10 && reward.points === 0)
    // Stale requests, submitted award claims, re-entry and changing a
    // profile cannot mint credit or replay a settlement.
    await assert.rejects(move(db, { type: 'next' }, revision - 1), /Turn expired/)
    await assert.rejects(db.reducers.move({ code, revision, action: '{"type":"award","xp":9999}' }), /Illegal action/)
    await enter(db, code)
    const final = await career(db)
    assert.deepEqual(final.player, initial.player)
    assert.deepEqual(state(db).reward, reward)
  }
  const unknown = await career(stranger)
  assert.equal(unknown.player.deals, 0)
  assert.deepEqual(unknown.friends, [])
  console.log('✓ Eligible private deals pay XP once. Personal stats and contacts stay scoped. Private play cannot mint rank.')
}

async function ranked(db: DbConnection, other: DbConnection) {
  const start = (code = '') => db.reducers.enter({ name: 'فهد', avatar: 1, options: 'ranked', code })
  const day = kuwaitDay(Date.now())
  const before = await career(db)
  const expired = '222222222222'
  await assert.rejects(start(expired), /Challenge closed/)
  assert.equal((await career(db)).remaining, before.remaining)
  // A second tab confirmed a fresh start just before the first tab played.
  assert.ok(db.token)
  const secondTab = await connect(db.token)
  assert.equal((await career(secondTab)).active, null)
  await start()
  await waitFor(() => !state(db).hamam, 'ranked opening')
  const { code, view, ranked } = state(db)
  assert.equal(ranked, true)
  assert.deepEqual(view.options, { ...defaults, target: 31, timer: 0, difficulty: 'hard' })
  assert.equal(view.seat, 0)
  await assert.rejects(enter(other, code), /Table not found/)
  await assert.rejects(start(code === expired ? '333333333333' : expired), /Challenge closed/)
  await assert.rejects(secondTab.reducers.enter({
    name: 'فهد', avatar: 1, options: 'ranked', code: '',
  }), /Challenge closed/)
  // Rejecting the stale request preserves the original connection's seat.
  await db.reducers.react({ code, id: 3 })
  secondTab.disconnect()
  await start(code)
  assert.equal(state(db).code, code)
  await enter(db, code)
  assert.equal(state(db).view.commitment, view.commitment)
  assert.equal(state(db).players.filter(p => p.bot).length, 3)
  const reserved = await career(db)
  if (kuwaitDay(Date.now()) === day) assert.equal(reserved.remaining, before.remaining - 1)
  checkProgress(db, reserved)
  assert.equal(reserved.active, code)
  assert.equal(reserved.player.points, 0)
  // Play until the call is made or broken, on the real scheduler.
  for (let step = 0; step < 50; step++) {
    const latest = state(db)
    if (latest.view.history.length) break
    if (latest.view.turn === 0) await move(db, chooseAction(latest.view, 'hard'))
    await waitFor(() => state(db).revision > latest.revision, 'server challenge move')
  }
  const result = state(db)
  assert.equal(result.view.history.length, 1)
  assertSettled(result.view)
  const after = await career(db, 'فهد')
  checkProgress(db, after)
  const earned = result.view.history[0].team === 0 ? 10 : 0
  assert.equal(after.player.deals, before.player.deals + 1)
  assert.equal(after.player.points, earned)
  assert.equal(result.reward?.points, earned)
  if (kuwaitDay(Date.now()) === day) assert.equal(after.remaining, reserved.remaining)
  assert.equal(after.active, result.view.phase === 'end' ? null : code)
  if (earned) {
    assert.deepEqual(after.all, [{ name: 'فهد', avatar: 2, points: 10, level: after.player.level, rank: 1, me: true }])
    if (weekOf(kuwaitDay(Date.now())) === weekOf(day)) assert.deepEqual(after.weekly, after.all)
    assert.equal((await career(other)).all[0].me, false)
  }
  if (result.view.phase === 'round') {
    await move(db, { type: 'next' })
    assert.equal(state(db).reward, undefined)
    const next = await career(db)
    checkProgress(db, next)
    if (kuwaitDay(Date.now()) === day) assert.equal(next.remaining, after.remaining - 1)
  }
  console.log('✓ Closed Expert challenge, fixed rules, attempt reservation, reroll protection and server settlement verified.')
}

type LobbyAction = { type: 'sit', seat: number } | { type: 'decline' | 'start' | 'leave' }

function setup(db: DbConnection, action: LobbyAction) {
  const { code, revision } = state(db)
  return db.reducers.move({ code, revision, action: JSON.stringify(action) })
}

async function waitingPrivacy(peers: DbConnection[]) {
  for (const db of peers) {
    const current = state(db)
    assert.equal(current.lobby, true)
    assert.deepEqual(current.view.hand, [])
    assert.deepEqual(current.view.legal, [])
    assert.equal(current.view.reveal, null)
    const query = await sql(db, 'SELECT * FROM my_table')
    assert.ok(query.ok)
    const [result] = await query.json()
    assert.equal(result.rows.length, 1)
    const payload = result.rows[0][2]
    assert.doesNotMatch(payload, /"(?:seed|log|hands|owners)"/)
    assert.deepEqual(JSON.parse(payload).view.hand, [])
    assert.deepEqual(JSON.parse(payload).view.legal, [])
  }
}

async function waitingRooms(peers: DbConnection[], stranger: DbConnection) {
  const [host, guest, third] = peers
  for (const players of [4, 6] as const) {
    await enter(host, '', { ...defaults, players, timer: 0 })
    const { code } = state(host)
    assert.equal(state(host).host, 0)
    assert.equal(state(host).view.seat, 0)
    await waitingPrivacy([host])
    await enter(guest, code)
    await enter(third, code)
    await waitFor(() => peers.every(peer => state(peer).players.filter(p => !p.bot).length === 3), 'waiting seats')
    await waitingPrivacy(peers)
    for (const db of peers) checkProgress(db, await career(db))
    await assert.rejects(setup(guest, { type: 'start' }))
    await assert.rejects(move(host, { type: 'bid', bid: 5 }))
    await assert.rejects(setup(guest, { type: 'sit', seat: players }))
    const original = state(guest).view.seat
    // A replacement in the same chair must not inherit a delayed acceptance.
    const from = state(third).view.seat
    await setup(third, { type: 'sit', seat: original })
    await waitFor(() => state(guest).swap?.from === from, 'initial request')
    const stale = state(guest).revision
    await setup(third, { type: 'leave' })
    await enter(stranger, code)
    assert.equal(state(stranger).view.seat, from)
    await setup(stranger, { type: 'sit', seat: original })
    await waitFor(() => state(guest).swap?.from === from && state(guest).revision !== stale, 'replacement offer')
    await assert.rejects(guest.reducers.move({
      code, revision: stale, action: JSON.stringify({ type: 'sit', seat: from }),
    }), /Turn expired/)
    assert.equal(state(guest).view.seat, original)
    assert.equal(state(stranger).view.seat, from)
    await setup(stranger, { type: 'leave' })
    await enter(third, code)
    await waitFor(() => peers.every(p => state(p).revision === state(third).revision), 'roster restored')
    const free = state(host).players.findIndex(p => p.bot)
    assert.ok(free > 0)
    // Moving to a bot chair requires no consent. Host rights follow identity.
    await setup(host, { type: 'sit', seat: free })
    await waitFor(() => peers.every(p => state(p).host === free), 'host moved to a free seat')
    assert.equal(state(host).view.seat, free)
    await setup(host, { type: 'sit', seat: original })
    await waitFor(() => peers.every(p => state(p).swap?.to === original), 'swap offered')
    assert.equal(state(guest).swap?.from, free)
    assert.equal(state(guest).view.seat, original)
    assert.equal(state(host).view.seat, free)
    await assert.rejects(setup(host, { type: 'start' }))
    await assert.rejects(setup(third, { type: 'decline' }))
    await setup(guest, { type: 'decline' })
    await waitFor(() => peers.every(p => !state(p).swap), 'swap declined')
    assert.equal(state(guest).view.seat, original)
    assert.equal(state(host).view.seat, free)
    // The requested player must choose the requester's chair to accept.
    await setup(guest, { type: 'sit', seat: free })
    await waitFor(() => state(host).swap?.from === original, 'reciprocal request')
    await setup(host, { type: 'sit', seat: original })
    await waitFor(() => peers.every(p => state(p).host === original && !state(p).swap), 'swap accepted')
    assert.equal(state(host).view.seat, original)
    assert.equal(state(guest).view.seat, free)
    await waitingPrivacy(peers)
    await assert.rejects(setup(guest, { type: 'start' }))
    await setup(host, { type: 'start' })
    await waitFor(() => peers.every(p => !state(p).lobby && state(p).view.hand.length === 9), 'host dealt')
    assert.equal(state(host).view.seat, original)
    assert.equal(state(guest).view.seat, free)
    await assert.rejects(setup(host, { type: 'sit', seat: 0 }))
    await assert.rejects(setup(host, { type: 'start' }))
    await assert.rejects(enter(stranger, code), /Table full|Table started/)
    // Let any opening bot calls finish before comparing SQL and socket rows.
    await waitFor(() => {
      const current = state(host)
      return !current.players[current.view.turn].bot &&
        peers.every(p => state(p).revision === current.revision)
    }, 'first untimed human turn')
    await verifyPrivacy(peers, stranger)
  }
  console.log('✓ Bo 4 and Bo 6 keep cards sealed through seat changes, consent and host-only start.')
}

async function jokerPlays(peers: DbConnection[], players: 4 | 6) {
  const seats = peers.slice(0, players)
  const [host] = seats
  // Submit stale room settings. Only the disposable loopback publisher
  // can inspect the sealed deal to pick a reproducible line of play.
  for (const bid of [8, 9, 5, 6]) {
    const options: Options = { ...defaults, players, timer: 0, jokerLead: 'standard' }
    for (let attempt = 0; ; attempt++) {
      assert.ok(attempt < 400, 'No suitable loopback deal')
      await enter(host, '', options)
      const { code, view } = state(host)
      assert.equal(view.options.jokerLead, 'bawan')
      const [[payload]] = inspect(`SELECT payload FROM room WHERE code = '${code}'`)
      const initial = createGame(options, JSON.parse(payload).game.seed)
      if (initial.hamam?.count) continue
      const color = bid === 8 ? 'JR' : 'JB'
      // On six, look for a real Hokom ace whose partner can keep a joker.
      const trump = bid !== 6 ? 'S' : suits.find(s => {
        const ace = initial.hands.findIndex(hand => hand.includes('A' + s))
        const opponent = initial.hands[(ace + 1) % players]
        const partner = initial.hands[(ace + 2) % players]
        return opponent.some(c => suit(c) === s) && opponent.some(c => !isJoker(c) && suit(c) !== s)
          && partner.some(isJoker) && !partner.some(c => suit(c) === s)
      })
      if (!trump) continue
      const leadCard = bid === 6 ? 'A' + trump : color
      const caller = bid === 5 ? initial.turn : initial.hands.findIndex(hand => hand.includes(leadCard))
      let g = initial
      function add(action: Action) {
        g = act(g, g.turn, action)
      }
      while (g.phase === 'bid') add({ type: 'bid', bid: g.turn === caller ? bid : 0 })
      add({ type: 'trump', suit: trump })
      if (bid === 9 || bid === 6) add({ type: 'play', card: leadCard })
      if (bid === 6) {
        const reply = seatView(g, g.turn).legal.find(a => a.type === 'play' && !isJoker(a.card))
        assert.ok(reply)
        add(reply)
        assert.equal(winner(g.trick, trump), caller)
        const partner = seatView(g, g.turn)
        assert.deepEqual(partner.legal, partner.hand.map(card => ({ type: 'play', card })))
        const discard = chooseAction(partner, 'hard')
        assert.ok(discard.type === 'play' && !isJoker(discard.card))
        add(discard)
      }
      if (bid === 5) {
        // Leave jokers until last. Look for a tied 4–4 deal in which
        // whoever wins the eighth hand will have to open with one.
        while (g.phase === 'play') {
          const legal = seatView(g, g.turn).legal
          add(legal.find(a => a.type === 'play' && !isJoker(a.card)) ?? legal[0])
        }
        if (g.tricks.length !== 9 || !g.tricks[8][0].dead) continue
      }
      for (const p of seats.slice(1)) await enter(p, code)
      await waitFor(() => state(host).players.every(p => !p.bot), 'joker seats filled')
      await setup(host, { type: 'start' })
      const line = g.log
      g = initial
      for (let revision = 0; revision <= line.length; revision++) {
        await waitFor(() => seats.every(p => !state(p).lobby && state(p).revision === revision), 'joker play')
        for (const [seat, db] of seats.entries()) assert.deepEqual(state(db).view, seatView(g, seat))
        if (revision === line.length) break
        if (bid === 6 && g.trick.length === 1) {
          // The opponent still has the suit. A plain discard is illegal here
          // but legal for the next player who holds only a joker and side suits.
          const actor = seats[g.turn]
          const offSuit = state(actor).view.hand.find(c => !isJoker(c) && suit(c) !== trump)
          assert.ok(offSuit)
          await assert.rejects(move(actor, { type: 'play', card: offSuit }), /Illegal action/)
          assert.equal(state(actor).revision, revision)
        }
        await move(seats[g.turn], line[revision])
        g = act(g, g.turn, line[revision])
      }
      if (bid === 8) {
        const player = seats[caller]
        assert.ok(state(player).view.hand.includes('JR'))
        await assert.rejects(move(player, { type: 'play', card: 'JR' }), /Illegal action/)
        assert.equal(state(player).revision, line.length)
        await move(player, state(player).view.legal[0])
      } else if (bid === 9) {
        assert.deepEqual(g.trick, [{ card: 'JB', seat: caller, dead: false }])
      } else if (bid === 6) {
        const partner = state(seats[(caller + 2) % players]).view
        assert.ok(partner.hand.some(isJoker))
        assert.equal(partner.hand.length, 8)
        assert.equal(winner(partner.trick, trump), caller)
      } else {
        assert.ok(g.tricks[8][0].dead)
        assert.notEqual(winner(g.tricks[8], 'S'), g.tricks[8][0].seat)
      }
      break
    }
  }
  console.log(`✓ Bo ${players} kept a joker behind partner’s Hokom ace, rejected red on eight, allowed black on Bawan and resolved a dead last lead in sync.`)
}

async function dealerOrder(peers: DbConnection[], players: 4 | 6, old = false) {
  const seats = peers.slice(0, players)
  const [host] = seats
  const options: Options = { ...defaults, players, old, forceDealer: false, bawan: 'never', timer: 0 }
  // Select a real loopback deal with three broken calls. That gives us
  // a pass, a deficit, a tie and a lead change without editing any state.
  for (let attempt = 0; attempt < 20; attempt++) {
    await enter(host, '', options)
    const { code } = state(host)
    const [[payload]] = inspect(`SELECT payload FROM room WHERE code = '${code}'`)
    const initial = createGame(options, JSON.parse(payload).game.seed)
    const { dealer, turn: right } = initial
    let game = initial
    for (const caller of [-1, dealer, right, right]) {
      const result = settle(game, caller)
      if (result.phase !== 'round' || result.history.at(-1)!.made) break
      game = act(result, 0, { type: 'next' })
    }
    if (game.round !== 5) continue

    for (const p of seats.slice(1)) await enter(p, code)
    await waitFor(() => state(host).players.every(p => !p.bot), 'dealer test seats')
    await setup(host, { type: 'start' })
    const line = game.log
    game = initial
    const dealers: number[] = []
    for (let revision = 0; revision <= line.length; revision++) {
      await waitFor(() => seats.every(p => {
        const s = state(p)
        return !s.lobby && !s.hamam && s.revision === revision
      }), 'synchronized dealer and first call')
      for (const [seat, db] of seats.entries()) assert.deepEqual(state(db).view, seatView(game, seat))
      if (game.phase === 'bid' && game.bids.every(b => b === null)) {
        const v = state(host).view
        dealers.push(v.dealer)
        assert.equal(v.dealerRule, 'trailing')
        assert.equal(v.turn, (v.dealer + 1) % players)
        assert.ok(v.scores[v.turn % 2] >= v.scores[v.dealer % 2])
        await assert.rejects(move(seats[v.dealer], { type: 'bid', bid: 5 }), /Illegal action/)
      }
      if (revision === line.length) break
      const action = line[revision]
      const actor = action.type === 'next' ? (game.dealer + 2) % players : game.turn
      await move(seats[actor], action)
      game = act(game, actor, action)
    }
    assert.deepEqual(dealers, [dealer, dealer, dealer, dealer, right])
    console.log('✓ Pass, deficit, tie, lead change and first call verified on all seats in', old ? 'Old Kout' : 'Bo ' + players)
    return
  }
  assert.fail('No suitable loopback deal for trailing-team rotation')
}

async function hamam(peers: DbConnection[]) {
  // Only the disposable loopback publisher can look inside sealed lobbies.
  // Find a real Bo 6 redraw without adding a seed override to the module.
  const [host] = peers
  const options: Options = { ...defaults, players: 6, timer: 30 }
  for (let attempt = 0; attempt < 400; attempt++) {
    await enter(host, '', options)
    const { code, hamam, view } = state(host)
    assert.equal(hamam, undefined)
    assert.deepEqual(view.hand, [])
    const [[payload]] = inspect(`SELECT payload FROM room WHERE code = '${code}'`)
    const expected = createGame(options, JSON.parse(payload).game.seed)
    if (!expected.hamam?.count) continue
    for (const p of peers.slice(1)) await enter(p, code)
    await waitFor(() => state(host).players.every(p => !p.bot), 'six seats before Hamam')
    const progress = peers.map(p => state(p).progress)
    await setup(host, { type: 'start' })
    await waitFor(() => peers.every(p => !state(p).lobby), 'Hamam')
    for (const [seat, db] of peers.entries()) {
      const s = state(db)
      assert.deepEqual(s.hamam, { count: expected.hamam.count, yours: expected.hamam.seats.includes(seat) })
      assert.equal(s.deadline, 0)
      assert.equal(s.revision, 0)
      assert.deepEqual(s.view.hand, expected.hands[seat])
      assert.deepEqual(s.view.legal, [])
      assert.deepEqual(s.view.counts, Array(6).fill(9))
      for (const card of expected.hands.flat()) {
        if (!s.view.hand.includes(card)) assert.ok(!JSON.stringify(s).includes(JSON.stringify(card)))
      }
      assert.doesNotMatch(JSON.stringify(s), /"(?:hands|seats|seed|log|owners)"/)
    }
    const opener = peers[expected.turn]
    await assert.rejects(move(opener, { type: 'bid', bid: 5 }), /Turn expired/)
    await opener.reducers.react({ code, id: 3 })
    await recover(opener, code)
    await waitFor(() => peers.every(p => !state(p).hamam), 'synchronized redeal')
    for (const [seat, db] of peers.entries()) {
      const s = state(db)
      assert.equal(s.revision, 0)
      assert.equal(s.view.round, 1)
      assert.equal(s.view.dealer, expected.dealer)
      assert.equal(s.view.turn, (expected.dealer + 1) % options.players)
      assert.equal(s.view.turn, expected.turn)
      assert.equal(s.reaction?.id, 3)
      assert.equal(s.view.commitment, expected.commitment)
      assert.deepEqual(s.view.hand, expected.hands[seat])
      assert.ok(!isHamam(s.view.hand))
      assert.deepEqual(s.view.scores, [0, 0])
      assert.deepEqual(s.view.history, [])
      assert.deepEqual(s.progress, progress[seat])
      assert.equal(s.reward, undefined)
      assert.ok(s.deadline > Date.now() + 29_000)
    }
    await move(opener, { type: 'bid', bid: 5 })
    assert.equal(state(opener).revision, 1)
    console.log('✓ Six clients received only their own accepted cards. Hamam blocked bidding and kept reactions. Full clock, no credit.')
    return
  }
  assert.fail('No Hamam in 400 Bo 6 deals')
}

// One real scheduled bot, all other seats held by independent connections.
// Only the disposable loopback publisher can reconstruct the reference game.
async function expertTable(peers: DbConnection[], players: 4 | 6, old = false) {
  const humans = peers.slice(0, players - 1)
  const [host] = humans
  const options = { ...defaults, players, old, timer: 0 }
  await enter(host, '', options)
  const { code } = state(host)
  assert.equal(state(host).view.options.difficulty, 'hard')
  const [[payload]] = inspect(`SELECT payload FROM room WHERE code = '${code}'`)
  let game = createGame(options, JSON.parse(payload).game.seed)
  for (const guest of humans.slice(1)) await enter(guest, code)
  const bot = players - 1
  await waitFor(() => state(host).players.filter(p => p.bot).length === 1, 'one Expert seat')
  assert.ok(state(host).players[bot].bot)
  await setup(host, { type: 'start' })
  const phases = new Set<string>()
  while (true) {
    await waitFor(() => humans.every(db => {
      const s = state(db)
      return !s.lobby && !s.hamam && s.revision === game.log.length
    }), 'scheduled Expert move')
    for (const [seat, db] of humans.entries()) {
      const observed = state(db)
      assert.deepEqual(observed.view, seatView(game, seat))
      // A first-deal Bawan can legitimately release the final receipt.
      if (game.phase === 'end') {
        assert.ok(verify(observed.view, game.commitment))
        continue
      }
      const raw = JSON.stringify(observed)
      assert.doesNotMatch(raw, /"(?:seed|log|hands|owners)"/)
      for (const card of game.hands[bot]) assert.ok(!raw.includes(JSON.stringify(card)))
    }
    // Exercise the same deductions, late exits and settlement as solo,
    // checking every connected projection after each scheduled action.
    if (game.history.length) break
    const v = seatView(game, game.turn)
    // Humans pass when possible. Use the normal scheduler for every bot
    // action and compare the resulting public play to the local engine.
    const action = game.turn === bot ? chooseAction(v, 'hard') : v.legal[0]
    if (game.turn === bot) phases.add(v.phase)
    else await move(humans[game.turn], action)
    game = act(game, game.turn, action)
  }
  assert.ok(phases.has('bid') && phases.has('play'))
  console.log('✓ Scheduled Expert agrees with solo and keeps unplayed cards private in', old ? 'Old Kout' : 'Bo ' + players)
}

async function clocks(peers: DbConnection[]) {
  const [host] = peers
  const options: Options = { ...defaults, players: 6, difficulty: 'hard', timer: 3 }
  await enter(host, '', options)
  await setup(host, { type: 'start' })
  await waitFor(() => !state(host).hamam, 'opening bid')
  const { view } = state(host)
  assert.equal(view.hand.length, 9)
  assert.equal(state(host).players.filter(p => p.bot).length, 5)
  // A real human timeout and a real bot action, regardless of initial dealer.
  await waitFor(() => state(host).revision >= 1, 'automatic first turn')
  if (view.turn === 0) await waitFor(() => state(host).revision >= 2, 'bot turn')
  console.log('✓ Bo 6 scheduled hard bot made a legal bid.')
  await assert.rejects(enter(peers[1], state(host).code), /Table full|Table started/)
  // Start a separate full table. A game in progress cannot add new players.
  await enter(host, '', options)
  const { code } = state(host)
  for (const p of peers.slice(1)) await enter(p, code)
  await waitFor(() => peers.every(p => state(p).players.every(x => !x.bot)), 'six human seats')
  await setup(host, { type: 'start' })
  await waitFor(() => peers.every(p => !state(p).lobby && !state(p).hamam), 'six-player deal')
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

function checkExpiry(code: string, minutes: number | null) {
  const rows = inspect(`SELECT scheduled_at FROM clock WHERE code = '${code}'`)
  if (minutes === null) return assert.deepEqual(rows, [])
  assert.equal(rows.length, 1)
  const [kind, [micros]] = rows[0][0]
  assert.equal(kind, 1)
  assert.ok(Math.abs(micros / 1000 - Date.now() - minutes * 60_000) < 5000)
}

async function invites() {
  const host = await connect()
  const guest = await connect()
  await enter(host)
  await enter(guest)
  const { code } = state(host)
  const before = state(guest)
  const wrong = ['22222', '33333', '44444'].find(value => value !== code && value !== before.code)!
  // One budget for Danah's reducer and the current procedure.
  await recover(guest, wrong)
  assert.deepEqual(state(guest), before)
  for (let i = 0; i < 5; i++) await assert.rejects(enter(guest, wrong), /Table not found/)
  const released = Date.now() + 61_000
  await assert.rejects(enter(guest, code), /Too many invites/)
  await recover(guest, code)
  assert.deepEqual(state(guest), before)
  assert.ok(guest.token)
  const tab = await connect(guest.token)
  await assert.rejects(enter(tab, wrong), /Too many invites/)
  await assert.rejects(enter(tab, code), /Too many invites/)
  // An unsuccessful request from another connection cannot evict the guest.
  await setup(guest, { type: 'sit', seat: 2 })
  assert.equal(state(guest).view.seat, 2)
  guest.disconnect()
  await enter(tab, before.code)
  assert.equal(state(tab).view.seat, 2)
  await recover(tab, before.code)
  assert.equal(state(tab).view.seat, 2)
  await enter(tab)
  checkExpiry(before.code, 5)
  const started = state(tab).code
  await setup(tab, { type: 'start' })
  await recover(tab, before.code)
  checkExpiry(before.code, null)
  checkExpiry(started, 120)
  await assert.rejects(enter(tab, code), /Too many invites/)
  const friend = await connect()
  await enter(friend, code)
  console.log('✓ Invite misses persist across tabs, re-entry and new rooms. Failure keeps the seat. The code works for a friend.')
  const query = `SELECT misses FROM invite_limit WHERE owner = '${tab.identity!.toHexString()}'`
  assert.equal(inspect(query)[0][0].length, 6)
  console.log('✓ Empty lobby scheduled for five minutes, reconnect cancels it. Started match retains two hours.')
  return async () => {
    await sleep(Math.max(0, released - Date.now()))
    assert.deepEqual(inspect(query), [])
    await enter(tab, code)
    assert.equal(state(tab).code, code)
    console.log('✓ A real minute later the guest can use the invite again.')
  }
}

// Start with the previous release on the same isolated server. Preserve a
// partly played deal, XP already earned, a sealed lobby and a daily attempt.
async function upgrade() {
  const peers = await Promise.all(Array.from({ length: 4 }, () => connect()))
  const [host] = peers
  await recover(host, '', { ...defaults, jokerLead: 'standard', timer: 0, target: 71, bawan: 'never' })
  const { code } = state(host)
  for (const p of peers.slice(1)) await recover(p, code)
  await waitFor(() => state(host).players.every(p => !p.bot), 'Danah lobby')
  await setup(host, { type: 'start' })
  async function advanceUntil(players: DbConnection[], revision: number, done: (v: View) => boolean) {
    for (; revision < 400; revision++) {
      await waitFor(() => players.every(p => state(p).revision === revision && !state(p).hamam), 'synchronized upgrade play')
      const v = state(players[0]).view
      if (done(v)) return
      const actor = players[v.turn]
      await move(actor, state(actor).view.legal.at(-1)!)
    }
    assert.fail('No match result')
  }
  await advanceUntil(peers, 0, v => v.round === 2 && v.trick.length === 2)
  const before = peers.map(state)
  assert.equal(before[0].view.options.jokerLead, 'standard')
  const stats = await Promise.all(peers.map(async p => (await career(p)).player))
  assert.ok(stats.every(p => p.xp > 0 && p.deals === 1))
  assert.ok(before.every(s => !s.progress))
  const lobby = await connect()
  await recover(lobby, '', { ...defaults, jokerLead: 'standard', difficulty: 'normal' })
  const invite = state(lobby).code
  const daily = await connect()
  await daily.reducers.enter({ name: 'فهد', avatar: 1, options: 'ranked', code: '' })
  const board = await career(daily)
  assert.ok(board.active)
  const commitment = state(daily).view.commitment
  for (const db of [...peers, lobby, daily]) db.disconnect()
  await waitFor(() => !inspect('SELECT code FROM presence').length, 'Danah disconnects')

  execFileSync(process.execPath, ['server/ship.test.mjs', uri], { stdio: 'inherit' })
  const resumed = await Promise.all(peers.map(async (p, index) => {
    const db = await connect(p.token)
    await recover(db, code)
    assert.deepEqual(state(db).view, before[index].view)
    assert.equal(state(db).revision, before[index].revision)
    const current = await career(db)
    assert.deepEqual(current.player, stats[index])
    assert.equal(current.friends.length, peers.length)
    checkProgress(db, current)
    return db
  }))
  await advanceUntil(resumed, before[0].revision, v => v.phase === 'end')
  for (const p of resumed) {
    const final = state(p).view
    assert.equal(final.dealerRule, undefined)
    assert.equal(final.dealer, (before[0].view.dealer + final.round - before[0].view.round) % 4)
    assert.ok(verify(final, before[0].view.commitment))
    assert.equal((await career(p)).player.deals, state(p).view.round)
  }
  const owner = await connect(lobby.token)
  await recover(owner, invite)
  const guest = await connect()
  await recover(guest, invite)
  assert.equal(state(guest).code, invite, 'Danah must still be able to join if Pages is delayed')
  await waitingPrivacy([owner, guest])
  await waitFor(() => state(owner).revision === state(guest).revision, 'restored seats')
  await setup(owner, { type: 'start' })
  assert.equal(state(owner).view.options.jokerLead, 'bawan')
  assert.equal(state(owner).view.dealerRule, 'trailing')
  assert.equal(state(owner).view.options.difficulty, 'normal')
  const ranked = await connect(daily.token)
  await recover(ranked, board.active)
  assert.equal(state(ranked).view.commitment, commitment)
  const current = await career(ranked)
  assert.equal(current.active, board.active)
  assert.equal(current.remaining, board.remaining)
  console.log('✓ Upgrade from Danah preserved four hands, original replay, stats, friends, invite and challenge reservation.')
}

try {
  if (process.argv[3] === '--upgrade') await upgrade()
  const recheck = await invites()
  const peers = await Promise.all(Array.from({ length: 6 }, () => connect()))
  await match(peers.slice(0, 4), peers[4])
  await progression(peers.slice(0, 4), peers[4])
  await ranked(peers[4], peers[5])
  await assert.rejects(enter(peers[4], '', { ...defaults, players: 6, old: true }), /Invalid settings/)
  await enter(peers[4], '', { ...defaults, old: true })
  await waitingPrivacy([peers[4]])
  await setup(peers[4], { type: 'start' })
  await waitFor(() => !state(peers[4]).hamam, 'Old Kout opening')
  assert.equal(state(peers[4]).view.hand.length, 8)
  console.log('✓ Old Kout allows four seats and rejects six.')
  await waitingRooms(peers.slice(0, 3), peers[5])
  await jokerPlays(peers, 4)
  await jokerPlays(peers, 6)
  await hamam(peers)
  await dealerOrder(peers, 4)
  await dealerOrder(peers, 6)
  await dealerOrder(peers, 4, true)
  await expertTable(peers, 4)
  await expertTable(peers, 6)
  await expertTable(peers, 4, true)
  await clocks(peers)
  await recheck()
} finally {
  for (const p of connections) p.disconnect()
}
