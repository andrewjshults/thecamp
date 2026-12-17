// ============================================================
// THE HAND-DRAWN LOOK — the magic crayon easter egg
// ============================================================
// The first camp and the house you can go into are drawn in the same marker
// style as the other camps (tools/make-level1-map.js). Their maps keep
// Louisa's original drawings in `handDrawn`. A tiny crayon is hidden in the
// flowers under the moon on the camp map (hotspot `magic_crayon`): scribble
// with it to swap every map that has a `handDrawn` picture back to the
// drawing, and again to swap back. It's remembered on this device (not per
// camper, and not shared in multiplayer). See docs/hand-drawn.md.
const HAND_DRAWN_KEY = 'handDrawnLook';
let handDrawnLook = false;
try { handDrawnLook = localStorage.getItem(HAND_DRAWN_KEY) === '1'; } catch (e) { /* no storage: just not remembered */ }

registerMapImage(config => (handDrawnLook && config.handDrawn) || null);

function setHandDrawnLook(on) {
  handDrawnLook = !!on;
  try { localStorage.setItem(HAND_DRAWN_KEY, handDrawnLook ? '1' : '0'); } catch (e) { /* not remembered */ }
  kitchenToast(handDrawnLook
    ? '🖍️ Scribble scribble... the camp turns back into Louisa\'s drawing!'
    : '🖍️ Scribble scribble... the camp gets all coloured in again!');
  const config = mapConfig;
  if (!config || !config.handDrawn) return;
  loadMapImage(config).then(img => {
    if (mapConfig !== config) return;   // walked off to another map meanwhile
    // keep everyone in the same spot on the map, even if the pictures differ in size
    const fx = player.x / scaledMapW, fy = player.y / scaledMapH;
    mapImage = img;
    recalcMapScale();
    player.x = fx * scaledMapW;
    player.y = fy * scaledMapH;
  });
}

registerHotspotKind({
  match: obj => obj.id === 'magic_crayon',
  interact: () => setHandDrawnLook(!handDrawnLook),
  hint: () => `🖍️ ${actionKeyLabel()} A magic crayon?`
});

// The crayon itself, drawn by the game so it's there in both looks
registerMapLayer(25, () => {
  for (const o of interactiveObjects) {
    if (o.id !== 'magic_crayon') continue;
    const size = Math.max(14, o.height * 0.55);
    ctx.save();
    ctx.translate(o.x + o.width / 2, o.y + o.height * 0.6);
    ctx.rotate(-0.5);
    ctx.font = `${Math.round(size)}px ${SCENE_EMOJI_FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('🖍️', 0, 0);
    ctx.restore();
  }
});
