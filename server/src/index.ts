import {
  schema, table, t, ScheduleAt, SenderError, type InferSchema, type ReducerCtx,
} from 'spacetimedb/server'
import { hmac } from '@noble/hashes/hmac'
import { sha256 } from '@noble/hashes/sha256'
import { bytesToHex, hexToBytes } from '@noble/hashes/utils'
import { act, createGame, parseOptions, view, type Action, type Game } from '../../src/game/rules'
import { botPlayers, chooseAction } from '../../src/game/bots'
import { accountAt, challenge, credit, kuwaitDay, qualifies, reserve, standings, weekOf, type Account, type Participation } from './ledger'
import { dailyDeals, type Career, type Entry, type Reward } from '../../src/game/progress'
import { dealView, HAMAM_MS, type Profile, type Snapshot } from '../../src/session'

// Hands, the unrevealed seed, ownership and the wake-up queue never replicate.
// A single row per room lets a reducer change the whole deal atomically.
const room = table({ public: false }, {
  code: t.string().primaryKey(),
  payload: t.string(),
})
const presence = table({ public: false }, {
  owner: t.string().primaryKey(),
  code: t.string(),
  connection: t.string(),
})
const clock = table({ public: false }, {
  id: t.u64().primaryKey().autoInc(),
  scheduledAt: t.scheduleAt(),
  code: t.string(),
})
const member = table({ public: false }, {
  owner: t.string().primaryKey(),
  payload: t.string(),
})
// Only players with a ranked win need a row in the leaderboards. Board reads
// skip private game data and all accounts with no competitive points.
const competitor = table({ public: false }, {
  owner: t.string().primaryKey(),
  points: t.u32(),
  weekly: t.u32(),
  week: t.u32().index('btree'),
})
// Keep at most six timestamps per identity, with no codes or player data.
// The scheduled row deletes itself one minute after the most recent miss.
const inviteLimit = table({ public: false }, {
  id: t.u64().primaryKey().autoInc(),
  scheduledAt: t.scheduleAt(),
  owner: t.string().unique(),
  misses: t.array(t.u64()),
})
const db = schema({ room, presence, clock, member, competitor, inviteLimit }, { env: { KOUT_DEAL_KEY: t.string() } })
export default db

type Ctx = ReducerCtx<InferSchema<typeof db>>
type Room = Pick<Snapshot, 'players' | 'reaction' | 'deadline'> & {
  code: string
  owners: (string | null)[]
  game: Game
  // Absent on pre-Danah rooms. Existing private matches remain playable.
  ranked?: boolean
  lobby?: boolean
  seatingRevision?: number
  host?: number
  swap?: { from: number; to: number }
  reservedWeek?: number | null
  activity?: Participation[]
  rewards?: Record<number, Reward>
  hamamUntil?: number
  alarm: string | null
  turnLimit: number // preserved across a disconnect while others are seated
}
const now = (ctx: Ctx) => Number(ctx.timestamp.microsSinceUnixEpoch / 1000n)
const occupied = (r: Room) => r.players.some(p => !p.bot && p.connected)
// A lobby has no plays yet. Bind a seat action to the roster and offer the
// player actually saw, even if a new occupant requests the same two seats.
const revisionOf = (r: Room) => r.lobby ? r.seatingRevision ?? 0 : r.game.log.length
const playing = (r: Room) => !r.lobby && r.game.phase !== 'end' && r.game.phase !== 'round'

const state = t.row('State', {
  code: t.string().primaryKey(),
  revision: t.u32(),
  payload: t.string(),
})

