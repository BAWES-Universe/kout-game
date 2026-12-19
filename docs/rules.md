# Kout rules and deal verification

The [rules engine](../src/game/rules.ts) runs in both the SpacetimeDB module and local practice. The [research notes](research.md) list the sources. [Tests](../tests/rules.test.ts) cover contract scoring, house rules, closed hands and replay of complete matches.

## Table conventions

- Seats count up counterclockwise. Seat 0 and the other even seats form one team. High card deals first. The player to the dealer’s right gets **أول طلب** (first call), and the dealer calls last.
- **التوزيع على الفريق المتأخّر** applies in Bo 4, Bo 6 and Old Kout. Compare the cumulative scores after awarding points. If the dealer’s team has pulled ahead, pass the deal one seat counterclockwise to the team behind. Otherwise the same player deals again, including a tie. This gives the leading team first call whenever the scores differ.
- **حمام (Hamam)** is automatic before anyone bids. A hand of number cards only, including tens, voids the entire deal. One jack, queen, king, ace or either joker is enough to keep a hand. Check every seat, including bots. The same dealer repeats until all hands qualify. The first caller, deal number, points and eligibility for first-deal Bawan stay the same. There is no extra history entry, reward or ranked start. This also applies to the eight cards in Old Kout.
- A player speaks once in the auction. Even after a maximum bid the remaining players say **طاف**. If a forced dealer raises above **باب** the normal penalty applies. With forced bidding off, an all-pass deal scores zero and consumes one deal. The same dealer deals again.
- **Only the team that called Bawan (9)** can open a لمّة with the red جيكر or black ميكر. A bid of eight gives no exception. The rule holds even after the ace, king, queen and jack of Hokom have fallen. The Bawan instant-win setting affects scoring only.
- **يخيس** — If you must open and only have jokers left, a forbidden opening dies. A dead joker has no rank, cannot win and sets no suit. A second joker immediately after it dies too. The first live card sets the suit. [Watch the final hand](evidence/yikhees/README.md).
- **Either joker is optional on a reply.** A live joker opening calls for the Hokom suit. If you hold the suit that was led, reply with that suit or either joker. If you have none of that suit, every card in your hand is legal. For example, with spades as Hokom, your partner’s A♠ winning and only clubs and a joker left, you can [throw the 7♣ and save the joker](evidence/optional-jokers/README.md). The red joker still beats the Hokom ace, which beats the black joker.
- Old Kout uses four seats and the 32 cards from seven to ace. An eight contract made pays 31. Every failed contract pays its face value.
- If several winning conditions coincide the result names instant **باون** first, then a **كوت** shutout, then the points target. One player may start the next deal on behalf of the table.

## When to stop and who scores

A **لمّة** is one hand of play. Everyone puts down one card and the winner takes the hand for their team. Resolve that whole hand before checking the call. Stop the deal the moment the callers have enough hands or their opponents have taken enough to break the call. Leave the unused cards out of the score. Start another deal unless the match is over.

| Call | Hands needed to make it | Hands needed to break it | Callers earn if made | Defenders earn if broken |
| --- | ---: | ---: | ---: | ---: |
| باب · five | 5 | 5 | 5 | 10 |
| Six | 6 | 4 | 6 | 12 |
| Seven | 7 | 3 | 7 | 14 |
| Eight | 8 | 2 | 8 | 16 |
| باون · nine | 9 | 1 | 36 | 18 |

Only the winning side adds points. The losing side keeps its existing score. A forced five (**ملزوم**) pays the defenders 5 by default or 10 if selected in house rules. Old Kout has eight hands available, so the defenders need nine minus the call. The live score and the final tally use the same calculation.

