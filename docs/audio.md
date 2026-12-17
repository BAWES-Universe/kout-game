# Sound of the diwaniya

The music and effects are original syntheses, with a layer of [ElevenLabs](https://elevenlabs.io) card foley. Abu Saqr and Maryam are synthetic Kuwaiti voices. Qaffal gives them seven new lines each and a new score for the deciding card and the result. All audio plays locally from nine MP3 files under [public/sound](../public/sound). Gameplay sends no audio or player text to a speech service.

## Listening guide

Tap a portrait or open a menu on the title screen to start the music. The first gesture unlocks browser audio. The title melody gives way to a quieter arrangement as you take your seat. If you reconnect mid-deal, the game skips any cards already dealt. A soft double chime marks your turn. The position of a bid, chip or card follows that player's seat. From seven up to Bawan, a quiet drum figure swells beneath the call. Play with headphones to hear the pan, or on a phone speaker to check the mono mix.

| File | Length | What to listen for |
| --- | ---: | --- |
| [danah.mp3](../public/sound/danah.mp3) | 43.49 s | Title theme **دانة**. Twenty-four bars in 6/8. Doubled oud and qanun figures, a breathy pipe, bowed strings and a mirwas-inspired hand drum. The middle eight move from Hijaz to Bayati and back. |
| [menus.mp3](../public/sound/menus.mp3) | 8.93 s | Ten gestures for menus, portraits, sharing, arrivals, scores, ranks, awards and counting points. |
| [cards.mp3](../public/sound/cards.mp3) | 7.47 s | Three variants each of the deal, slide and snap. Riffle, chip, interface, error, turn, emote and taking a hand. |
| [qaffal.mp3](../public/sound/qaffal.mp3) | 49.07 s | Nineteen instrumental cues from the deciding card to the final result and promotion. |
| [qaffal-voices.mp3](../public/sound/qaffal-voices.mp3) | 17.99 s | Fourteen Kuwaiti calls. The two speakers respond to the biggest plays and results. |
| [hamam.mp3](../public/sound/hamam.mp3) | 2.21 s | «حمام! وزّع من يديد!» in Arabic. A double pluck and the inward paper sweep play in both languages. |
| [calls.mp3](../public/sound/calls.mp3) | 40.56 s | 42 individually cued performances. Two Kuwaiti voices cover the welcome, bids, Malzoom, suits, Kout and all eight reactions. |
| [evening.mp3](../public/sound/evening.mp3) | 56.64 s | Original instrumental loop, **ليلة في الديوانية**. A doubled plucked string modeled on an oud, bell-like responses and frame drum in 6/8. The D Hijaz opening returns after a Bayati phrase. |
| [room.mp3](../public/sound/room.mp3) | 28.33 s | A stereo room tone with a porcelain finjan, coffee pour and overlapping fragments of the two voices, cut into unintelligible syllables. |

The paper sounds combine the generated card take with synthesized edge releases, felt friction and damped table resonances. The riffle uses staggered, individually pitched impacts. The score and stingers use synthesized string modes, detuned courses, a short pick transient and separate decay rates for each harmonic. The ambience and score repeat at slightly different periods.

## Qaffal · القفّال

Listen for the cards rushing towards the winning seat. A rising or falling run of struck tones gives the result away half a second before the main downbeat. At the reveal, the character speaks over the rhythm. The score rises around the last word.

| Start in qaffal.mp3 | Moment | Music |
| ---: | --- | --- |
| 0.075 s | Deciding hand | Two sweeps, one for each side. |
| 1.737 s | Kout | Five drum and horn accents, then one big ensemble answer. The clapping and the breath of the nay lead into a spread chord. |
| 6.998 s | Bawan | Nine ascending plucks in three groups, echoed by a cascade of bright metallic notes. |
| 11.809 s | Facing Kout or Bawan | The five accents bend down or the nine notes tumble apart. Each gives way to a single sustained breath. |
| 18.411 s | Match win | The opening figure of دانة returns over a faster mirwas rhythm. |
| 22.642 s | Match loss | A descending Bayati phrase, with a lone pipe hanging behind the last pluck. |
| 26.003 s | Comeback | The opening notes of the loss turn and accelerate into Hijaz. |
| 29.984 s | Big bid made | An ascending figure and handclaps. A separate answer for each side. |
| 35.246 s | Big bid broken | A scattering of hard impacts, then a ringing answer for the defenders or a falling phrase for the bidders. |
| 39.908 s | Other deals | Four shorter endings for the bidding and defending teams. A soft card sweep when everyone says Taf. |
| 46.943 s | Level up | Seven bright notes over open fifths, designed to play over the match theme. |

The Danah menu and Diwaniya card sounds retain their original samples. Removing their old endings saves 547 KB of transfers. The first title gesture requests the smaller menu file and title theme. The card, speech and result sounds load at the table. Music and voice preferences gate the score and spoken lines independently.

## Calls

| Event | Spoken line |
| --- | --- |
| Welcome | هلا والله |
| Taf, Bab, 6–8, Bawan | طاف · باب · ستّة · سبعة · ثمانية · باون |
| Forced bid | ملزوم |
| Spades, hearts, diamonds, clubs | سبيت · حاس · ديمن · كلفس |
| Kout | كوت |
| Reactions | كفو والله · ضحكة · نار · قهوة؟ · أشوفك · آخ · يعطيك العافية · يلا |
| Kout, Bawan and comeback | كوت عليهم! · باون! · ردّيناها! |
| Match win, Abu Saqr / Maryam | فزنا يا عيال! · فزنا! يا سلام! |
| Match loss | معوّضين خير. |
| Big bid made or broken | كفو والله! · كسرنا طلبهم! |

[Hear all four suits](evidence/danah/watch/suits.mp3) in both voices. The [Qaffal voice offsets](../src/qaffalVoices.ts) follow the same convention as the original calls.

[The Web Audio mixer](../src/audio.ts) stores clip offsets in seconds. It changes the playback rate slightly per avatar, varies repeated paper sounds and lowers the music during speech and round endings. Reactions yield to spoken game calls. The sound and music settings apply in both languages. The voice switch is saved independently in each language. Arabic starts with Kuwaiti speech on. English starts with speech off and players can opt into Kuwaiti voices. Hiding the page or entering the back-forward cache suspends the audio context and discards pending one-shots. A return to the page or another tap can resume audio. The first gesture starts a silent one-sample buffer synchronously to unlock mobile audio. If audio is unavailable, the table remains playable.

## Source manifest

The voice files were split at quiet gaps, high-pass filtered, leveled and given short room reflections. The two main takes also supply the room murmur. The card layer uses the third generated take. These IDs identify the original takes in the ElevenLabs workspace. The committed assets are edited mixes.

| Source | Voice ID | Generation ID | Use |
| --- | --- | --- | --- |
| Abu Saqr – Kuwait, Eleven v4 | `KylrHp6ZWnFm3rme6tlU` | `TdYl1pJGv5UrVizabdeU` | Original calls, kafu, room |
| Maryam – Kuwaiti Soft & Storytelling, Eleven v4 | `3AH0h1SXwwhE8vUUWuQW` | `rqLAjvTzUMbjLu7jpsoW` | Original calls, kafu, room |
| Abu Saqr – Kuwait, Eleven v4 | `KylrHp6ZWnFm3rme6tlU` | `QQ39cgDpcB828cusdJeO` | Other seven reactions |
| Maryam – Kuwaiti Soft & Storytelling, Eleven v4 | `3AH0h1SXwwhE8vUUWuQW` | `EyNziQE4pw9nv3qqwlws` | Other seven reactions |
| Abu Saqr – Kuwait, Eleven v4 | `KylrHp6ZWnFm3rme6tlU` | `DHEWnC9HHLChkWOYIyfR` | Danah hearts and clubs |
| Maryam – Kuwaiti Soft & Storytelling, Eleven v4 | `3AH0h1SXwwhE8vUUWuQW` | `IGq5ICNP84nhsmC5Jk11` | Danah hearts and clubs |
| Abu Saqr – Kuwait, Eleven v4 | `KylrHp6ZWnFm3rme6tlU` | `uj8cR1rHJCsi8Rwf7Bj9` | Qaffal calls |
| Maryam – Kuwaiti Soft & Storytelling, Eleven v4 | `3AH0h1SXwwhE8vUUWuQW` | `3cXs7KEIkQAdP8UBskM8` | Qaffal calls |
| Abu Saqr – Kuwait, Eleven v4 | `KylrHp6ZWnFm3rme6tlU` | `jVRUUadHMZLvD8b9jpWR` | Hamam call |
| ElevenLabs Sound Effects v2 | — | `HwPcZ21wAwkZNgmtf2mL` | Card foley |

**Release licensing.** The account's plan at generation time has not been verified. ElevenLabs free-plan output is for noncommercial use and requires attribution. Keep the elevenlabs.io credit visible. Before commercial distribution, verify the rights for those generations under the applicable [ElevenLabs terms](https://elevenlabs.io/terms-of-use), or replace the affected recordings with cleared takes. Free gameplay alone does not establish noncommercial status.