// A subscription or SQL query needs no room or seat parameter and cannot
// choose one. Cross-check both indexes before constructing a card view.
export const myTable = db.view({ public: true }, t.array(state), ctx => {
  const owner = ctx.sender.toHexString()
  const active = ctx.db.presence.owner.find(owner)
  if (!active) return []
  const row = ctx.db.room.code.find(active.code)
  if (!row) return []
  const r: Room = JSON.parse(row.payload)
  const seat = r.owners.indexOf(owner)
  if (seat === -1) return []
  // A point lookup on the sender's key. Never run standings from a subscription.
  const member = ctx.db.member.owner.find(owner)
  const a: Account | undefined = member ? JSON.parse(member.payload) : undefined
  const deal = dealView(r.game, seat, !!r.hamamUntil)
  if (r.lobby) {
    deal.view = {
      ...deal.view, hand: [], legal: [], counts: r.players.map(() => 0),
      turn: -1, dealer: -1, commitment: '',
    }
  }
  const snapshot: Snapshot = {
    ...deal,
    lobby: !!r.lobby,
    host: r.host,
    swap: r.swap,
    players: r.players,
    reaction: r.reaction,
    deadline: r.hamamUntil || r.players[r.game.turn].bot || !r.game.options.timer ? 0 : r.deadline,
    code: r.code,
    ranked: !!r.ranked,
    reward: r.rewards?.[seat],
    progress: a && {
      level: a.stats.level, xp: a.stats.xp, points: a.stats.points, remaining: dailyDeals - a.starts,
      scoring: !!r.ranked && r.reservedWeek != null,
    },
  }
  return [{ code: r.code, revision: revisionOf(r), payload: JSON.stringify(snapshot) }]
})

function profileOf(args: Profile): Profile {
  if (args.avatar > 7 || args.name.length > 80) throw new SenderError('Invalid profile')
  const clean = args.name.replace(/[\p{Cc}\p{Cf}<>]/gu, '').trim()
  return { name: Array.from(clean).slice(0, 20).join('') || 'ضيف', avatar: args.avatar }
}

function account(ctx: Ctx, owner: string, profile: Profile): Account {
  const row = ctx.db.member.owner.find(owner)
  return accountAt(profile, kuwaitDay(now(ctx)), row ? JSON.parse(row.payload) : undefined)
}

function save(ctx: Ctx, owner: string, a: Account) {
  const row = { owner, payload: JSON.stringify(a) }
  if (ctx.db.member.owner.find(owner)) ctx.db.member.owner.update(row)
  else ctx.db.member.insert(row)
}

function remember(ctx: Ctx, owner: string, profile: Profile) {
  const a = account(ctx, owner, profile)
  a.stats.name = profile.name
  a.stats.avatar = profile.avatar
  save(ctx, owner, a)
  return a
}

// Read-only for scores. This single-request procedure updates only the
// authenticated caller's display name and avatar. It does not claim a seat.
// No automatic re-subscriptions or full leaderboard fan-out on every move.
export const career = db.procedure({ name: t.string(), avatar: t.u8() }, t.string(), (proc, args) =>
  proc.withTx(ctx => {
    const owner = ctx.sender.toHexString()
    const profile = profileOf(args)
    const a = remember(ctx, owner, profile)
    const week = weekOf(a.day)
    const cache = new Map([[owner, a.stats]])
    function player(id: string) {
      if (!cache.has(id)) cache.set(id, account(ctx, id, profile).stats)
      return cache.get(id)!
    }
    function project(rows: ReturnType<typeof standings>): Entry[] {
      return rows.map(({ owner: id, rank, points }) => {
        const { name, avatar, level } = player(id)
        return { name, avatar, level, rank, points, me: id === owner }
      })
    }
    function* currentWeek() {
      for (const score of ctx.db.competitor.week.filter(week)) {
        yield { owner: score.owner, points: score.weekly }
      }
    }
    const contacts = a.friends.length ? [owner, ...a.friends] : []
    const board: Career = {
      player: a.stats,
      all: project(standings(ctx.db.competitor.iter(), owner, a.stats.points)),
      weekly: project(standings(currentWeek(), owner, a.stats.weekly)),
      friends: contacts.length ? project(standings(
        contacts.map(id => ({ owner: id, points: player(id).points })), owner, a.stats.points, contacts.length, true,
      )) : [],
      remaining: dailyDeals - a.starts,
      active: a.active,
    }
    return JSON.stringify(board)
  })
)

function load(ctx: Ctx, code: string): Room {
  const row = ctx.db.room.code.find(code)
  if (!row) throw new SenderError('Table not found')
  return JSON.parse(row.payload)
}

