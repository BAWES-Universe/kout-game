import { ar, storage } from './design'
import type { Suit } from './game/rules'
import type { Moment } from './moment'
import { qaffalVoices } from './qaffalVoices'

type Cue =
  | 'ui'
  | 'chip'
  | 'turn'
  | 'shuffle'
  | 'deal'
  | 'slide'
  | 'snap'
  | 'trick'
  | 'reaction'
  | 'error'
  | 'count'
  | 'open'
  | 'portrait'
  | 'profile'
  | 'invite'
  | 'join'
  | 'score'
  | 'leaders'
  | 'ranked'
  | 'level'
  | 'award'
const reactions = ['bravo', 'laugh', 'fire', 'coffee', 'watch', 'ouch', 'played', 'go'] as const
type Call = (typeof reactions)[number] | number | Suit | 'malzoom' | 'welcome' | 'kout'
type Scene = 'title' | 'table'
type Loop = 'evening' | 'room' | 'danah'
type Sample = 'hamam' | 'calls' | 'cards' | 'menus' | 'qaffal' | 'qaffal-voices'
type Bank = Loop | Sample
type Cues = Record<string, [start: number, duration: number]>

// Offsets and lengths are in seconds. The two sides hear different resolutions.
const qaffal: Cues = {
  take: [0.075, 0.74],
  sink: [0.906, 0.74],
  kout: [1.737, 5.17],
  bawan: [6.998, 4.72],
  koutLost: [11.809, 3.21],
  bawanLost: [15.11, 3.21],
  win: [18.411, 4.14],
  loss: [22.642, 3.27],
  comeback: [26.003, 3.89],
  big: [29.984, 2.54],
  bigLost: [32.615, 2.54],
  break: [35.246, 2.24],
  breakLost: [37.577, 2.24],
  made: [39.908, 1.41],
  madeLost: [41.409, 1.41],
  miss: [42.91, 1.41],
  missLost: [44.411, 1.41],
  pass: [45.912, 0.94],
  level: [46.943, 2.04],
}
const menus: Cues = {
  open: [0.075, 0.41],
  portrait: [0.576, 0.285],
  profile: [0.952, 0.94],
  invite: [1.983, 0.86],
  join: [2.934, 0.89],
  score: [3.915, 0.64],
  leaders: [4.646, 0.96],
  ranked: [5.697, 1.15],
  count: [6.938, 0.635],
  award: [7.664, 1.19],
}
const cards: Cues = {
  deal0: [0.075, 0.23],
  deal1: [0.395, 0.23],
  deal2: [0.715, 0.23],
  slide0: [1.0349, 0.32],
  slide1: [1.4449, 0.32],
  slide2: [1.8549, 0.32],
  snap0: [2.2649, 0.36],
  snap1: [2.7149, 0.36],
  snap2: [3.1649, 0.36],
  shuffle: [3.6149, 0.73],
  chip: [4.4349, 0.28],
  ui: [4.8049, 0.16],
  error: [5.0549, 0.206],
  turn: [5.3509, 0.625],
  reaction: [6.0659, 0.38],
  trick: [6.5359, 0.875],
}
const calls: Cues = {
  mwelcome: [0.075, 1.2014],
  m0: [1.3664, 0.7122],
  m5: [2.1686, 0.7147],
  m6: [2.9734, 0.709],
  m7: [3.7723, 0.7107],
  m8: [4.573, 0.8184],
  m9: [5.4814, 0.908],
  mmalzoom: [6.4794, 0.9789],
  mS: [7.5483, 0.9008],
  mH: [8.5391, 0.8402],
  mD: [9.4693, 0.769],
  mC: [10.3284, 0.7955],
  mbravo: [11.2139, 1.2081],
  mkout: [12.512, 0.797],
  fwelcome: [13.399, 1.1278],
  f0: [14.6167, 0.7022],
  f5: [15.4089, 0.6162],
  f6: [16.1151, 0.7414],
  f7: [16.9464, 0.8014],
  f8: [17.8378, 0.8214],
  f9: [18.7492, 1.0206],
  fmalzoom: [19.8598, 0.9211],
  fS: [20.871, 0.8327],
  fH: [21.7936, 0.7949],
  fD: [22.6785, 0.7611],
  fC: [23.5296, 0.828],
  fbravo: [24.4476, 1.1595],
  fkout: [25.6971, 0.7641],
  mlaugh: [26.5512, 0.558],
  mfire: [27.1993, 0.9119],
  mcoffee: [28.2011, 0.6674],
  mwatch: [28.9585, 1.0308],
  mouch: [30.0793, 1.0022],
  mplayed: [31.1715, 1.1144],
  mgo: [32.3759, 0.7479],
  flaugh: [33.2138, 0.9161],
  ffire: [34.2199, 0.9264],
  fcoffee: [35.2363, 0.7157],
  fwatch: [36.0421, 1.1674],
  fouch: [37.2995, 1.0126],
  fplayed: [38.4021, 1.1912],
  fgo: [39.6833, 0.7848],
}

