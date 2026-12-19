import { sha256 } from '@noble/hashes/sha256'
import { bytesToHex } from '@noble/hashes/utils'
import { supportsJokerLead, verify, type View } from './game/rules'
import type { Snapshot } from './session'

interface Receipt {
  commitment: string
  hands: Record<number, string>
  mismatch: boolean
}

const digest = (value: string) => bytesToHex(sha256(value))
const keyFor = (s: Snapshot) => 'kout.audit.v1.' + digest(s.code ?? s.view.commitment)
const memory = new Map<string, Receipt>()

function receipt(key: string): Receipt | undefined {
  if (memory.has(key)) return memory.get(key)
  try {
    const saved = JSON.parse(sessionStorage.getItem(key) ?? 'null')
    if (saved?.commitment && saved.hands) {
      memory.set(key, saved)
      return saved
    }
  } catch {
    // In a restricted iframe we can still check observations from this run.
  }
}

// A player may first join partway through a deal. Recover only their own
// opening cards by combining the remaining hand and publicly played cards.
function fingerprint(v: View) {
  const played = [...v.tricks.flat(), ...v.trick].filter(p => p.seat === v.seat).map(p => p.card)
  return digest(JSON.stringify([v.commitment, v.round, v.seat, [...v.hand, ...played].sort()]))
}

/** Pin before reveal. Never bootstrap a receipt from the server's final claim. */
export function observe(s: Snapshot): void {
  const v = s.view
  if (v.phase === 'end') return
  const key = keyFor(s)
  const saved: Receipt = receipt(key) ?? { commitment: v.commitment, hands: {}, mismatch: false }
  const hand = fingerprint(v)
  if (saved.mismatch || saved.hands[v.round] === hand) return
  if (saved.commitment !== v.commitment || saved.hands[v.round]) saved.mismatch = true
  else saved.hands[v.round] = hand
  memory.set(key, saved)
  try {
    sessionStorage.setItem(key, JSON.stringify(saved))
  } catch {
    // Quota or storage policy must not block play.
  }
}

export function auditResult(s: Snapshot): 'verified' | 'mismatch' | 'refresh' | 'missing' {
  const saved = receipt(keyFor(s))
  if (!saved) return 'missing'
  if (saved.mismatch || saved.commitment !== s.view.commitment) return 'mismatch'
  if (!supportsJokerLead(s.view.options.jokerLead)) return 'refresh'
  // Only absence means fixed rotation. An unfamiliar policy needs a newer reader.
  if (s.view.dealerRule !== undefined && s.view.dealerRule !== 'trailing') return 'refresh'
  const pending = new Set(Object.keys(saved.hands))
  const valid = verify(s.view, saved.commitment, opening => {
    if (!pending.delete(String(opening.round))) return true
    return saved.hands[opening.round] === fingerprint(opening)
  })
  return valid && pending.size === 0 ? 'verified' : 'mismatch'
}

export function verified(s: Snapshot): boolean {
  return auditResult(s) === 'verified'
}

/** The exported seat view excludes the invite, identities, names and reactions. */
export function download(s: Snapshot): void {
  if (s.view.phase !== 'end' || !s.view.reveal) return
  const json = new Blob([JSON.stringify(s.view)], { type: 'application/json' })
  const link = document.createElement('a')
  link.href = URL.createObjectURL(json)
  link.download = 'kout-' + s.view.commitment.slice(0, 12) + '.json'
  document.body.append(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(link.href), 30_000)
}
