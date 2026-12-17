import { botPlayers, chooseAction } from './game/bots'
import {
  act, createGame, view, type Action, type Game, type Options,
} from './game/rules'
import type { Profile, Session, Snapshot } from './session'

const saveKey = 'kout.solo.v1'

function saveGame({ phase, seed, log, options }: Game) {
  try {
    if (phase === 'end') localStorage.removeItem(saveKey)
    else localStorage.setItem(saveKey, JSON.stringify({ seed, options, log }))
  } catch {
    // Storage is optional in private tabs and third-party frames.
  }
}

function loadGame(): Game | undefined {
  try {
    const data = JSON.parse(localStorage.getItem(saveKey) ?? 'null')
    if (!data || !Array.isArray(data.log)) return
    let game = createGame(data.options, data.seed)
    for (const move of data.log) game = act(game, game.turn, move)
    if (game.phase !== 'end') return game
  } catch {
    // Discard malformed or incompatible saves. Never trust stored hands.
  }
}

export function hasSave() {
  return !!loadGame()
}

function newSeed() {
  const bytes = crypto.getRandomValues(new Uint8Array(32))
  return Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('')
}

/** A local practice table. Online rooms never pass through this session. */
export function solo(
  options: Options,
  profile: Profile,
  onState: (state: Snapshot) => void,
  resume = false,
): Session {
  let game = (resume ? loadGame() : undefined) ?? createGame(options, newSeed())
  const players = botPlayers(game.options, profile.avatar)
  players[0] = { ...profile, connected: true, bot: false }
  let deadline = 0
  let reaction: Snapshot['reaction'] = null
  let timer: ReturnType<typeof setTimeout> | undefined
  let reply: ReturnType<typeof setTimeout> | undefined
  let closed = false

  function emit() {
    if (!closed) onState({ view: view(game, 0), players, deadline, code: null, reaction })
  }

  function respond(seat: number, id: number, delay: number) {
    clearTimeout(reply)
    reply = setTimeout(() => {
      reaction = { seat, id, at: Date.now() }
      emit()
    }, delay)
  }

  function schedule(pause: number) {
    clearTimeout(timer)
    deadline = 0
    if (game.phase !== 'round' && game.phase !== 'end') {
      const human = game.turn === 0
      const think = human ? game.options.timer * 1_000 : 850 + Math.round(Math.random() * 400)
      if (think) {
        if (human) deadline = Date.now() + pause + think
        timer = setTimeout(() => {
          if (!closed) advance(chooseAction(view(game, game.turn), game.options.difficulty))
        }, pause + think)
      }
    }
    saveGame(game)
    emit()
  }

  function advance(action: Action) {
    const previous = game
    game = act(game, game.turn, action)
    const collected = game.tricks.length > previous.tricks.length
    if (action.type === 'next') {
      clearTimeout(reply)
      reaction = null
    } else if (collected && game.phase === 'play' && game.turn === 0
      && (!reaction || Date.now() - reaction.at > 6000)) {
      // A teammate applauds the first trick you take and the clincher.
      const goal = game.maker % 2 === 0 ? game.bid : (game.options.old ? 9 : 10) - game.bid
      if (game.won[0] === goal) respond(2, 2, 460)
      else if (game.won[0] === 1) respond(2, 0, 460)
    }
    schedule(action.type === 'next' ? 1800 : collected ? 1500 : 0)
  }

  queueMicrotask(() => {
    if (!closed) schedule(game.bids.every(b => b === null) ? 1800 : 0)
  })

  return {
    act(action) {
      if (closed || (game.turn !== 0 && game.phase !== 'round')) return
      advance(action)
    },
    react(id) {
      if (closed || !Number.isInteger(id) || id < 0 || id > 7) return
      reaction = { seat: 0, id, at: Date.now() }
      const replies = [6, 1, 4, 3, 1, 6, 0, 7]
      const seat = 1 + Math.floor(Math.random() * (players.length - 1))
      respond(seat, replies[id], 1300 + Math.floor(Math.random() * 600))
      emit()
    },
    close() {
      closed = true
      clearTimeout(timer)
      clearTimeout(reply)
    },
  }
}