const levels: Partial<Record<Cue, number>> = {
  trick: 0.45,
  deal: 0.71,
  shuffle: 0.78,
  count: 0.38,
  award: 0.5,
  open: 0.55,
  portrait: 0.59,
  profile: 0.5,
  invite: 0.59,
  join: 0.52,
  leaders: 0.49,
  ranked: 0.5,
  score: 0.48,
}
const rates = [1, 0.943, 1, 1.075, 1.058, 1.035, 0.946, 0.972]
const voiceTypes = ['m', 'm', 'f', 'm', 'f', 'm', 'f', 'm']

function speech(bank: Bank) {
  return bank === 'hamam' || bank === 'calls' || bank === 'qaffal-voices'
}

function mix() {
  const ctx = new AudioContext()
  function bus(out: AudioNode, initial = 1) {
    const gain = ctx.createGain()
    gain.gain.value = initial
    gain.connect(out)
    return gain
  }
  const compressor = ctx.createDynamicsCompressor()
  compressor.threshold.value = -7
  compressor.knee.value = 5
  compressor.ratio.value = 8
  compressor.attack.value = 0.002
  compressor.release.value = 0.14
  compressor.connect(ctx.destination)
  const master = bus(compressor)
  // Keep card placement and the room audible under the calls.
  const music = bus(master)
  const duck = bus(music)
  const endings = bus(music)
  const flourish = bus(duck)
  return { ctx, master, music, duck, endings, flourish, bus }
}

function fade(bus: GainNode, to: number, speed: number) {
  const now = bus.context.currentTime
  bus.gain.cancelScheduledValues(now)
  bus.gain.setTargetAtTime(to, now, speed)
}

class TableAudio {
  enabled = storage.get('sound') !== 'false'
  music = storage.get('music') !== 'false'
  private arabicVoice = storage.get('voice') !== 'false'
  private englishVoice = storage.get('englishVoice') === 'true'
  private location: Scene = 'table'
  get voice() {
    return ar ? this.arabicVoice : this.englishVoice
  }
  private graph?: ReturnType<typeof mix>
  private assets = new Map<Bank, Promise<AudioBuffer | null>>()
  private loops = new Map<Loop, { source: AudioBufferSourceNode; gain: GainNode }>()
  private pageAway = false
  private reaction?: GainNode
  private retryAfter = new Map<Loop, number>()
  private playing = new Map<AudioBufferSourceNode, { bank: Sample; gain: GainNode }>()
  private nextVoice = 0
  private nextReaction = 0
  private inResult = false
  private revision = 0
  private voiceRevision = 0
  private lastTake = 0
  private firstDeal?: { start: number; cards: number; duration: number }

  constructor() {
    for (const gesture of ['pointerdown', 'keydown', 'touchend', 'click']) {
      document.addEventListener(gesture, () => this.unlock(), { capture: true, passive: true })
    }
    document.addEventListener('visibilitychange', () => this.visibility())
    // Safari can enter the back-forward cache without firing visibilitychange.
    window.addEventListener('pagehide', () => {
      this.pageAway = true
      this.visibility()
    })
    window.addEventListener('pageshow', () => {
      this.pageAway = false
      this.visibility()
    })
    window.addEventListener('focus', () => {
      if (this.graph) this.unlock()
    })
  }

  private get audible() {
    return this.enabled && !this.pageAway && !document.hidden
  }

  private visibility() {
    if (!this.audible) {
      this.firstDeal = undefined
      this.stop()
      this.suspend()
    } else if (this.graph) {
      this.unlock()
      this.soundscape()
    }
  }

  private suspend() {
    // Suspend finishes asynchronously. A very fast return can beat the promise.
    void this.graph?.ctx
      .suspend()
      .then(() => {
        if (this.audible) this.unlock()
      })
      .catch(() => {})
  }

