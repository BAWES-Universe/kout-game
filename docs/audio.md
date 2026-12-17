# Sound of the diwaniya

Kuwaiti voices and the playing-card recording were generated with [ElevenLabs](https://elevenlabs.io). The score, sound design and editing were made for Kout. The two speakers are synthetic. All audio plays locally from four MP3 files under [public/sound](../public/sound). Gameplay sends no audio or player text to a speech service.

## Listening guide

Start a new hand after the first tap to hear the full shuffle. A link can land you mid-deal. In that case the browser allows sound from the first interaction, and the game skips any cards already dealt. A soft double chime marks your turn. The position of a bid, chip or card follows that player's seat. Play with headphones to hear the pan, or on a phone speaker to check the mono mix.

| File | Length | What to listen for |
| --- | ---: | --- |
| [table.mp3](../public/sound/table.mp3) | 19.20 s | Three variants each of the deal, slide and snap. Riffle, chip, interface, error, turn, emote, trick and four musical endings. |
| [calls.mp3](../public/sound/calls.mp3) | 40.56 s | 42 individually cued performances. Two Kuwaiti voices cover the welcome, bids, malzoom, suits, kout and all eight reactions. |
| [evening.mp3](../public/sound/evening.mp3) | 56.64 s | Original instrumental loop, **ليلة في الديوانية**. A doubled plucked string modeled on an oud, bell-like responses and frame drum in 6/8. The D Hijaz opening returns after a Bayati phrase. |
| [room.mp3](../public/sound/room.mp3) | 28.33 s | A stereo room tone with a porcelain finjan, coffee pour and overlapping fragments of the two voices, cut into unintelligible syllables. |

The paper sounds combine the generated card take with synthesized edge releases, felt friction and damped table resonances. The riffle uses staggered, individually pitched impacts. The score and stingers use synthesized string modes, detuned courses, a short pick transient and separate decay rates for each harmonic. The ambience and score repeat at slightly different periods.

## Calls

| Event | Spoken line |
| --- | --- |
| Welcome | هلا والله |
| Taf, Bab, 6–8, Bawan | طاف · باب · ستّة · سبعة · ثمانية · باون |
| Forced bid | ملزوم |
| Spades, hearts, diamonds, clubs | سبيت · هاص · ديمن · شيريا |
| Kout | كوت |
| Reactions | كفو والله · ضحكة · نار · قهوة؟ · أشوفك · آخ · يعطيك العافية · يلا |

[The Web Audio mixer](../src/audio.ts) stores clip offsets in seconds. It changes the playback rate slightly per avatar, varies repeated paper sounds and lowers the music during speech. Reactions yield to spoken game calls. The sound, music and voice controls persist separately. Hiding the page suspends the audio context and discards pending one-shots. If audio is unavailable, the table remains playable.

## Source manifest

The voice files were split at quiet gaps, high-pass filtered, leveled and given short room reflections. The two main takes also supply the room murmur. The card layer uses the third generated take. These IDs identify the original takes in the ElevenLabs workspace. The committed assets are edited mixes.

| Source | Voice ID | Generation ID | Use |
| --- | --- | --- | --- |
| Abu Saqr – Kuwait, Eleven v4 | `KylrHp6ZWnFm3rme6tlU` | `TdYl1pJGv5UrVizabdeU` | Calls, kafu, room |
| Maryam – Kuwaiti Soft & Storytelling, Eleven v4 | `3AH0h1SXwwhE8vUUWuQW` | `rqLAjvTzUMbjLu7jpsoW` | Calls, kafu, room |
| Abu Saqr – Kuwait, Eleven v4 | `KylrHp6ZWnFm3rme6tlU` | `QQ39cgDpcB828cusdJeO` | Other seven reactions |
| Maryam – Kuwaiti Soft & Storytelling, Eleven v4 | `3AH0h1SXwwhE8vUUWuQW` | `EyNziQE4pw9nv3qqwlws` | Other seven reactions |
| ElevenLabs Sound Effects v2 | — | `HwPcZ21wAwkZNgmtf2mL` | Card foley |

**Release licensing.** The account's plan at generation time has not been verified. ElevenLabs free-plan output is for noncommercial use and requires attribution. Keep the elevenlabs.io credit visible. Before commercial distribution, verify the rights for those generations under the applicable [ElevenLabs terms](https://elevenlabs.io/terms-of-use), or replace the affected recordings with cleared takes. Free gameplay alone does not establish noncommercial status.