function persist(ctx: Ctx, r: Room) {
  if (r.lobby) r.seatingRevision = (revisionOf(r) + 1) >>> 0
  ctx.db.room.code.update({ code: r.code, payload: JSON.stringify(r) })
}

function announceHamam(ctx: Ctx, r: Room) {
  if (r.game.hamam?.count) r.hamamUntil = now(ctx) + HAMAM_MS
}

// A single pending alarm per table. A join elsewhere or a reaction must
// never buy the player on turn more time. Idle tables use no ticking job.
function schedule(ctx: Ctx, r: Room, sameTurn = false) {
  if (r.alarm) ctx.db.clock.id.delete(BigInt(r.alarm))
  const { game: g } = r
  const player = r.players[g.turn]
  r.deadline = 0
  // Seat changes and reconnects must never restart the interlude.
  if (r.hamamUntil && occupied(r)) {
    if (r.hamamUntil > now(ctx)) r.deadline = r.hamamUntil
    else {
      delete r.hamamUntil
      sameTurn = false
    }
  }
  if (playing(r) && occupied(r) && !r.hamamUntil) {
    let start = now(ctx)
    if (g.phase === 'bid' && g.bids.every(bid => bid === null)) start += 1400
    if (g.phase === 'play' && g.tricks.length && !g.trick.length) start += 1100
    if (player.bot) r.deadline = start + ctx.random.integerInRange(850, 1300)
    else {
      if (!sameTurn) r.turnLimit = g.options.timer ? start + g.options.timer * 1000 : 0
      r.deadline = player.connected ? r.turnLimit : Math.min(start + 3200, r.turnLimit || Infinity)
    }
  }
  if (r.deadline || !occupied(r)) {
    // Empty lobbies are cheap to replace. Preserve active and legacy games.
    const wake = r.deadline || now(ctx) + (r.lobby ? 5 : 120) * 60_000
    r.alarm = ctx.db.clock.insert({
      id: 0n, scheduledAt: ScheduleAt.time(BigInt(wake) * 1000n), code: r.code,
    }).id.toString()
  } else {
    r.alarm = null
  }
  persist(ctx, r)
}

function create(ctx: Ctx, options: string, host: Profile, a: Account): Room {
  if (options.length > 512) throw new SenderError('Invalid settings')
  const ranked = options === 'ranked'
  let opts
  try {
    opts = ranked ? challenge : parseOptions(JSON.parse(options))
  } catch {
    throw new SenderError('Invalid settings')
  }

  // ctx.random is a timestamp-seeded game PRNG, suitable only for delays.
  // Domain-separated HMAC outputs hide the deal even from the room creator.
  const key = hexToBytes(ctx.env.KOUT_DEAL_KEY)
  if (key.length !== 32) throw new SenderError('Invalid server configuration')
  const context = [ctx.databaseIdentity.toHexString(), ctx.sender.toHexString(), String(ctx.timestamp.microsSinceUnixEpoch)]
  const derive = (purpose: string) => hmac(sha256, key, JSON.stringify(['kout-v1', purpose, ...context]))
  const alphabet = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ'
  // Ranked identifiers are private. Only friends' tables need a short code.
  // Pick another candidate if a live room already has it, in this transaction.
  const length = ranked ? 12 : 5
  let code = ''
  for (let i = 0; i < 16; i++) {
    const bytes = derive('invite/' + i)
    const next = Array.from(bytes.subarray(0, length), b => alphabet[b & 31]).join('')
    if (!ctx.db.room.code.find(next)) {
      code = next
      break
    }
  }
  if (!code) throw new SenderError('Table unavailable')
  const r: Room = {
    code, ranked, lobby: !ranked, host: 0,
    game: createGame(opts, bytesToHex(derive('seed'))),
    players: botPlayers(opts, host.avatar),
    owners: Array(opts.players).fill(null),
    reaction: null, deadline: 0, turnLimit: 0, alarm: null,
  }
  if (ranked) {
    announceHamam(ctx, r)
    a.active = code
    r.reservedWeek = reserve(a)
    save(ctx, ctx.sender.toHexString(), a)
  }
  ctx.db.room.insert({ code, payload: JSON.stringify(r) })
  return r
}

