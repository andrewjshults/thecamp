// --- Scene props: the Prize Room (assets/prize_room.json) ---
// Each gets (pen, box in px, prop JSON); see SCENE_PROPS in src/core/hooks.js.
// The prizes themselves are drawn by the game (src/features/prize-room/), as
// the ones you keep leave the shelf once they're taken.
registerSceneProps({
  // A long wooden shelf on two brackets. The prizes sit on top of it.
  prizeShelf(p, b, o) {
    const { x, y, w, h } = b, S = p.S;
    const wood = o.color || '#d7a86e', dark = o.dark || '#8d6e63';
    for (const fx of [0.1, 0.86]) {
      p.path(`M ${x + w * fx} ${y + h * 0.6} L ${x + w * (fx + 0.04)} ${y + h * 0.6} L ${x + w * (fx + 0.04)} ${y + h * 2.2} Z`, dark, { sw: 0.7 });
    }
    p.rect(x, y, w, h * 0.6, wood, { r: 6 * S });
    p.line(x + w * 0.02, y + h * 0.3, x + w * 0.98, y + h * 0.3, { sw: 0.25 });
  },

  // A little stand for something big on the floor (the bubble, the Wish Machine)
  prizeStand(p, b, o) {
    const { x, y, w, h } = b, S = p.S;
    p.ellipse(x + w / 2, y + h * 0.3, w / 2, h * 0.3, o.top || '#ffcdd2', { sw: 0.9 });
    p.rect(x, y + h * 0.3, w, h * 0.5, o.color || '#ef9a9a', { sw: 0.9, r: 4 * S });
    p.ellipse(x + w / 2, y + h * 0.8, w / 2, h * 0.2, o.color || '#ef9a9a', { sw: 0.9 });
    p.ellipse(x + w / 2, y + h * 0.3, w / 2, h * 0.3, o.top || '#ffcdd2', { sw: 0.9 });
  }
});
