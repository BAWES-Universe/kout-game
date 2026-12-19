# Kout Game — Research & Setup Plan

Prepared 2026-12-17 (Kuwait, UTC+3) by Kout Game. Read-only research; nothing was modified anywhere.

---

**Current table rule · يخيس** — The team chose a stricter diwaniya rule after this study. In new games only the team that called Bawan (9) may open with either joker. The other opening conventions below describe historical matches and other tables. See [the game rules](rules.md).

**Current table rule · الردّ بالجيكر والميكر** — In Bo 4 and Bo 6, either joker can answer any live card. Only cards bearing the led suit obligate a player to follow it. When Hokom is led and you have no cards of that suit, you can discard freely and keep either or both jokers. See the [two playable examples](evidence/optional-jokers/README.md).

## 0. TL;DR

- **Rules default:** Kuwaiti **Kout Bo (with jokers)**, both **bo 4** and **bo 6**, target **101**, with the standard win conditions (101; 51 vs 0 = *kout*; *bawan* made on the first deal). House-rule toggles for target 31/51/71, malzoom penalty and "old Kout" (no jokers).
- **Top competitors:** **iKout** (Diwaniya Labs, Kuwait), **Jawaker** (multi-game hub, lists Kout Bo 4/6), and newer entrants **Tonj**, **Qahwa (قهوة)** (browser) and the UAE-flavoured **"كوت بو ستة" (Sitta)** (iOS). Weaknesses to beat: coin/entry-fee economy and ads, perceived rigged dealing, generic support, dated presentation; the new Gulf app gates online play and private friend tables behind subscriptions.
- **Stack pick:** **TypeScript + Vite + PixiJS v8** client, **SpacetimeDB (TypeScript module) on Maincloud** backend, one shared pure-TS rules engine for server, bots and tests. Hands live in **private tables exposed only through per-identity views**.
- **Repo:** **BAWES-Universe/kout-game already exists**: public, "Kout multiplayer game", created 2026-12-17 13:31 Kuwait time, **empty (no commits)**. Use it.
- **Universe:** artifact pages are sandboxed (no network beyond common libraries), so live multiplayer Kout must be **hosted on its own URL and shared by link** in Universe chat, not shipped as an in-chat artifact. The exact "Artifact Discovery Games" category definition was **not found** in accessible repos.

---

## 1. Kout rules (Kuwaiti Kout Bo)