  unlock() {
    if (!this.audible || typeof AudioContext === 'undefined') return
    const fresh = !this.graph
    if (!this.graph) {
      try {
        this.graph = mix()
      } catch {
        return
      }
      this.graph.music.gain.value = this.music ? 1 : 0
      const ctx = this.graph.ctx
      let interrupted = false
      ctx.onstatechange = () => {
        // WebKit reports interruptions (calls, route changes) separately.
        if (String(ctx.state) === 'interrupted') {
          if (interrupted) return
          interrupted = true
          this.stop()
          if (this.audible) void ctx.resume().catch(() => {})
        } else if (ctx.state === 'running') {
          interrupted = false
          if (!this.audible) this.suspend()
        } else if (ctx.state === 'closed') {
          this.stop()
          this.graph = undefined
          this.loops.clear()
        }
      }
      this.soundscape()
      if (this.firstDeal) {
        const { start, cards, duration } = this.firstDeal
        this.deal(cards, duration, (performance.now() - start) / 1000)
        this.firstDeal = undefined
      }
    } else {
      // Retry failed loops on a later gesture or resume, never while idle.
      for (const bank of this.retryAfter.keys()) {
        if (this.level(bank)) void this.loop(bank)
      }
    }
    const ctx = this.graph.ctx
    if (fresh || ctx.state !== 'running') {
      // iOS needs a source started inside the trusted touch handler, before
      // awaiting any fetch/decode. A suspended context gets another try on tap.
      if (ctx.state !== 'running') void ctx.resume().catch(() => {})
      const silent = ctx.createBufferSource()
      silent.buffer = ctx.createBuffer(1, 1, ctx.sampleRate)
      silent.connect(this.graph.master)
      silent.start()
    }
  }

  private buffer(bank: Bank) {
    const prior = this.assets.get(bank)
    if (prior) return prior
    const ctx = this.graph!.ctx
    const promise = fetch(import.meta.env.BASE_URL + 'sound/' + bank + '.mp3')
      .then((response) => {
        if (!response.ok) throw new Error('Audio unavailable')
        return response.arrayBuffer()
      })
      .then((bytes) => ctx.decodeAudioData(bytes))
      .catch(() => {
        this.assets.delete(bank)
        return null
      })
    this.assets.set(bank, promise)
    return promise
  }

  scene(next: Scene) {
    if (this.location === next) return
    this.location = next
    if (next === 'title') {
      this.firstDeal = undefined
      this.stop()
    }
    if (this.graph) {
      fade(this.graph.flourish, 1, 0.13)
      this.soundscape()
    }
  }

  // Only run the soundtrack for the visible scene. Leave short fades on
  // the audio clock, even on slower devices with a busy rendering thread.
  private soundscape() {
    const graph = this.graph!
    if (!this.audible) return
    const home = this.location === 'title'
    void this.buffer(home ? 'menus' : 'cards')
    if (!home) {
      if (this.voice) {
        if (ar) void this.buffer('hamam')
        void this.buffer('calls')
        void this.buffer('qaffal-voices')
      }
      if (this.music) void this.buffer('qaffal')
    }
    for (const [bank, loop] of this.loops) {
      if (this.level(bank)) continue
      fade(loop.gain, 0, 0.13)
      loop.source.stop(graph.ctx.currentTime + 0.76)
      this.loops.delete(bank)
    }
    if (!home) void this.loop('room')
    if (this.music) void this.loop(home ? 'danah' : 'evening')
  }

  private level(bank: Loop) {
    if (bank !== 'room' && !this.music) return 0
    if (this.location === 'title') return bank === 'danah' ? 0.24 : 0
    return bank === 'room' ? 0.14 : bank === 'evening' ? 0.115 : 0
  }

  private async loop(bank: Loop) {
    if (this.loops.has(bank) || performance.now() < (this.retryAfter.get(bank) ?? 0)) return
    this.retryAfter.delete(bank)
    const buffer = await this.buffer(bank)
    if (!buffer) {
      this.retryAfter.set(bank, performance.now() + 1000)
      return
    }
    const graph = this.graph
    const volume = this.level(bank)
    if (!graph || !this.audible || !volume || this.loops.has(bank)) return
    const source = graph.ctx.createBufferSource()
    source.buffer = buffer
    source.loop = true
    // Each crossfade owns its gain. A quick return to the title cannot
    // accidentally turn a previous copy of the same loop back up.
    const gain = graph.bus(bank === 'room' ? graph.master : graph.flourish, 0)
    source.connect(gain)
    this.loops.set(bank, { source, gain })
    source.start()
    fade(gain, volume, bank === 'room' ? 1.35 : 0.17)
  }

