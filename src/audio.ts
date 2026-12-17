import { ar, storage } from './design'
import type { Suit } from './game/rules'

type Cue = 'ui' | 'chip' | 'turn' | 'shuffle' | 'deal' | 'slide' | 'snap' | 'trick' | 'win' | 'lose'
  | 'bawan' | 'kout' | 'reaction' | 'error' | 'victory' | 'defeat' | 'crushed' | 'count'
  | 'open' | 'portrait' | 'profile' | 'invite' | 'join' | 'score' | 'leaders' | 'ranked' | 'level' | 'award'
const reactions = ['bravo', 'laugh', 'fire', 'coffee', 'watch', 'ouch', 'played', 'go'] as const
type Call = typeof reactions[number] | number | Suit | 'malzoom' | 'welcome' | 'kout'
type Scene = 'title' | 'table'
type Loop = 'evening' | 'room' | 'danah'
type Sample = 'calls' | 'table' | 'pearl'
type Bank = Loop | Sample
type Cues = Record<string, [start: number, duration: number]>

// Audio sprites keep all the short cues in three requests. Times are in seconds.
const pearl: Cues = {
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
  level: [8.945, 1.62],
  victory: [10.656, 3.74],
  defeat: [14.487, 3.06],
  crushed: [17.638, 3.98],
  bawan: [21.709, 4.33],
  kout: [26.13, 5.11],
}
const table: Cues = {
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
  win: [7.5009, 2.05],
  lose: [9.6409, 2.18],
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
  trick: .45, win: .52, lose: .57, bawan: .52, kout: .53, deal: .71, shuffle: .78,
  victory: .52, defeat: .56, crushed: .55, count: .38, award: .5, level: .54,
  open: .55, portrait: .59, profile: .5, invite: .59, join: .52, leaders: .49, ranked: .5, score: .48,
}
const endings = new Set<Cue>(['win', 'lose', 'victory', 'defeat', 'kout', 'bawan', 'crushed'])
const rates = [1, .943, 1, 1.075, 1.058, 1.035, .946, .972]
const voiceTypes = ['m', 'm', 'f', 'm', 'f', 'm', 'f', 'm']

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
  compressor.attack.value = .002
  compressor.release.value = .14
  compressor.connect(ctx.destination)
  const master = bus(compressor)
  // Keep card placement and the room audible under the calls.
  const music = bus(master)
  const duck = bus(music)
  const endings = bus(master)
  const flourish = bus(duck)
  const loops = { danah: bus(flourish, 0), evening: bus(flourish, 0), room: bus(master, 0) }
  return { ctx, master, music, duck, endings, flourish, loops }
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
  get voice() { return ar ? this.arabicVoice : this.englishVoice }
  private graph?: ReturnType<typeof mix>
  private assets = new Map<Bank, Promise<AudioBuffer | null>>()
  private loops = new Set<Loop>()
  private retryAfter = new Map<Loop, number>()
  private playing = new Map<AudioBufferSourceNode, Bank>()
  private nextVoice = 0
  private nextReaction = 0
  private revision = 0
  private voiceRevision = 0
  private lastTake = 0
  private firstDeal?: { start: number; cards: number; duration: number }

  constructor() {
    for (const gesture of ['pointerdown', 'keydown', 'touchend', 'click']) {
      document.addEventListener(gesture, () => this.unlock(), { capture: true, passive: true })
    }
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        this.stop()
        void this.graph?.ctx.suspend().catch(() => {})
      } else if (this.graph) this.unlock()
    })
  }

  unlock() {
    if (!this.enabled || document.hidden || typeof AudioContext === 'undefined') return
    if (!this.graph) {
      try { this.graph = mix() } catch { return }
      this.graph.music.gain.value = this.music ? 1 : 0
      this.soundscape()
      if (this.firstDeal) {
        const { start, cards, duration } = this.firstDeal
        this.deal(cards, duration, (performance.now() - start) / 1000)
        this.firstDeal = undefined
      }
    } else {
      // Retry failed loops on a later gesture or resume, never while idle.
      for (const bank of this.retryAfter.keys()) {
        if (this.level(bank) && (bank === 'room' || this.music)) void this.loop(bank)
      }
    }
    const ctx = this.graph.ctx
    if (ctx.state !== 'running') void ctx.resume().catch(() => {})
  }

  private buffer(bank: Bank) {
    const prior = this.assets.get(bank)
    if (prior) return prior
    const ctx = this.graph!.ctx
    const promise = fetch(import.meta.env.BASE_URL + 'sound/' + bank + '.mp3')
      .then(response => {
        if (!response.ok) throw new Error('Audio unavailable')
        return response.arrayBuffer()
      })
      .then(bytes => ctx.decodeAudioData(bytes))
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
      fade(this.graph.flourish, 1, .13)
      this.soundscape()
    }
  }

  // Two different scenes. Do not download the longer score for the table until
  // a player actually takes a seat. Reuse the same loops when returning home.
  private soundscape() {
    const graph = this.graph!
    if (!this.enabled) return
    const home = this.location === 'title'
    void this.buffer(home ? 'pearl' : 'table')
    if (!home) {
      if (this.voice) void this.buffer('calls')
      void this.loop('room')
    }
    if (this.music) void this.loop(home ? 'danah' : 'evening')
    for (const bank of this.loops) {
      fade(graph.loops[bank], this.level(bank), bank === 'room' ? .54 : .19)
    }
  }

  private level(bank: Loop) {
    if (this.location === 'title') return bank === 'danah' ? .24 : 0
    return bank === 'room' ? .14 : bank === 'evening' ? .115 : 0
  }

  private async loop(bank: Loop) {
    if (this.loops.has(bank) || performance.now() < (this.retryAfter.get(bank) ?? 0)) return
    this.retryAfter.delete(bank)
    this.loops.add(bank)
    const buffer = await this.buffer(bank)
    if (!buffer) {
      this.loops.delete(bank)
      this.retryAfter.set(bank, performance.now() + 1000)
      return
    }
    const graph = this.graph!
    const source = graph.ctx.createBufferSource()
    source.buffer = buffer
    source.loop = true
    source.connect(graph.loops[bank])
    source.start()
    // The player may have changed scenes while the MP3 was being decoded.
    const volume = this.level(bank)
    if (volume === 0) graph.loops[bank].gain.value = 0
    fade(graph.loops[bank], volume, bank === 'room' ? 1.35 : .17)
  }

  private stop(voicesOnly = false) {
    if (!voicesOnly) this.revision++
    this.voiceRevision++
    this.nextVoice = 0
    this.nextReaction = 0
    if (this.graph) {
      if (!voicesOnly) fade(this.graph.flourish, 1, .075)
      fade(this.graph.duck, 1, .075)
      fade(this.graph.endings, 1, .075)
    }
    for (const [source, bank] of this.playing) {
      if (!voicesOnly || bank === 'calls') source.stop()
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
        if (!this.enabled) void this.graph?.ctx.suspend().catch(() => {})
      }, 60)
    }
    if (this.graph) fade(this.graph.master, value ? 1 : 0, .008)
  }

  setMusic(value: boolean) {
    this.music = value
    storage.set('music', String(value))
    if (!this.graph) return
    if (value) this.soundscape()
    fade(this.graph.music, value ? 1 : 0, .15)
  }

  setVoice(value: boolean) {
    if (ar) this.arabicVoice = value
    else this.englishVoice = value
    storage.set(ar ? 'voice' : 'englishVoice', String(value))
    this.languageChanged()
  }

  languageChanged() {
    if (!this.voice) this.stop(true)
    else if (this.graph && this.enabled) void this.buffer('calls')
  }

  private async sample(bank: Sample, region: [number, number], pan: number, rate: number, volume: number, delay = 0, ending = false) {
    const g = this.graph
    if (!g || !this.enabled || document.hidden || !region) return
    const revision = this.revision
    const voiceRevision = this.voiceRevision
    const requested = g.ctx.currentTime + delay
    const buffer = await this.buffer(bank)
    if (!buffer || this.revision !== revision || document.hidden || !this.enabled) return
    const now = g.ctx.currentTime
    // Never replay stale moves after a slow asset request.
    if (now - requested > (ending ? 1 : bank === 'calls' ? .52 : .2)) return
    let start = Math.max(now, requested)
    const [offset, duration] = region
    const isVoice = bank === 'calls'
    if (ending) {
      fade(g.flourish, .14, .08)
      g.flourish.gain.setTargetAtTime(1, start + duration * .68, .58)
    }
    if (isVoice) {
      if (!this.voice || voiceRevision !== this.voiceRevision) return
      // Preserve quick turn-taking while limiting overlap and queued chatter.
      start = Math.max(start, Math.min(this.nextVoice, start + .34))
      this.nextVoice = start + duration / rate - .105
      fade(g.duck, .4, .04)
      g.duck.gain.setTargetAtTime(1, this.nextVoice, .21)
      // A shouted باون or كوت lands on the first downbeat of its fanfare.
      fade(g.endings, .51, .012)
      g.endings.gain.setTargetAtTime(1, this.nextVoice, .135)
    }
    const source = g.ctx.createBufferSource()
    source.buffer = buffer
    source.playbackRate.value = rate
    const gain = g.ctx.createGain()
    gain.gain.value = volume
    const position = g.ctx.createStereoPanner()
    position.pan.value = Math.min(.8, Math.max(-.8, pan))
    source.connect(gain).connect(position).connect(ending ? g.endings : g.master)
    this.playing.set(source, bank)
    source.onended = () => this.playing.delete(source)
    source.start(start, offset, duration)
  }

  play(cue: Cue, pan = 0, delaySeconds = 0) {
    const card = cue === 'deal' || cue === 'slide' || cue === 'snap'
    if (card) this.lastTake = (this.lastTake + 1 + Math.floor(Math.random() * 2)) % 3
    const region = pearl[cue] || table[card ? cue + this.lastTake : cue]
    const rate = card || cue === 'chip' || cue === 'ui' || cue === 'portrait' ? .944 + Math.random() * .112 : 1
    void this.sample(pearl[cue] ? 'pearl' : 'table', region, pan, rate, levels[cue] ?? .93, delaySeconds, endings.has(cue))
  }

  say(call: Call, avatar = 0, pan = 0) {
    if (!this.voice) return
    const region = calls[(voiceTypes[avatar] ?? 'm') + call]
    void this.sample('calls', region, pan * .76, rates[avatar] ?? 1, 1, .046)
  }

  react(id: number, avatar = 0, pan = 0) {
    const now = this.graph?.ctx.currentTime
    if (now === undefined || !reactions[id] || now < Math.max(this.nextVoice, this.nextReaction)) return
    this.nextReaction = now + 1.1
    this.say(reactions[id], avatar, pan)
  }

  deal(cards = 9, durationSeconds = 1.1, elapsed = 0) {
    // The initial hand may already be fanning before the first permitted tap.
    if (!this.enabled) return
    if (!this.graph) {
      this.firstDeal = { start: performance.now(), cards, duration: durationSeconds }
      return
    }
    if (elapsed < .16) this.play('shuffle', -.17)
    const lead = Math.min(.4, durationSeconds * .34)
    for (let i = 0; i < cards; i++) {
      const p = i / Math.max(1, cards - 1)
      const delay = lead + p * (durationSeconds - lead) - elapsed
      if (delay >= 0) this.play('deal', p - .5, delay + Math.random() * .018)
    }
  }
}

export const audio = new TableAudio()
