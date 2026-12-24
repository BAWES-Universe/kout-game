import { botPlayers, chooseAction } from './game/bots'
import { act, createGame, replay, view, type Action, type Game, type Options, type View } from './game/rules'
import { dealView, HAMAM_MS, type Profile, type Session, type Snapshot } from './session'

// A still-open older tab must not overwrite a match it cannot replay.
// Storage generations are independent of the commitment version.
const saveKey = 'kout.solo.v6'
const lessonKey = 'kout.lesson.v6'
const priorKeys = (key: string) =>
  key === saveKey
    ? ['kout.solo.v5', 'kout.solo.v4', 'kout.solo.v3', 'kout.solo.v1']
    : ['kout.lesson.v5', 'kout.lesson.v4', 'kout.lesson.v3', 'kout.lesson.v1']

function retire(key: string) {
  for (const prior of priorKeys(key)) localStorage.removeItem(prior)
}

function saveGame(
  { phase, seed, log, options, commitment }: Game,
  key: string,
  tips: boolean,
  announcing: boolean,
) {
  try {
    if (phase === 'end') localStorage.removeItem(key)
    else localStorage.setItem(key, JSON.stringify({ seed, options, log, tips, commitment, announcing }))
    // Retire older slots only after a successful write or finish.
    retire(key)
    // Continue always prioritizes an existing match. Once the player returns
    // to it, don't bring back an abandoned lesson when the match ends.
    if (key === saveKey) {
      localStorage.removeItem(lessonKey)
      retire(lessonKey)
    }
  } catch {
    // Storage is optional in private tabs and third-party frames.
  }
}

function readSlot(slot: string, key: string) {
  try {
    const raw = localStorage.getItem(slot)
    if (!raw) return
    const data = JSON.parse(raw)
    if (!data || !Array.isArray(data.log)) return
    const game = replay(data.options, data.seed, data.log, data.commitment)
    if (game.phase === 'end') {
      // Diwaniya saved only unfinished matches, without a commitment. If
      // replay now ends with cards left, Continue should show that result.
      // The first scheduled snapshot consumes the save, never a lobby probe.
      if (key !== saveKey || data.commitment !== undefined || !game.hands[0].length) return
      return { game, key, tips: false }
    }
    return {
      game,
      key,
      announcing: data.announcing === true,
      tips: data.tips === true && game.round === 1 && game.phase !== 'round',
    }
  } catch {
    // Discard malformed or incompatible saves. Never trust stored hands.
  }
}

function loadGame(key: string) {
  let saved = readSlot(key, key)
  // An older tab may have played on after Continue copied a fixed-order
  // game. Only adopt a verified extension, never a fork or another match.
  if (saved?.game.dealerRule === 'trailing') return saved
  for (const prior of priorKeys(key)) {
    const candidate = readSlot(prior, key)
    if (!candidate) continue
    if (!saved) {
      saved = candidate
      continue
    }
    const { commitment, log } = saved.game
    const other = candidate.game
    if (
      other.commitment === commitment &&
      other.log.length > log.length &&
      JSON.stringify(other.log.slice(0, log.length)) === JSON.stringify(log)
    ) saved = candidate
  }
  return saved
}

function savedMatch() {
  return loadGame(saveKey) ?? loadGame(lessonKey)
}

export function hasSave() {
  return !!savedMatch()
}

function newSeed() {
  const bytes = crypto.getRandomValues(new Uint8Array(32))
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
}

