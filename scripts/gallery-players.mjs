// Disposable SpacetimeDB only. Earn the data shown on the profile screens by
// playing real games. The test has no direct access to the private tables.
import assert from 'node:assert/strict'
import { setTimeout as delay } from 'node:timers/promises'
import { DbConnection, tables } from '../src/online/bindings/index.ts'
import { defaults, verify } from '../src/game/rules.ts'
import { chooseAction } from '../src/game/bots.ts'

const profiles = ['ناصر', 'Fahad', 'نورة', 'Abdullah', 'دانة', 'Salem', 'مريم', 'Jassim']
const connect = (uri) =>
  new Promise((resolve, reject) => {
    DbConnection.builder()
      .withUri(uri)
      .withDatabaseName('kout-diwaniya')
      .onConnectError((_, error) => reject(error))
      .onConnect((db) => {
        db.subscriptionBuilder()
          .onApplied(() => resolve(db))
          .onError((e) => reject(e.event))
          .subscribe(tables.myTable)
      })
      .build()
  })

function snapshot(db) {
  const [row] = db.db.myTable.iter()
  return { ...JSON.parse(row.payload), code: row.code, revision: row.revision }
}

async function waitFor(test) {
  const deadline = Date.now() + 10000
  while (!test()) {
    assert(Date.now() < deadline, 'Waiting for private table updates')
    await delay(10)
  }
}

async function play(group, ranked = false, attempts = 0) {
  const { db: host, profile } = group[0]
  const options = ranked ? 'ranked' : JSON.stringify({ ...defaults, timer: 0, target: 31 })
  await host.reducers.enter({ ...profile, options, code: '' })
  if (!ranked) {
    const code = snapshot(host).code
    for (const guest of group.slice(1)) {
      const error = await guest.db.procedures.join({ ...guest.profile, code })
      if (error) throw new Error(error)
      await waitFor(() => [...guest.db.db.myTable.iter()].some((row) => row.code === code))
    }
    await waitFor(() => snapshot(host).players.every((p) => !p.bot))
    const { revision } = snapshot(host)
    await host.reducers.move({ code, revision, action: JSON.stringify({ type: 'start' }) })
  }
  const commitment = snapshot(host).view.commitment
  const deadline = Date.now() + 300000
  while (Date.now() < deadline) {
    const { revision, view } = snapshot(host)
    if (!ranked && (view.phase === 'round' || view.phase === 'end')) {
      await waitFor(() => group.every(({ db }) => snapshot(db).revision === revision))
      // Pause a real promotion from Rudhaif to Seib. Both partners earned
      // the same XP from their own moves. Keep the room for a later rejoin.
      const promoted = group.filter(({ db }) => {
        const { reward } = snapshot(db)
        return reward?.level === 3 && reward.previousLevel < 3
      })
      if (promoted.length) {
        if (view.phase === 'end') assert(verify(view, commitment))
        for (const player of promoted) player.levelRoom = snapshot(host).code
        return
      }
    }
    if (view.phase === 'end') {
      assert(verify(view, commitment))
      // A challenge may wrap up unusually early. Resume from a real settled
      // round so the gallery can show its reward and continue to another deal.
      if (ranked) {
        assert(attempts < 2, 'No third-round reward after three challenges')
        return play(group, true, attempts + 1)
      }
      assert(attempts < 20, 'Daily XP budget exhausted before Seib')
      return play(group, false, attempts + 1)
    }
    if (ranked && view.phase === 'round' && view.round === 3) return
    const seat = view.phase === 'round' ? 0 : view.turn
    const player = group[seat]
    // Wait for this seat to receive its actions before choosing a call.
    const state = player && snapshot(player.db)
    if (state?.revision !== revision || !state.view?.legal.length) {
      await delay(player ? 5 : 60)
      continue
    }
    const action = chooseAction(state.view, ranked ? 'hard' : 'normal')
    await player.db.reducers.move({ code: state.code, revision, action: JSON.stringify(action) })
  }
  assert.fail('Timed out building the local player history')
}

export async function players(uri) {
  assert.match(uri, /^http:\/\/127\.0\.0\.1:\d+$/)
  const peers = []
  try {
    for (const [avatar, name] of profiles.entries()) {
      peers.push({ db: await connect(uri), profile: { name, avatar } })
    }
    // One Arabic and one English profile on each side, on both tables.
    await Promise.all([0, 4].map((i) => play([peers[i], peers[i + 2], peers[i + 1], peers[i + 3]])))
    console.log('Earned Seib in two private groups with eight distinct players')
    await Promise.all(peers.map((peer) => play([peer], true)))
    const results = []
    for (const { db, profile, levelRoom } of peers) {
      const { player } = JSON.parse(await db.procedures.career(profile))
      assert(player.played && player.deals && player.xp)
      console.log(
        'Local player',
        player.name,
        player.played,
        'games',
        player.xp,
        'XP',
        player.points,
        'points',
      )
      if (levelRoom) results.push({ ...profile, token: db.token, points: player.points, levelRoom })
    }
    return results.sort((a, b) => b.points - a.points)
  } finally {
    for (const { db } of peers) db.disconnect()
  }
}