  private stop(voicesOnly = false) {
    if (!voicesOnly) {
      this.revision++
      this.inResult = false
    }
    this.voiceRevision++
    this.nextVoice = 0
    this.nextReaction = 0
    this.reaction = undefined
    if (this.graph) {
      if (!voicesOnly) fade(this.graph.flourish, 1, 0.075)
      fade(this.graph.duck, 1, 0.075)
      fade(this.graph.endings, 1, 0.075)
    }
    for (const [source, { bank, gain }] of this.playing) {
      if (voicesOnly && !speech(bank)) continue
      if (this.audible && source.context.state === 'running') {
        // A quick replay or deal should never cut a sustained note mid-wave.
        fade(gain, 0, 0.005)
        source.stop(source.context.currentTime + 0.035)
      } else {
        source.stop()
        source.disconnect()
      }
      this.playing.delete(source)
    }
  }

  setEnabled(value: boolean) {
    this.enabled = value
    storage.set('sound', String(value))
    if (value) {
      this.unlock()
      if (this.graph) this.soundscape()
    } else {
      this.stop()
      // Let the fade finish, then release the device's audio hardware.
      setTimeout(() => {
        if (!this.enabled) this.suspend()
      }, 60)
    }
    if (this.graph) fade(this.graph.master, value ? 1 : 0, 0.008)
  }

  setMusic(value: boolean) {
    this.music = value
    storage.set('music', String(value))
    if (!this.graph) return
    this.soundscape()
    fade(this.graph.music, value ? 1 : 0, 0.15)
  }

  setVoice(value: boolean) {
    if (ar) this.arabicVoice = value
    else this.englishVoice = value
    storage.set(ar ? 'voice' : 'englishVoice', String(value))
    this.languageChanged()
  }

  languageChanged() {
    if (!this.voice) this.stop(true)
    else if (this.graph && this.audible) this.soundscape()
  }

  private async sample(
    bank: Sample,
    region: [number, number],
    pan: number,
    rate: number,
    volume: number,
    delay = 0,
    role?: 'ending' | 'reaction' | 'accent',
  ) {
    const g = this.graph
    const ending = role === 'ending'
    const reaction = role === 'reaction'
    const musical = ending || role === 'accent'
    if (!g || !this.audible || !region || (musical && !this.music)) return
    const revision = this.revision
    const voiceRevision = this.voiceRevision
    const requested = g.ctx.currentTime + delay
    const buffer = await this.buffer(bank)
    if (!buffer || this.revision !== revision || !this.audible || g.ctx.state !== 'running') return
    const now = g.ctx.currentTime
    const isVoice = speech(bank)
    // Never replay stale moves after a slow asset request.
    if (now - requested > (ending ? 1 : isVoice ? 0.52 : 0.2)) return
    let start = Math.max(now, requested)
    const [offset, duration] = region
    if (musical && !this.music) return
    if (ending) {
      fade(g.flourish, 0.14, 0.08)
      g.flourish.gain.setTargetAtTime(1, start + duration * 0.68, 0.58)
    }
    if (isVoice) {
      if (!this.voice || voiceRevision !== this.voiceRevision) return
      if (reaction) {
        if (now < this.nextVoice) return
      } else {
        // A call has priority even if a reaction started a split second earlier.
        if (this.reaction) fade(this.reaction, 0, 0.016)
        start = Math.max(start, Math.min(this.nextVoice, start + 0.34))
        this.nextVoice = start + duration / rate - 0.105
      }
      const finish = start + duration / rate - 0.105
      fade(g.duck, 0.4, 0.04)
      g.duck.gain.setTargetAtTime(1, finish, 0.21)
      fade(g.endings, 0.48, 0.016)
      g.endings.gain.setTargetAtTime(1, finish, 0.135)
    }
    const source = g.ctx.createBufferSource()
    source.buffer = buffer
    source.playbackRate.value = rate
    const gain = g.ctx.createGain()
    gain.gain.value = volume
    if (reaction) this.reaction = gain
    const position = g.ctx.createStereoPanner()
    position.pan.value = Math.min(0.8, Math.max(-0.8, pan))
    const target = ending ? g.endings : musical ? g.duck : g.master
    source.connect(gain).connect(position).connect(target)
    this.playing.set(source, { bank, gain })
    source.onended = () => {
      this.playing.delete(source)
      if (this.reaction === gain) this.reaction = undefined
    }
    source.start(start, offset, duration)
  }

  play(cue: Cue, pan = 0, delaySeconds = 0) {
    if (cue === 'level' && !this.music) cue = 'award'
    if (cue === 'level') {
      void this.sample('qaffal', qaffal.level, pan, 1, 0.45, delaySeconds, 'accent')
      return
    }
    const card = cue === 'deal' || cue === 'slide' || cue === 'snap'
    if (card) this.lastTake = (this.lastTake + 1 + Math.floor(Math.random() * 2)) % 3
    const region = menus[cue] || cards[card ? cue + this.lastTake : cue]
    const rate =
      card || cue === 'chip' || cue === 'ui' || cue === 'portrait' ? 0.944 + Math.random() * 0.112 : 1
    void this.sample(menus[cue] ? 'menus' : 'cards', region, pan, rate, levels[cue] ?? 0.93, delaySeconds)
  }

