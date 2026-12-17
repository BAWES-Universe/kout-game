# The Kout deck

[Inspect the new falcons beside the two original jokers](evidence/danah/jokers.png). Danah replaces the jesters with two engraved falcons facing opposite directions. The red bird wears a pearl on its woven band and the black bird a compass rose. The narrow corner marks and card IDs stay the same.

[Open the Diwaniya proof sheet](evidence/diwaniya/deck.png). This browser capture lays out the 54 card faces and common back for inspection. It uses the game's card renderer and table art. The proof layout is separate from gameplay.

The four aces carry a Kuwaiti sailing boom. The court figures wear diamond sashes that echo the Sadu-inspired weave on the backs. The jacks carry a sceptre, the queens a flower and the kings a sword. In a narrow fan, look below the vertical lettering to distinguish the jokers even in grayscale. The red joker (الجيكر) has a diamond and the black joker (الميكر) has an eight-pointed star.

## Integration

`cardURL('10D')`, `cardURL('JR')`, `cardURL('JB')` and `cardURL('back')` return cached, self-contained SVG image URLs. Use a 5∶7 aspect ratio and leave at least 30% of the card width exposed for each index. The suit outlines in `suitPath` share a centered 44-unit view box with the table icons. A content security policy must allow `data:` images.

## Credits

The rank lettering, pips, portraits, jokers, dhow and weave are original vector drawings created for BAWES Universe in [src/cards.ts](../src/cards.ts). The cards require no third-party artwork, external fonts or network requests. The typography outside the cards in the proof sheet uses Cinzel and Noto Sans Arabic from the game's Fontsource packages, both under the SIL Open Font License.
