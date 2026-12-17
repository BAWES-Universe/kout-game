# Sound of the diwaniya

Kuwaiti voices and the playing-card recording were generated with [ElevenLabs](https://elevenlabs.io) for Diwaniya. The two speakers are synthetic. Danah adds original instrumental music and sound effects made with audio synthesis. Abu Saqr and Maryam recorded new synthetic calls for حاس and كلفس via ElevenLabs. [Hear all four suits](evidence/danah/watch/suits.mp3) in both voices. All audio plays locally from six MP3 files under [public/sound](../public/sound). Gameplay sends no audio or player text to a speech service.

## Listening guide

Tap a portrait or open a menu on the title screen to start the music. The first gesture unlocks browser audio. The title melody gives way to a quieter arrangement as you take your seat. If you reconnect mid-deal, the game skips any cards already dealt. A soft double chime marks your turn. The position of a bid, chip or card follows that player's seat. Play with headphones to hear the pan, or on a phone speaker to check the mono mix.

| File | Length | What to listen for |
| --- | ---: | --- |
| [danah.mp3](../public/sound/danah.mp3) | 43.49 s | Title theme **دانة**. Twenty-four bars in 6/8. Doubled oud and qanun figures, a breathy pipe, bowed strings and a mirwas-inspired hand drum. The middle eight move from Hijaz to Bayati and back. |
| [pearl.mp3](../public/sound/pearl.mp3) | 31.33 s | Sixteen cues for menus, portraits, sharing, score, ranks, awards and match endings. |
| [table.mp3](../public/sound/table.mp3) | 19.20 s | Three variants each of the deal, slide and snap. Riffle, chip, interface, error, turn, emote, hand and round endings. The two original special endings at the end of this file are superseded by the Danah arrangements. |
| [calls.mp3](../public/sound/calls.mp3) | 40.56 s | 42 individually cued performances. Two Kuwaiti voices cover the welcome, bids, malzoom, suits, kout and all eight reactions. |
| [evening.mp3](../public/sound/evening.mp3) | 56.64 s | Original instrumental loop, **ليلة في الديوانية**. A doubled plucked string modeled on an oud, bell-like responses and frame drum in 6/8. The D Hijaz opening returns after a Bayati phrase. |
| [room.mp3](../public/sound/room.mp3) | 28.33 s | A stereo room tone with a porcelain finjan, coffee pour and overlapping fragments of the two voices, cut into unintelligible syllables. |

The paper sounds combine the generated card take with synthesized edge releases, felt friction and damped table resonances. The riffle uses staggered, individually pitched impacts. The score and stingers use synthesized string modes, detuned courses, a short pick transient and separate decay rates for each harmonic. The ambience and score repeat at slightly different periods.

## Danah cues

The short gestures share the title theme's tuning. The score opens with a swipe and a brass clasp. A rising cluster of bright, struck tones follows the point count. The match victory theme returns to the opening figure. A loss winds down with a descending line and the breath of a pipe. Bawan starts with nine ascending plucks, one for each hand taken. A shutout gets a five-second reprise with low drum hits and a final spread chord. The losing side hears a separate, lower arrangement.

| Offset in pearl.mp3 | Cue sequence |
| --- | --- |
| 0.075 s | Menu, portrait, profile, invite, new arrival |
| 3.915 s | Score, leaderboard, ranked game, points, award, level |
| 10.656 s | Match win, loss, loss to Bawan or Kout |
| 21.709 s | Bawan |
| 26.130 s | Kout |

## Calls

| Event | Spoken line |
| --- | --- |
| Welcome | هلا والله |
| Taf, Bab, 6–8, Bawan | طاف · باب · ستّة · سبعة · ثمانية · باون |
| Forced bid | ملزوم |
| Spades, hearts, diamonds, clubs | سبيت · حاس · ديمن · كلفس |
| Kout | كوت |
| Reactions | كفو والله · ضحكة · نار · قهوة؟ · أشوفك · آخ · يعطيك العافية · يلا |

[The Web Audio mixer](../src/audio.ts) stores clip offsets in seconds. It changes the playback rate slightly per avatar, varies repeated paper sounds and lowers the music during speech and round endings. Reactions yield to spoken game calls. The sound and music settings apply in both languages. The voice switch is saved independently in each language. Arabic starts with Kuwaiti speech on. English starts with speech off and players can opt into Kuwaiti voices. Hiding the page suspends the audio context and discards pending one-shots. If audio is unavailable, the table remains playable.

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
| ElevenLabs Sound Effects v2 | — | `HwPcZ21wAwkZNgmtf2mL` | Card foley |

**Release licensing.** The account's plan at generation time has not been verified. ElevenLabs free-plan output is for noncommercial use and requires attribution. Keep the elevenlabs.io credit visible. Before commercial distribution, verify the rights for those generations under the applicable [ElevenLabs terms](https://elevenlabs.io/terms-of-use), or replace the affected recordings with cleared takes. Free gameplay alone does not establish noncommercial status.