This follows the early finish recorded for [Tonj](https://tonj.online/en/kout) in [research §1.5](research.md) and the scoring table in §1.6 (S1, S2, S5 and S6). Danah applies the early finish in all rooms. Watch [a five made](evidence/danah/watch/five.mp4) and [a five broken](evidence/danah/watch/double.mp4) with four cards still unplayed per seat.

## Check a match independently

During play the [browser](../src/audit.ts) saves a receipt with the first commitment and a fingerprint of each hand you see. It uses tab storage if allowed and memory otherwise. The automatic check compares those fingerprints with replayed deals. It can reconstruct your opening cards even if you reconnect mid-deal. A tab that first sees the game after it ended has no prior commitment to check.

From v3 onward the commitment includes the opening rule in `options.jokerLead`. New games, rematches and unstarted lobbies use `bawan`, including when a previous client sends older settings. Started matches and archived receipts keep their original rule (including `standard`, `bid`, `all` or `ace`). This preserves old legal plays, including red on eight under `standard`. Use the latest client before starting a match. An older tab can report a mismatch for a newly legal discard. Save the first hash and downloaded replay before closing or refreshing that tab, especially if session storage is blocked. The independent check below can verify the replay against the hash. Observed hand fingerprints kept only in memory cannot survive a refresh.

Optional joker replies add choices without changing the outcome of any previously legal action. Replay uses the recorded card, including a joker that was once forced. Deal commitments, shuffle, scoring and the receipt format are unchanged. The corrected follow rule also applies to a resumed game.

Solo games and lessons use separate v6 browser storage slots so a tab running the previous build cannot overwrite a match using the new dealer order. Continue reads v5, v4, v3 and v1 slots too. If an older tab played on after a fixed-order match was copied, Continue accepts its longer log only when replay validates the same commitment and every existing move matches. A fork or unrelated game cannot replace the current save. After saving successfully it retires the older slots.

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

The verifier recreates every hand, validates each action and checks the final view including all deal results. To inspect earlier hands, verify the entire receipt first. Then use `g = replay(final.options, final.reveal.seed, final.reveal.log, final.commitment, undefined, step)`. The step counts accepted moves from zero. Compare `view(g, seat)` with what you saw then. Keep the full log for v1 so replay can see if another card followed a decisive hand. Slicing the log at that boundary is safe from v2 onward.

A successful check shows that the recorded match is consistent with the original commitment. An operator still controls the initial seed and the record of accepted inputs. The check cannot rule out selective seed generation or independently authenticate who took an action. Local practice keeps its seed on the device and provides no secrecy against someone inspecting that device.

## Commitment versions and shuffle

New matches and unstarted lobbies use v4 commitments. The version binds the dealer order. Only v4 has `dealerRule: "trailing"` on the table and in the final view. The verifier derives it from the original commitment. All v1–v3 matches, including games resumed after the update, advance one seat after every deal, even an all-pass deal.

Starting in v2, play ends as soon as the outcome is decided. A Diwaniya v1 receipt can include later cards. Historical v1 and v2 deals can contain all numbers. If such a game continues under a Hamam-aware server, its first new `next` action carries a server-generated `upgrade: 3` marker. Every subsequent deal checks for Hamam while retaining fixed rotation.

1. Encode all hash inputs as UTF-8 JSON without whitespace. The online server derives a per-match seed with HMAC-SHA256 under its secret key using a separate domain from invite codes. The commitment is the lowercase hex SHA-256 of `["kout-v4","commit",options,seed]` (substitute `kout-v1`, `kout-v2` or `kout-v3` for older receipts). The property order in `options` is fixed by `parseOptions`.
2. Build the deck in suit order S H D C with ranks ascending in each suit. Omit all cards below six and both red sixes in Bo 4. Bo 6 uses all 52 ordinary cards. Append JR then JB unless playing Old Kout.
3. A stream for a domain reads consecutive SHA-256 blocks of `["kout-v1",domain,seed,counter]`, starting with counter 0. Consume each digest as eight big-endian unsigned 32-bit words. For bound `n`, discard words at least `2^32 - (2^32 mod n)`, then return the next accepted word modulo `n`.
4. Use descending Fisher–Yates with bounds from deck size down to two. For the dealer draw, shuffle the ordinary cards using domain `dealer`. Compare one rank per seat from the top and choose the highest. On a tie for highest, reshuffle that array with the continuing stream and redraw.
5. For each deal after the first, resolve the dealer from the previous settled score and commitment version as above. For each deal number `r` starting at one, shuffle a fresh deck in domain `shuffle/r`. Use domain `cut/r/left` with the seat to the dealer’s left and a bound of deck size minus one. Start one card beyond the returned offset and deal one at a time counterclockwise, wrapping at the end of the deck.
6. In v3 and v4 (or after an `upgrade: 3` marker), if one or more seats have Hamam, discard that attempt. Start again with a fresh canonical deck and the domains `shuffle/r/hamam/k` and `cut/r/left/hamam/k` for retry number `k` starting at one. Accept the first valid deal. A replay derives the retries from the seed. No player action can request or skip one.