  // The last cards sweep towards the winning seat, then the score resolves
  // half a second later. Keep the foreground clear for the character's call.
  clinch(avatar: number, pan: number, won: boolean) {
    if (!this.music) return this.play('trick', pan)
    const rate = 0.92 + ((rates[avatar] ?? 1) - 1) * 0.3
    void this.sample('qaffal', won ? qaffal.take : qaffal.sink, pan * 0.66, rate, 0.71, 0, 'ending')
  }

  moment(kind: Moment, won: boolean, avatar: number, pan: number) {
    // Replaying the reveal must replace its old score, calls and queued rewards.
    if (this.inResult) this.stop()
    this.inResult = true
    const region = (!won && qaffal[kind + 'Lost']) || qaffal[kind]
    void this.sample('qaffal', region, 0, 1, 0.46, 0, 'ending')
    if (!this.voice || kind === 'made' || kind === 'miss' || kind === 'pass') return
    const line = qaffalVoices[(voiceTypes[avatar] ?? 'm') + kind]
    void this.sample('qaffal-voices', line, pan * 0.62, rates[avatar] ?? 1, 1, 0.093)
  }

  say(call: Call, avatar = 0, pan = 0) {
    // The ranked drum figure returns quietly as the stakes rise.
    if (typeof call === 'number' && call >= 7 && call <= 9) {
      void this.sample('menus', menus.ranked, pan * 0.36, 1, 0.2 + 0.055 * (call - 7), 0.018, 'accent')
    }
    if (!this.voice) return
    const region = calls[(voiceTypes[avatar] ?? 'm') + call]
    void this.sample('calls', region, pan * 0.76, rates[avatar] ?? 1, 1, 0.046)
  }

  react(id: number, avatar = 0, pan = 0) {
    const now = this.graph?.ctx.currentTime
    if (
      !this.audible ||
      !this.voice ||
      now === undefined ||
      !reactions[id] ||
      now < Math.max(this.nextVoice, this.nextReaction)
    )
      return
    this.nextReaction = now + 1.1
    const region = calls[(voiceTypes[avatar] ?? 'm') + reactions[id]]
    void this.sample('calls', region, pan * 0.76, rates[avatar] ?? 1, 0.93, 0.069, 'reaction')
  }

  deadJoker(pan: number) {
    // The card lands with a dull thud, then two falling notes under the stamp.
    void this.sample('cards', cards.snap2, pan, 0.72, 0.82, 0.205)
    void this.sample('menus', menus.portrait, pan, 1.04, 0.38, 0.27, 'accent')
    void this.sample('menus', menus.portrait, pan, 0.74, 0.36, 0.4, 'accent')
  }

  hamam() {
    if (this.inResult) this.stop()
    // A rising double pluck, then the paper folds in from both sides.
    // The normal deal cue only starts once the new hand is released.
    void this.sample('menus', menus.portrait, -0.27, 0.9, 0.47, 0, 'accent')
    void this.sample('menus', menus.portrait, 0.27, 1.35, 0.34, 0.14, 'accent')
    if (ar && this.voice) void this.sample('hamam', [0, 2.2], 0, 1, 1, 0.12)
    for (let i = 0; i < 3; i++) {
      void this.sample('cards', cards['deal' + i], (i - 1) * 0.45, 1, 0.43, i * 0.07)
      void this.sample('cards', cards['slide' + i], (1 - i) * 0.5, 0.92, 0.55, 1.57 + i * 0.11)
    }
    void this.sample('cards', cards.snap1, 0, 0.91, 0.56, 2.06)
  }

  deal(cards = 9, durationSeconds = 1.1, elapsed = 0) {
    if (this.inResult) this.stop()
    // The initial hand may already be fanning before the first permitted tap.
    if (!this.audible) return
    if (!this.graph) {
      this.firstDeal = { start: performance.now(), cards, duration: durationSeconds }
      return
    }
    if (elapsed < 0.16) this.play('shuffle', -0.17)
    const lead = Math.min(0.4, durationSeconds * 0.34)
    for (let i = 0; i < cards; i++) {
      const p = i / Math.max(1, cards - 1)
      const delay = lead + p * (durationSeconds - lead) - elapsed
      if (delay >= 0) this.play('deal', p - 0.5, delay + Math.random() * 0.018)
    }
  }
}

export const audio = new TableAudio()
