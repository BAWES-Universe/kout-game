# Kout rules and deal verification

The [rules engine](../src/game/rules.ts) runs in both the SpacetimeDB module and local practice. The [research notes](research.md) list the sources. [Tests](../tests/rules.test.ts) cover contract scoring, house rules, closed hands and replay of complete matches.

## Table conventions

- Seats count up counterclockwise. Seat 0 and the other even seats form one team. Each deal begins to the dealer’s right.
- A player speaks once in the auction. Even after a maximum bid the remaining players say **طاف**. If a forced dealer raises above **باب** the normal penalty applies. With forced bidding off, an all-pass deal scores zero and consumes one deal. The next dealer takes over.
- Play continues until all cards are out. A joker may answer any lead. A player who holds only jokers as trumps must answer a trump lead with a joker. If the player on lead has no permitted opening card, the joker is dead. A second joker immediately after a dead lead is dead too.
- The standard opening rule permits either joker for the bidding team on nine and only red on eight. Anyone may open either joker after all four trump honors have fallen. Each alternative replaces this rule. **Bid** keeps just the bid permissions. **All** waits for every ordinary trump. **Ace** waits for the trump ace and also allows the caller to open a joker when they lack that ace.
- Old Kout uses four seats and the 32 cards from seven to ace. An eight contract made pays 31. Every failed contract pays its face value.
- If several winning conditions coincide the result names instant **باون** first, then a **كوت** shutout, then the points target. One player may start the next deal on behalf of the table.

## Check a match independently

During play the [browser](../src/audit.ts) saves a receipt with the first commitment and a fingerprint of each hand you see. It uses tab storage if allowed and memory otherwise. The automatic check compares those fingerprints with replayed deals. It can reconstruct your opening cards even if you join mid-deal. A tab that first sees the game after it ended has no prior commitment to check.

For a separate check keep the 64-character commitment you first received. The end-of-match download contains the seed and the sequence of accepted actions. It excludes player names, identities, reactions and the invitation code. Save that file as `match.json`, set the environment variable `FIRST_HASH` to your original commitment and run from the checkout after `npm ci`.

```sh
./node_modules/.bin/tsx -e '
import { readFileSync } from "node:fs"
import { verify } from "./src/game/rules"
const hash = process.env.FIRST_HASH
const final = JSON.parse(readFileSync("match.json", "utf8"))
if (!hash || !verify(final, hash)) throw new Error("Match verification failed")
console.log("Commitment and replay verified")
'
```

The verifier recreates every hand, validates each action and checks the final view including all deal results. To inspect earlier hands, start with `createGame(final.options, final.reveal.seed)` and step through `final.reveal.log` with `g = act(g, g.turn, action)`. Compare `view(g, seat)` at a given step with the view you observed then.

A successful check shows that the recorded match is consistent with the original commitment. An operator still controls the initial seed and the record of accepted inputs. The check cannot rule out selective seed generation or independently authenticate who took an action. Local practice keeps its seed on the device and provides no secrecy against someone inspecting that device.

## Reproduce the v1 shuffle

1. Encode all hash inputs as UTF-8 JSON without whitespace. The online server derives a per-match seed with HMAC-SHA256 under its secret key using a separate domain from invite codes. The commitment is the lowercase hex SHA-256 of `["kout-v1","commit",options,seed]`. The property order in `options` is fixed by `parseOptions`.
2. Build the deck in suit order S H D C with ranks ascending in each suit. Omit all cards below six and both red sixes in Bo 4. Bo 6 uses all 52 ordinary cards. Append JR then JB unless playing Old Kout.
3. A stream for a domain reads consecutive SHA-256 blocks of `["kout-v1",domain,seed,counter]`, starting with counter 0. Consume each digest as eight big-endian unsigned 32-bit words. For bound `n`, discard words at least `2^32 - (2^32 mod n)`, then return the next accepted word modulo `n`.
4. Use descending Fisher–Yates with bounds from deck size down to two. For the dealer draw, shuffle the ordinary cards using domain `dealer`. Compare one rank per seat from the top and choose the highest. On a tie for highest, reshuffle that array with the continuing stream and redraw.
5. For each deal number `r` starting at one, shuffle a fresh deck in domain `shuffle/r`. Use domain `cut/r/left` with the seat to the dealer’s left and a bound of deck size minus one. Start one card beyond the returned offset and deal one at a time counterclockwise, wrapping at the end of the deck.