/** A local practice table. Online rooms never pass through this session. */
export function solo(
  options: Options,
  profile: Profile,
  onState: (state: Snapshot) => void,
  mode: 'new' | 'resume' | 'lesson' = 'new',
  tips = false,
): Session & { tips: boolean } {
  const saved = mode === 'resume' ? savedMatch() : undefined
  const key = saved?.key ?? (mode === 'lesson' ? lessonKey : saveKey)
  let game = saved?.game ?? createGame(options, newSeed())
  let coaching = saved?.tips ?? tips
  const players = botPlayers(game.options, profile.avatar)
  players[0] = { ...profile, connected: true, bot: false }
  let announcing = !!game.hamam?.count && (!saved || !!saved.announcing) && game.bids.every((b) => b === null)
  let deadline = 0
  let reaction: Snapshot['reaction'] = null
  let timer: ReturnType<typeof setTimeout> | undefined
  let reply: ReturnType<typeof setTimeout> | undefined
  let closed = false
  let worker: Worker | undefined
  let unavailable = false

  function stopWorker() {
    worker?.terminate()
    worker = undefined
    unavailable = true
  }

  // Let Expert use the existing pause to think off the rendering thread.
  // Messages can only prepare an action. The turn timer alone can play it,
  // using the identical local policy if a worker is blocked, offline or late.
  function prepare(seat: View) {
    let ready: Action | undefined
    if (
      seat.seat !== 0 &&
      seat.options.difficulty === 'hard' &&
      seat.legal.length > 1 &&
      !unavailable &&
      typeof Worker !== 'undefined'
    ) {
      const turn = game.log.length
      try {
        worker ??= new Worker(new URL('./solo.worker.ts', import.meta.url), { type: 'module' })
        worker.onerror = (event) => {
          event.preventDefault()
          stopWorker()
        }
        worker.onmessage = ({ data }) => {
          if (data.turn === turn) ready = data.action
        }
        worker.postMessage({ turn, seat })
      } catch {
        stopWorker()
      }
    }
    return () => ready ?? chooseAction(seat, seat.options.difficulty)
  }

  function emit() {
    if (!closed) onState({ ...dealView(game, 0, announcing), players, deadline, code: null, reaction })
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
    if (announcing) {
      timer = setTimeout(() => {
        announcing = false
        schedule(pause)
      }, HAMAM_MS)
    } else if (game.phase !== 'round' && game.phase !== 'end') {
      const human = game.turn === 0
      const think = human ? game.options.timer * 1_000 : 850 + Math.round(Math.random() * 400)
      if (think) {
        if (human) deadline = Date.now() + pause + think
        const decide = prepare(view(game, game.turn))
        timer = setTimeout(() => {
          if (!closed) advance(decide())
        }, pause + think)
      }
    }
    if (game.phase === 'round' || game.phase === 'end') coaching = false
    if (game.phase === 'end') stopWorker()
    saveGame(game, key, coaching, announcing)
    emit()
  }

  function advance(action: Action) {
    const previous = game
    game = act(game, game.turn, action)
    const collected = game.tricks.length > previous.tricks.length
    if (action.type === 'next') {
      announcing = !!game.hamam?.count
      clearTimeout(reply)
      reaction = null
    } else if (
      collected &&
      game.phase === 'play' &&
      game.turn === 0 &&
      (!reaction || Date.now() - reaction.at > 6000)
    ) {
      // A teammate applauds the first trick you take and the clincher.
      const goal = game.maker % 2 === 0 ? game.bid : (game.options.old ? 9 : 10) - game.bid
      if (game.won[0] === goal) respond(2, 2, 460)
      else if (game.won[0] === 1) respond(2, 0, 460)
    }
    schedule(action.type === 'next' ? 1800 : collected ? 1500 : 0)
  }

  queueMicrotask(() => {
    if (!closed) schedule(game.bids.every((b) => b === null) ? 1800 : 0)
  })

  return {
    lesson: key === lessonKey,
    get tips() {
      return coaching
    },
    dismissTips() {
      if (closed || !coaching) return
      coaching = false
      saveGame(game, key, false, announcing)
    },
    act(action) {
      if (closed || announcing || (game.turn !== 0 && game.phase !== 'round')) return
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
      stopWorker()
      clearTimeout(timer)
      clearTimeout(reply)
    },
  }
}