### 1.1 Sources
| # | Source | URL |
|---|---|---|
| S1 | CatsAtCards, *How to Play Kout Bo* (detailed English rules + variants) | https://www.catsatcards.com/Games/Kout_Bo.htm |
| S2 | Jawaker Blog, *Kout Bo 4 Rules* (EN) | https://blog.jawaker.com/en/koutbo4-rules-en/ |
| S3 | Jawaker Blog, *قوانين كوت بو ستة* (AR) | https://blog.jawaker.com/koutbo-rules/ |
| S4 | Jawaker Blog, *قوانين كوت بو 4* (AR) | https://blog.jawaker.com/koutbo4-rules/ |
| S5 | Tonj, *Kout Bo: Kuwaiti Kout Bo rules* (says these are its engine's rules) | https://tonj.online/en/kout |
| S6 | Qahwa, *كوت بو 4 وكوت بو ستة أونلاين: قوانين الكوت* (lessons + house-rule options) | https://playqahwa.com/ar/games/kout |
| S7 | Duwaween, *Kout Game* profile | https://duwaween.games/en/core_games/game-profile/1 |

Jawaker (S2–S4, the biggest platform) and Tonj/Qahwa (S5/S6) agree on the core. S1 agrees except on the bo-4 deck (see 1.2).

### 1.2 Players, seating, deck
- **Kout bo 6 (كوت بو ستة):** 6 players, two teams of 3. Partners sit alternately, an opponent on each side. Play and dealing go **counter-clockwise**. **Deck: 52 + 2 distinguishable jokers = 54 cards; 9 each.** (S1, S2, S6)
- **Kout bo 4 (كوت بو أربعة):** 4 players, two teams of 2, partners **opposite**. **Deck: 52 − all 2s–5s (16) − the two red 6s (♥6, ♦6) + 2 jokers = 36 cards; 9 each.** (S2, S4, S5, S6, S7). *Conflict:* S1 says only "remove 5 and lower", giving 38 cards, which can't deal 9 to 4 players. Treat that as loose wording and use the 36-card deck.
- **بو (bo)** means "with/of", so bo 6 = the six-player game (S6).
- **Rank within a suit:** A K Q J 10 9 8 7 6 (bo 4), down to 2 (bo 6).
- **Overall strength:** **red joker > Ace of trump > black joker > other trumps > cards of the led suit.** (S2, S5, S6, S7)
- Joker names: Tonj calls the red joker **الجيكر (al-jīkar)** and the black one **الميكر (al-mīkar)** (S5); Duwaween also says "joker and maker" (S7). Most sources just say red/black joker (الجوكر الأحمر / الأسود).

### 1.3 Deal
- First dealer by high-card draw (S1). The published fixed counter-clockwise rotation (S1, S5) applies to archived v1–v3 games. Our Kuwaiti table rule from v4 is **التوزيع على الفريق المتأخّر**. Pass the deal one seat to the right only when the dealer’s team pulls ahead on the total score. Keep the seat on a tie, an all-pass deal or حمام. The team ahead gets **أول طلب**.
- Shuffle, cut by the player to the dealer's left (S1). Deal one at a time counter-clockwise, starting from the dealer's **right**, 9 each (S1, S7).

### 1.4 Bidding (الطلب / المزايدة)
- Starts with the player to the **dealer's right**, counter-clockwise. **Each player speaks exactly once.** (S1, S2)
- A bid is the number of **tricks (لمات lamāt / أكلات)** the bidder's **team** will try to win. Range **5–9**. A bid must be **higher** than the previous one, otherwise **pass (طاف ṭāf / باس)**. (S1, S2, S6)
- Names: **5 = باب (bāb)**, **9 = باون (bāwan)** (all nine tricks). Some also call 9 "kout" (S6).
- If everyone before the dealer passes, the **dealer must bid at least 5**. This forced bid is **ملزوم (malzūm)**; the dealer may bid more (S1, S2, S5).
- The highest bidder's team is the trump team. The maker **names trump (الحكم ḥukm / hokom)** and **leads the first card** (S1, S2).

### 1.5 Play
- Follow suit if able; otherwise anything, including trump or a joker (S1, S2).
- **Jokers rank as trump** and may answer any live card, even while holding the led suit (S2, S6). Our rule separates ranking from the obligation to follow. A plain discard on Hokom proves the absence of that suit. It leaves both jokers possible. Playing a joker reveals nothing about whether its owner still has cards in the led suit.
- **Historical joker leads.** The previous standard allowed a joker when (S1, S2, S5, S6):
  - the bidding team bid **9** (either joker) or **8** (red joker only), for a member of that team; or
  - the **A, K, Q and J of trump** have already been played in earlier tricks.
- A joker led **illegally** (e.g. it is the leader's last card) is dead: it can't win, and the next card sets the trick's suit. If the second player also plays a joker, that is cancelled too and the third card sets the suit (S2). After a legal joker lead, others must follow **trump** if able (S1, S2).
- Trick winner: highest trump (jokers included) if any trump was played, else the highest card of the led suit. The winner leads next (S1).
- 9 tricks per deal. Tonj ends the deal early once the contract is made or impossible (S5); optional speed-up.

### 1.6 Scoring
Only one team scores per deal (S5, S6). Making a bid scores the **bid value**, not tricks actually won (S6).

| Bid | Made: bidding team gets | Failed: opponents get |
|---|---|---|
| 5 forced (ملزوم) | 5 | **5** (not doubled) |
| 5 (باب) | 5 | 10 |
| 6 | 6 | 12 |
| 7 | 7 | 14 |
| 8 | 8 | 16 |
| 9 (باون) | **36** | 18 |

(S1, S2, S5, S6)

**Game ends when** (S1, S2, S5):
1. a team reaches **101** or more;
2. a team reaches **51+** while the other is still on **0**: the shutout **الكوت (al-kūt)** the game is named after (S5, S6);
3. a team bids **bawan on the first deal** and wins all 9 tricks: instant win.

### 1.7 Variants / house rules (room settings)
- **Target:** 101 standard; 51, 71 or 101 by agreement (S7); Qahwa offers **31, 51 or 101** (S6). So 31 is a house option, not the standard.
- **Failed malzoom:** 5 by default (Jawaker, Tonj, Qahwa); "some sittings take 10" (S6).
- **Dealer forced after passes:** Qahwa lists "dealer forced after three passes" as a toggle (S6).
- **Bawan instant win:** first deal only (standard), any deal, or never (S6).
- **51-vs-0 kout on/off** (S6).
- **Joker-lead conditions** (S1, S7): (a) only the 8/9-bid allowance; (b) all trump cards must have been played; (c) only the trump Ace must have fallen, and if the trump caller lacks the trump Ace they may lead a joker any time. Previous default: A K Q J of trump played, or 8/9 bid (S2, S5, S6).
- **"Old Kout" without jokers:** 32 cards (7 to A), 8 each, bids 5–8, failed bid gives its value, successful kout worth 31 (S6).
- **Signalling:** card signals allowed, gestures/talking not (S6). Online: preset quick phrases/emotes are safest; free partner chat could be a room toggle.
- **Regional difference:** the iOS app "كوت بو ستة" (Sitta) describes bids "from 6 to 8 or اللارنس (al-lārans)", asking partners "عندكم الجوكر؟", a "كشف" cheat reveal, and a scorebook "لين 54" with "الحرق" and "الباون" (https://apps.apple.com/ca/app/%D9%83%D9%88%D8%AA-%D8%A8%D9%88-%D8%B3%D8%AA%D8%A9/id6822464005). This looks like a different Gulf ruleset, not the Kuwaiti one, and is not the default. Not researched further.

### 1.8 Recommended defaults
- Modes **bo 4** and **bo 6**, Kuwaiti joker rules above.
- Target **101**; 51-vs-0 kout and first-deal bawan instant win on.
- Failed malzoom = 5 to opponents.
- Either joker may open only for the team that called Bawan. Eight and the fall of the top four Hokom cards grant no opening rights.
- Room options: target 31/51/71/101, malzoom penalty 5/10, old Kout, turn timer, bots fill empty seats.

---

## 2. Competitors
Store data read 2026-12-17.

| Product | Platform / link | Rating & scale | Notes |
|---|---|---|---|
| **iKout: The Kout Game** (Diwaniya Labs, Kuwait City) | Android https://play.google.com/store/apps/details?id=com.diwaniyalabs.iKout · iOS https://apps.apple.com/us/app/ikout/id370451918 | Google Play **4.7★, 23.9K reviews, 1M+ downloads**; App Store **4.6★, 23K ratings** | Dedicated Kout, bo 4 and bo 6, venues with 26/51/101 targets, Diwaniyas (clans), chat, avatars and voice sets, EN/AR, themes/cards, tutorial. Ads + IAP, coins. Last Android update Nov 19, 2025. |
| **Jawaker** (Jawaker FZ LLC, Abu Dhabi) | Android https://play.google.com/store/apps/details?id=com.boundless.jawaker · iOS https://apps.apple.com/us/app/jawaker-games-friends/id870092728 | Google Play **4.8★, 903K reviews, 10M+ downloads**; App Store **4.7★, 194K ratings** | Hub of 45–50+ Arabic games incl. **Kout Bo 4, Kout Bo 6**; voice chat, clubs, gifts, events. Ads + IAP. |
| **كوت بو ستة / كوت بو 4 "Sitta"** (Issa Ibrahim) | iOS https://apps.apple.com/ca/app/%D9%83%D9%88%D8%AA-%D8%A8%D9%88-%D8%B3%D8%AA%D8%A9/id6822464005 (bo 4: id6820430805) | No rating shown | Gulf dialect, majlis styling, falcon cards, online / private table by code or link / free AI training. **Subscriptions** for online play with strangers and private friend tables; 2 free online games then 1 per day. Appears to use UAE-style rules (1.7). |
| **Tonj** | Web https://tonj.online/en/kout | n/a | Browser: create table, share code, bots fill seats, "provably fair" deals (seed published at game over). |
| **Qahwa (قهوة)** | Web https://playqahwa.com/ar/games/kout | n/a | Browser platform with Arabic rules lessons and house-rule selection. |
| **Kout: The Kout Game** (OENGINES, India) | Android https://play.google.com/store/apps/details?id=com.oengines.ikout.multiplayer | **3.1★, 18 reviews, 5K+** | Private tables, 26/51/101, chips. Minor. One review: "should be developed like Kammelna… backward". |
| **كوت score keeper** (Yousef Almeer) | Android https://play.google.com/store/apps/details?id=com.q8dm.kout | 100+ downloads | Score recorder, not a game. |

### Player complaints seen
- **iKout:** bugs "that could cost you losing your coins"; prizes worth half the entry; greed; suspicion that outcomes are controlled/scripted; too few free coins; entry 50 to win 70; wants block/report from the after-game screen (Play and App Store reviews, 2020–2026). The developer replies that dealing is random.
- **Jawaker:** cheaters, copy-paste support replies, ad-reward glitches (Play reviews Nov–Dec 2026). Platform-wide, not Kout-specific.

### Weaknesses to beat (top 3)
1. **iKout**: coin/entry-fee economy and ads; lingering suspicion of rigged deals; older mobile presentation. Beat with free play, **provably fair server deals with revealed seeds**, a beautiful Kuwaiti table and great sound.
2. **Jawaker**: Kout is one of ~50 games, so little Kout-specific polish; cheating and support complaints. Beat with Kout-first design, strong partner bots, fair reconnect/seat handling.
3. **Sitta and web entrants (Tonj, Qahwa)**: Sitta charges subscriptions for online and private tables; rules may be non-Kuwaiti. Beat with free link-join private tables, authentic Kuwaiti rules and dialect, instant play with no install or account.

Not verified: visual/sound quality of any competitor (no hands-on play), bot strength, Kuwait popularity ranking.

---

## 3. BAWES Universe context

### 3.1 Junkyard Heat: BAWES-Universe/carcombat (public)
- Godot 4.6.3 car combat. **Integration branch `feat/integration`**; default branch `main`. GPT (Astra) branches are `astra/<release>` (e.g. `astra/majlis`); review/integration branches `cargame/*`; other agents `muse/*`, `hermes/*`.
- **All ~60 PRs target `feat/integration`** (e.g. #77 Online Rivals with server AI, #85 Majlis 0.14.0, #86 Double Grid).
- **CI** (`.github/workflows/`): `verify.yml` on push and PR to `feat/integration`, concurrency cancel; import gate, assertion suites, screenshots under xvfb + software GL uploaded as artifacts. `server.yml` runs only when `server/**` changes: `cargo test`, wasm build, install SpacetimeDB CLI, smoke tests on a local in-memory server (modes, reconnects, rivals/bots, public lobby). Also `windows.yml`, `steam.yml`, `couch-review.yml` ("Split-screen recordings").
- **Evidence culture:** `docs/evidence/<release>/` holds before/after MP4s, screenshots, server logs. `AGENTS.md`: agents produce verified changes and evidence; "a screenshot you did not look at is not evidence"; assets CC0 or generated, with credits; never commit secrets; bots review, the owner merges.
- **SpacetimeDB:** Rust module in `server/carcombat` (SpacetimeDB **2.18.0**), published to `https://maincloud.spacetimedb.com`, database `junkyard-heat`; Godot client via `plaught-armor/Godot-SpacetimeDB-SDK`; bindings in `spacetime_bindings/`. **Server-side AI "rivals"** fill seats (`rival_room`, private AI tables, skill levels) and yield seats to friends joining by **room code**. Reconnect keeps the seat (#51). Scheduled tables drive timers. Smoke tests use disposable CLI identities.
- **Warning from its server README:** "All tables are public unless marked private… Private matches would also require server-side access controls." Car movement was client-authoritative. Kout must invert this: private hands, all rules server-side.

### 3.2 Universe platform
- Universe is built on **WorkAdventure** (universe-maps is a WorkAdventure map starter kit; UniverseOS, universe-livekit, universe-matrix-synapse).
- **Artifacts** (`workadventure-universe-admin/docs/bots/ARTIFACTS.md`): bots create mini apps/pages; scopes me/chat/link/public; public page `/a/:id`. Artifact pages are **sandboxed**: `sandbox allow-scripts allow-popups allow-popups-to-escape-sandbox`, "**no network but the common libraries**, no forms", no origin, served from a non-bawes.net bucket. So a live multiplayer game that needs WebSockets **cannot run inside an artifact**. Plan: host Kout as a normal static web app on its own HTTPS URL and share the link (optionally `?room=CODE`) in Universe chat. Whether Universe embeds external games in an iframe is unverified, so don't send frame-blocking headers and make sure it works inside an iframe.
- **"Artifact Discovery Games":** no match in accessible org code search. Unverified.
- Teammate transcripts (Car Game, BigBossBrick) could not be read in this run (transcript tool unavailable).

### 3.3 Repo
- **BAWES-Universe/kout-game** exists: public, "Kout multiplayer game", created 2026-12-17 13:31 Kuwait, empty.

---

## 4. Stack recommendation

### 4.1 Client
| Option | Pros | Cons |
|---|---|---|
| **PixiJS v8** (WebGL/WebGPU 2D) | Fast sprites/particles/filters, ideal for card motion, dealing, glow; small; TS-first | 2D (3D table needs Three.js) |
| Three.js | Real 3D table, lighting | Heavier on phones; more work for crisp cards/text |
| Phaser | Batteries included | Framework overhead, less suited to UI-heavy card play |
| DOM/React + CSS | Easy UI, accessibility | Harder to reach AAA animation/particles at 60 fps on phones |

**Pick: PixiJS v8 + TypeScript + Vite**, with an HTML/CSS overlay for menus, bidding and Arabic RTL text. A Three.js 3D table layer is optional if it helps the AAA look. Phone-first: portrait and landscape layouts, big touch targets, low-power mode, Web Audio unlocked on first tap.

### 4.2 Multiplayer backend
| Option | Fit |
|---|---|
| **SpacetimeDB (Maincloud)** | Server-authoritative reducers; private tables + **views** filtered by caller (docs recommend views over experimental RLS: https://spacetimedb.com/docs/rls/); scheduled tables for turn timers and bot moves; identity tokens for reconnect; proven in Junkyard Heat. Free tier $0, 2,500 TeV/month (~3M function calls, ~12.5 GB egress), ample for turn-based play (https://spacetimedb.com/pricing). TypeScript modules supported. |
| Colyseus | Good rooms, but needs a Node host and manual persistence. |
| Nakama | Full social backend, heavier to host/operate. |
| PartyKit / Cloudflare Durable Objects | Good per-room actors with a free tier, but more bespoke identity/persistence plumbing and not what the team already knows. |

**Pick: SpacetimeDB on Maincloud, TypeScript module** (shares the rules engine with the client). Server authority, hidden hands via private tables + per-sender views, scheduled reducers for timers and server bots, built-in identity for reconnect, free hosting, and team familiarity from carcombat.

Requirements:
- Server shuffle/deal with a CSPRNG; seed kept private and revealed at match end (provably fair, like Tonj).
- `hand` table **private**; a view returns only the caller's cards. Public tables show only card counts, played cards, bids, trump, scores.
- Every bid/play validated in a reducer (turn order, follow suit, joker-lead legality).
- Turn timers via scheduled reducers; on timeout a bot plays for the seat.
- Server-side bots fill empty seats and play for disconnected players; difficulty levels.
- Private rooms by short code + link `?room=CODE`; optional public matchmaking.
- Reconnect with identity token in localStorage; seat held for a grace period while a bot plays.

---

## 5. Repo setup plan (consistent with carcombat)

Repo BAWES-Universe/kout-game already exists and is empty.

1. **Deploy key:** Khalid adds a repo-only write deploy key to kout-game (never his personal login). Agents push only with that key.
2. **Branches:**
   - `main`: stable; never pushed to directly, never force-pushed.
   - `feat/integration`: trunk, same name as carcombat. GPT opens PRs **into `feat/integration`** from `astra/<release>` branches.
   - Promote `feat/integration` to `main` by PR after review when a release is ready.
3. **Initial commit:** README, .gitignore on `main`, then branch `feat/integration`. Adding workflow files: carcombat's staged CI notes mention a token without `workflow` scope blocking workflow pushes; deploy keys can normally push workflows, but confirm on first push.
4. **CI (GitHub Actions)** on PR and push to `feat/integration`:
   - `verify.yml`: `npm ci`, typecheck, lint, rules-engine unit tests (bo 4 deck = 36, bo 6 deck = 54, bid order, malzoom, joker rules, scoring table, win conditions), production build.
   - `server.yml` (paths `server/**`): build the TS SpacetimeDB module, start a local server, smoke test with several CLI identities: create room, join by code, deal, **hidden-hand check** (another identity cannot read a hand), bid/play validation, bot fill, timeout, reconnect.
   - `visual.yml`: Playwright (Chromium; 390×844 phone and 1440×900 desktop) plays a scripted bot game, captures screenshots and a short video as artifacts.
   - Concurrency cancel, as in carcombat.
5. **Review & merge:** review with real runs, screenshots and video (evidence in the PR body / `docs/evidence/<release>/`); once CI is green, merge **`--no-ff`** into `feat/integration`. Never post PR comments as Khalid.
6. **Hosting (free):** static client on GitHub Pages or Cloudflare Pages; backend on SpacetimeDB Maincloud free tier. Deployment credentials stay with Khalid.
7. **AGENTS.md** modelled on carcombat: verified changes plus evidence, CC0/generated assets with credits, no secrets, server-authoritative rules, hidden hands.

---

## 6. Could not verify
- Hands-on visual/audio quality and bot strength of competitors.
- Exact definition/conventions of Universe's "Artifact Discovery Games" category, and whether Universe embeds external games.
- Teammate transcripts (Car Game, BigBossBrick).
- Whether the deploy key has been added to kout-game.
- Rules of the UAE-style "Sitta" variant.