function detach(ctx: Ctx, owner: string, code: string) {
  const r = load(ctx, code)
  const seat = r.owners.indexOf(owner)
  r.players[seat].connected = false
  if (r.swap && [r.swap.from, r.swap.to].includes(seat)) delete r.swap
  ctx.db.presence.owner.delete(owner)
  if (!occupied(r) || seat === r.game.turn) schedule(ctx, r, true)
  else persist(ctx, r)
}

// Keep Danah working during rollout and if Pages stays on its old build.
// Older clients await a matching row on success. A failed five-character
// invite must commit without a row so the limiter survives the transaction.
export const enter = db.reducer({
  code: t.string(), options: t.string(), name: t.string(), avatar: t.u8(),
}, (ctx, args) => {
  if (!ctx.connectionId || args.code.length > 12) throw new SenderError('Invalid table or profile')
  const owner = ctx.sender.toHexString()
  const profile = profileOf(args)
  if (args.code.length === 5 && args.options !== 'ranked' && args.options !== 'resume') {
    joinInvite(ctx, args)
    return
  }
  const a = remember(ctx, owner, profile)
  // A stale tab must never take a different challenge or spend another start.
  if (args.options === 'ranked' && args.code !== (a.active ?? '')) {
    throw new SenderError('Challenge closed')
  }
  const r = args.code ? load(ctx, args.code) : create(ctx, args.options, profile, a)
  const seat = args.code ? r.owners.indexOf(owner) : 0
  if (seat < 0) throw new SenderError('Table not found')
  takeSeat(ctx, r, seat, profile)
})

const windowMicros = 60_000_000n
const missLimit = 6

// Reducer errors roll back writes. Return expected failures from a committed
// transaction instead, leaving any current profile, seat and timer untouched.
export const join = db.procedure({
  code: t.string(), name: t.string(), avatar: t.u8(),
}, t.string(), (proc, args) => proc.withTx(ctx => joinInvite(ctx, args)))

function joinInvite(ctx: Ctx, args: Profile & { code: string }) {
  if (!ctx.connectionId || !/^[2-9A-HJ-NP-Z]{5}$/.test(args.code)) return 'Table not found'
  const owner = ctx.sender.toHexString()
  const profile = profileOf(args)
  const row = ctx.db.room.code.find(args.code)
  const r: Room | undefined = row ? JSON.parse(row.payload) : undefined
  const reserved = r?.owners.indexOf(owner) ?? -1
  if (r && reserved >= 0) {
    remember(ctx, owner, profile)
    takeSeat(ctx, r, reserved, profile)
    return ''
  }

  const time = ctx.timestamp.microsSinceUnixEpoch
  const record = ctx.db.inviteLimit.owner.find(owner)
  const misses = record?.misses.filter(t => t > time - windowMicros) ?? []
  if (misses.length >= missLimit) return 'Too many invites'
  const seat = r?.owners.indexOf(null) ?? -1
  if (!r || r.ranked || !r.lobby || seat < 0) {
    misses.push(time)
    const scheduledAt = ScheduleAt.time(time + windowMicros)
    if (record) ctx.db.inviteLimit.id.update({ ...record, scheduledAt, misses })
    else ctx.db.inviteLimit.insert({ id: 0n, owner, scheduledAt, misses })
    if (!r || r.ranked) return 'Table not found'
    return r.lobby ? 'Table full' : 'Table started'
  }

  remember(ctx, owner, profile)
  takeSeat(ctx, r, seat, profile)
  return ''
}

export const expireInvites = db.reducer({ onSchedule: inviteLimit }, { job: inviteLimit.rowType }, ctx => {
  if (!ctx.senderAuth.isInternal) throw new SenderError('Scheduler only')
})

