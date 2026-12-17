# Danah • the player's card

Tap your portrait for your record. Open the brass badge to see the five crew titles. The share button creates a square 1080 px player card with your portrait, name, title, level, wins, points and badge count. The browser offers its share sheet for image files where available or saves a PNG. The card contains no room link, history, other players or account identifier. It is a souvenir. The server never accepts a picture, score or uploaded replay as a result.

## Why these rewards

The [competitor study](research.md#2-competitors) records [iKout](https://apps.apple.com/us/app/ikout/id370451918) venues with different targets and player diwaniyas, and [Jawaker](https://apps.apple.com/us/app/jawaker-games-friends/id870092728) clubs, gifts and events. Both offer ways to belong to a group and to return for another game. Players also reported frustration with losing purchased currency and with fairness. These are observations from the repository's published-listing study. The exact level formulas, leaderboard periods and tier cutoffs in those apps have not been verified.

Kout separates three reasons to return.

* **Personal progress.** A played deal can advance your level even when your team loses. The crew titles draw on Kuwait's pearl-diving heritage. Advancing changes the enamel badge on your personal card. Every table and every house rule remains available from level one.
* **Friendly competition.** Friends appear automatically after both people take an active part in the same online deal. Compare lifetime challenge points without sending a follow request, inviting a contact list or joining a club.
* **A fresh race.** The all-time board rewards persistence. The weekly board starts afresh every Sunday in Kuwait. Five pearls show how many new deals can still score today. Only a fixed challenge against three Expert bots can earn ranking points. Private tables let people choose their own rules freely.

## Crew titles

| Level | Title | Badge |
| --- | --- | --- |
| 1 | رضيف · Deckhand | Copper wheel |
| 3 | سيب · Rope tender | Turquoise anchor |
| 6 | غيص · Diver | Sapphire oyster and pearl |
| 10 | مجدّمي · First mate | Amethyst dhow |
| 15 | نوخذة · Captain | Gold compass rose |

Titles are game milestones inspired by shipboard roles. Each 100 XP earns a level. A qualifying online deal earns 10 XP, a deal win adds 5 and a match win adds 10. The first 20 qualifying deals per Kuwait day earn XP. Further deals still count towards your record. Local practice stays on your device.

## Eight badges

| Badge | How to earn it |
| --- | --- |
| أول طلعة · First sail | Finish an online deal |
| بداية خير · On the board | Win an online match |
| قدّها · True to your word | Make ten bids as the caller |
| باون يا بطل · All nine | Call nine and take every hand as a team |
| كوت عليهم · Shutout | Win a match by the Kout shutout rule |
| ثلاث ورا بعض · Three in a row | Win three matches in a row |
| لمّة ربع · Good company | Finish an eligible deal with another player |
| راعي الديوانية · Old hand | Play 100 eligible deals |

## What counts

Bid or pass yourself and personally play at least seven cards, or all required cards if the deal ends sooner. A passed-out deal earns nothing. For a match to count, qualify in its final deal and in at least half of its deals. As soon as the server deals a challenge hand, it reserves a daily attempt. Reopening the game resumes that challenge. A win on one of the first five challenge deals started that day earns ten points. You can keep playing after all five.

Your anonymous identity lives in the current browser. Clearing site storage loses access to your record. Offline screens leave missing results blank and offer a retry. The [server guide](../server/README.md#levels-records-and-the-competition) covers privacy, score caps, week boundaries, the friends list and abuse limits. See [the ledger](../server/src/ledger.ts), [tests](../tests/progress.test.ts), [medallions](../src/medals.ts) and [Kuwait Bay artwork](../public/art/harbour.svg) for the implementation.
