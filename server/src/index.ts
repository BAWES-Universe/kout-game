import {
  schema, table, t, ScheduleAt, SenderError, type InferSchema, type ReducerCtx,
} from 'spacetimedb/server'
import { hmac } from '@noble/hashes/hmac'
import { sha256 } from '@noble/hashes/sha256'
import { bytesToHex, hexToBytes } from '@noble/hashes/utils'
import { act, createGame, parseOptions, view, type Action, type Game } from '../../src/game/rules'
import { botPlayers, chooseAction } from '../../src/game/bots'
import type { Profile, Snapshot } from '../../src/session'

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
const db = schema({ room, presence, clock }, { env: { KOUT_DEAL_KEY: t.string() } })
export default db

type Ctx = ReducerCtx<InferSchema<typeof db>>
type Room = Pick<Snapshot, 'players' | 'reaction' | 'deadline'> & {
  code: string
  owners: (string | null)[]
  game: Game
  alarm: string | null
  turnLimit: number // preserved across a disconnect while others are seated
}
const now = (ctx: Ctx) => Number(ctx.timestamp.microsSinceUnixEpoch / 1000n)
const occupied = (r: Room) => r.players.some(p => !p.bot && p.connected)
const playing = (r: Room) => r.game.phase !== 'end' && r.game.phase !== 'round'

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
  const snapshot: Snapshot = {
    view: view(r.game, seat),
    players: r.players,
    reaction: r.reaction,
    deadline: r.players[r.game.turn].bot || !r.game.options.timer ? 0 : r.deadline,
    code: r.code,
  }
  return [{ code: r.code, revision: r.game.log.length, payload: JSON.stringify(snapshot) }]
})

function load(ctx: Ctx, code: string): Room {
  const row = ctx.db.room.code.find(code)
  if (!row) throw new SenderError('Table not found')
  return JSON.parse(row.payload)
}

function persist(ctx: Ctx, r: Room) {
  ctx.db.room.code.update({ code: r.code, payload: JSON.stringify(r) })
}

// A single pending alarm per table. A join elsewhere or a reaction must
// never buy the player on turn more time. Idle tables use no ticking job.
function schedule(ctx: Ctx, r: Room, sameTurn = false) {
  if (r.alarm) ctx.db.clock.id.delete(BigInt(r.alarm))
  const { game: g } = r
  const player = r.players[g.turn]
  r.deadline = 0
  if (playing(r) && occupied(r)) {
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
    // Hold the seats in a completely empty room for two hours.
    const wake = r.deadline || now(ctx) + 2 * 60 * 60 * 1000
    r.alarm = ctx.db.clock.insert({
      id: 0n, scheduledAt: ScheduleAt.time(BigInt(wake) * 1000n), code: r.code,
    }).id.toString()
  } else {
    r.alarm = null
  }
  persist(ctx, r)
}

function create(ctx: Ctx, options: string, host: Profile): Room {
  if (options.length > 512) throw new SenderError('Invalid settings')
  let opts
  try {
    opts = parseOptions(JSON.parse(options))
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
  const code = Array.from(derive('invite').slice(0, 12), b => alphabet[b & 31]).join('')
  const r: Room = {
    code,
    game: createGame(opts, bytesToHex(derive('seed'))),
    players: botPlayers(opts, host.avatar),
    owners: Array(opts.players).fill(null),
    reaction: null, deadline: 0, turnLimit: 0, alarm: null,
  }
  ctx.db.room.insert({ code, payload: JSON.stringify(r) })
  return r
}

function detach(ctx: Ctx, owner: string, code: string) {
  const r = load(ctx, code)
  const seat = r.owners.indexOf(owner)
  r.players[seat].connected = false
  ctx.db.presence.owner.delete(owner)
  if (!occupied(r) || seat === r.game.turn) schedule(ctx, r, true)
  else persist(ctx, r)
}

export const enter = db.reducer({
  code: t.string(), options: t.string(), name: t.string(), avatar: t.u8(),
}, (ctx, args) => {
  if (!ctx.connectionId || args.avatar > 7 || args.name.length > 80 || args.code.length > 12) {
    throw new SenderError('Invalid table or profile')
  }
  const owner = ctx.sender.toHexString()
  const profile: Profile = {
    name: Array.from(args.name.replace(/[\p{Cc}\p{Cf}<>]/gu, '').trim()).slice(0, 20).join('') || 'ضيف',
    avatar: args.avatar,
  }
  const active = ctx.db.presence.owner.find(owner)
  if (active && active.code !== args.code) detach(ctx, owner, active.code)
  const r = args.code ? load(ctx, args.code) : create(ctx, args.options, profile)
  const rejoining = r.owners.indexOf(owner)
  const seat = rejoining >= 0 ? rejoining : r.owners.indexOf(null)
  if (seat < 0) throw new SenderError('Table full')
  const paused = !occupied(r)
  const needsClock = paused || (seat === r.game.turn && (r.players[seat].bot || !r.players[seat].connected))
  r.owners[seat] = owner
  r.players[seat] = { ...profile, connected: true, bot: false }
  const link = { owner, code: r.code, connection: ctx.connectionId.toHexString() }
  if (active?.code === r.code) ctx.db.presence.owner.update(link)
  else ctx.db.presence.insert(link)
  if (needsClock) schedule(ctx, r, !paused && rejoining >= 0)
  else persist(ctx, r)
})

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

function advance(ctx: Ctx, r: Room, seat: number, action: Action) {
  const previous = r.game
  const game = act(previous, seat, action)
  r.game = game
  if (action.type === 'next') r.reaction = null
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

export const move = db.reducer({
  code: t.string(), revision: t.u32(), action: t.string(),
}, (ctx, args) => {
  const { r, seat } = ownSeat(ctx, args.code)
  if (args.revision !== r.game.log.length || (r.deadline && now(ctx) >= r.deadline)) {
    throw new SenderError('Turn expired')
  }
  if (args.action.length > 80) throw new SenderError('Illegal action')
  try {
    advance(ctx, r, seat, JSON.parse(args.action))
  } catch {
    throw new SenderError('Illegal action')
  }
  schedule(ctx, r)
})

export const react = db.reducer({ code: t.string(), id: t.u8() }, (ctx, args) => {
  const { r, seat } = ownSeat(ctx, args.code)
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
    ctx.db.room.code.delete(r.code)
    return
  }
  r.alarm = null
  const seat = r.game.turn
  const action = chooseAction(view(r.game, seat), r.game.options.difficulty)
  advance(ctx, r, seat, action)
  schedule(ctx, r)
})