function takeSeat(ctx: Ctx, r: Room, seat: number, profile: Profile) {
  if (!ctx.connectionId) throw new SenderError('Invalid connection')
  const owner = ctx.sender.toHexString()
  const active = ctx.db.presence.owner.find(owner)
  if (active && active.code !== r.code) detach(ctx, owner, active.code)
  const rejoining = r.owners[seat] === owner
  const paused = !occupied(r)
  if (r.lobby && r.host === -1) r.host = seat
  const needsClock = paused || (seat === r.game.turn && (r.players[seat].bot || !r.players[seat].connected))
  r.owners[seat] = owner
  r.players[seat] = { ...profile, connected: true, bot: false }
  const link = { owner, code: r.code, connection: ctx.connectionId.toHexString() }
  if (active?.code === r.code) ctx.db.presence.owner.update(link)
  else ctx.db.presence.insert(link)
  if (needsClock) schedule(ctx, r, !paused && rejoining)
  else persist(ctx, r)
}

export const disconnected = db.clientDisconnected(ctx => {
  const owner = ctx.sender.toHexString()
  const active = ctx.db.presence.owner.find(owner)
  if (active && active.connection === ctx.connectionId?.toHexString()) detach(ctx, owner, active.code)
})

function ownSeat(ctx: Ctx, code: string) {
  const owner = ctx.sender.toHexString()
  const active = ctx.db.presence.owner.find(owner)
  if (active?.code !== code || active.connection !== ctx.connectionId?.toHexString()) {
    throw new SenderError('Not seated here')
  }
  const r = load(ctx, code)
  const seat = r.owners.indexOf(owner)
  if (seat < 0) throw new SenderError('Not seated here')
  return { r, seat }
}

function settleProgress(ctx: Ctx, r: Room) {
  const game = r.game
  const eligible = r.owners.filter((id, seat): id is string => !!id && qualifies(r.activity?.[seat], game))
  r.rewards = {}
  r.owners.forEach((owner, seat) => {
    if (!owner) return
    const ended = r.ranked && game.phase === 'end'
    const earns = eligible.includes(owner)
    if (!ended && !earns) return
    const a = account(ctx, owner, r.players[seat])
    if (ended && a.active === r.code) a.active = null
    if (earns) {
      const contacts = eligible.filter(id => id !== owner)
      const attempts = ++r.activity![seat].counted
      const reward = credit(a, game, seat, attempts, contacts, r.ranked ? r.reservedWeek ?? null : null)
      r.rewards![seat] = reward
      if (reward.points) {
        const { points, weekly } = a.stats
        const score = { owner, points, weekly, week: weekOf(a.day) }
        if (ctx.db.competitor.owner.find(owner)) ctx.db.competitor.owner.update(score)
        else ctx.db.competitor.insert(score)
      }
    }
    save(ctx, owner, a)
  })
}

function advance(ctx: Ctx, r: Room, seat: number, action: Action, manual = false) {
  const previous = r.game
  const game = act(previous, seat, action)
  r.game = game
  const activity = r.activity ??= r.players.map(() => ({ bid: false, plays: 0, counted: 0 }))
  if (action.type === 'next') {
    announceHamam(ctx, r)
    r.reaction = null
    delete r.rewards
    for (const p of activity) {
      p.bid = false
      p.plays = 0
    }
    if (r.ranked) {
      const owner = r.owners[0]!
      const a = account(ctx, owner, r.players[0])
      r.reservedWeek = reserve(a)
      save(ctx, owner, a)
    }
  } else if (manual) {
    if (action.type === 'bid') activity[seat].bid = true
    if (action.type === 'play') activity[seat].plays++
  }
  if (game.history.length > previous.history.length) settleProgress(ctx, r)
  if (game.phase === 'play' && game.tricks.length > previous.tricks.length
    && !r.players[game.turn].bot && (!r.reaction || now(ctx) - r.reaction.at > 6000)) {
    // A bot applauds a human partner's first trick or the deciding trick.
    const team = game.turn % 2
    const partner = r.players.findIndex((p, i) => p.bot && i % 2 === team)
    const goal = game.maker % 2 === team ? game.bid : (game.options.old ? 9 : 10) - game.bid
    if (partner >= 0 && (game.won[team] === 1 || game.won[team] === goal)) {
      r.reaction = { seat: partner, id: game.won[team] === goal ? 2 : 0, at: now(ctx) }
    }
  }
}

