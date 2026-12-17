# The first camp's look, and the magic crayon

Code: `tools/make-level1-map.js`, `src/features/hand-drawn/hand-drawn.js`.

The first camp (`assets/game_design.json`) and the house you walk into from it
(`assets/inside_house.json`) are drawn in the same marker style as the other
camps: wobbly ink, streaky colour, emoji stickers. `tools/make-level1-map.js`
draws both from Louisa's drawings, at the drawings' exact sizes so the same
hotspot fractions fit both:

```bash
node tools/make-level1-map.js   # writes assets/camp_level1.svg and assets/inside_house.svg
```

It places things from the hotspot boxes in the map JSON, so move a hotspot and
rerun it. The bank and the Blob's cave are drawn by the game on top (the cave
sits on the rocky hill in the top-right corner), and the red house's and
kitchen's closed doors are drawn at their portal's `door` rect.

## The easter egg

Each of those maps keeps Louisa's original drawing in `handDrawn`. A tiny
crayon 🖍️ is hidden in the sunflowers under the moon on the camp map (hotspot
`magic_crayon`, drawn by the game so it's there in both looks). Press Space at
it and every map with a `handDrawn` picture switches back to the drawing; press
it again to colour them back in.

- `handDrawnLook` is the switch. It's remembered on the device in
  `localStorage` (`handDrawnLook`), not per camper, and isn't shared in
  multiplayer: each player sees their own look.
- It picks the picture through `registerMapImage` (`mapImageFor(config)` in
  `loadMapImage`), and swaps the picture under you without moving you.
- To give another map a hand-drawn twin, add `"handDrawn": "assets/<drawing>"`
  next to its `image` (same aspect ratio).