// The waiting room has no turn timer, card projection or play log. Seats are
// held by identities. Switching two people requires both to agree.
function arrange(ctx: Ctx, r: Room, seat: number, action: { type: string; seat?: number }) {
  if (action.type === 'start' && seat === r.host && !r.swap) {
    // A lobby created before this upgrade has not exposed a commitment yet.
    if (!r.game.hamam || r.game.options.jokerLead !== 'bawan') {
      r.game = createGame(r.game.options, r.game.seed)
    }
    r.lobby = false
    announceHamam(ctx, r)
    delete r.swap
  } else if (action.type === 'leave') {
    ctx.db.presence.owner.delete(r.owners[seat]!)
    r.owners[seat] = null
    r.players[seat] = botPlayers(r.game.options, r.players[0].avatar)[seat]
    if (seat === r.host) {
      const successor = r.players.findIndex(p => !p.bot && p.connected)
      r.host = successor >= 0 ? successor : r.owners.findIndex(id => !!id)
    }
    if (r.swap && [r.swap.from, r.swap.to].includes(seat)) delete r.swap
  } else if (action.type === 'decline' && r.swap && [r.host, r.swap.from, r.swap.to].includes(seat)) {
    delete r.swap
  } else if (action.type === 'sit' && typeof action.seat === 'number') {
    const to = action.seat
    if (!Number.isInteger(to) || to === seat || to < 0 || to >= r.owners.length) {
      throw new SenderError('Invalid seat')
    }
    const accepted = r.swap && r.swap.to === seat && r.swap.from === to
    if (r.swap && !accepted) throw new SenderError('Swap pending')
    if (r.owners[to] && !accepted) {
      if (!r.players[to].connected) throw new SenderError('Seat reserved')
      r.swap = { from: seat, to }
    } else {
      ;[r.owners[to], r.owners[seat]] = [r.owners[seat], r.owners[to]]
      ;[r.players[to], r.players[seat]] = [r.players[seat], r.players[to]]
      if (r.host === seat) r.host = to
      else if (r.host === to) r.host = seat
      delete r.swap
    }
  } else {
    throw new SenderError('Illegal action')
  }
  schedule(ctx, r)
}

export const move = db.reducer({
  code: t.string(), revision: t.u32(), action: t.string(),
}, (ctx, args) => {
  const { r, seat } = ownSeat(ctx, args.code)
  if (r.hamamUntil || args.revision !== revisionOf(r) || (r.deadline && now(ctx) >= r.deadline)) {
    throw new SenderError('Turn expired')
  }
  if (args.action.length > 80) throw new SenderError('Illegal action')
  try {
    const action = JSON.parse(args.action)
    if (r.lobby) return arrange(ctx, r, seat, action)
    advance(ctx, r, seat, action, true)
  } catch {
    throw new SenderError('Illegal action')
  }
  schedule(ctx, r)
})

export const react = db.reducer({ code: t.string(), id: t.u8() }, (ctx, args) => {
  const { r, seat } = ownSeat(ctx, args.code)
  if (r.lobby) throw new SenderError('Table not started')
  if (args.id > 7) throw new SenderError('Invalid reaction')
  if (r.reaction?.seat === seat && now(ctx) - r.reaction.at < 900) return
  r.reaction = { seat, id: args.id, at: now(ctx) }
  persist(ctx, r)
})

export const wake = db.reducer({ onSchedule: clock }, { job: clock.rowType }, (ctx, { job }) => {
  if (!ctx.senderAuth.isInternal) throw new SenderError('Scheduler only')
  const r = load(ctx, job.code)
  if (r.alarm !== job.id.toString()) return
  if (!occupied(r)) {
    if (r.ranked) {
      const owner = r.owners[0]!
      const a = account(ctx, owner, r.players[0])
      if (a.active === r.code) {
        a.active = null
        save(ctx, owner, a)
      }
    }
    ctx.db.room.code.delete(r.code)
    return
  }
  r.alarm = null
  if (r.hamamUntil) {
    delete r.hamamUntil
    return schedule(ctx, r)
  }
  const seat = r.game.turn
  const action = chooseAction(view(r.game, seat), r.game.options.difficulty)
  advance(ctx, r, seat, action)
  schedule(ctx, r)
})
