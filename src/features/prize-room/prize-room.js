// ============================================================
// THE PRIZE ROOM — where the way to Level 6 used to be, in the Moon's Palace
// ============================================================
// Beat the game and a little house lands in the Moon's Palace, where the
// Level 6 portal was (the palace hotspot with `"prizeRoomDoor": true`). Inside
// (assets/prize_room.json) are shelves of prizes (hotspots with `"prize":
// "<kind>"`, see PRIZE_KINDS in prizes.js), and you pick one each time you
// beat the game.
//
// Beating the game, for real (no skipping levels in exploration mode):
//   - every passage opened by a win: each lower boss beaten at its top level
//     (the Blob at 5, Mega Mallow at 10, the Brick at 15, the Slime Brick at 20)
//   - and the Moon beaten 5 times (its 5th win is at its top level, 25)
// The win counters show it: you can only beat a boss at its top level after
// winning enough times below it, and you can't fight at all in exploration
// mode. That first time, the room appears with one pick in it. Every Moon win
// after that is another pick, unless the Friendship Orb or the Super Bubble
// won it for you. Picks you haven't used wait for you.
const PRIZE_ROOM_MAP = 'assets/prize_room.json';
const MOON_WINS_TO_BEAT_GAME = MOON_LEVEL_MAX - MOON_LEVEL_MIN + 1;   // 5

// Each passage opened by a real win at the boss's top level
function prizePassagesEarned() {
  return bossWins > BOSS_LEVEL_MAX &&
    mallowWins > MALLOW_LEVEL_MAX - MALLOW_LEVEL_MIN &&
    brickWins > BRICK_LEVEL_MAX - BRICK_LEVEL_MIN &&
    slimeWins > SLIME_LEVEL_MAX - SLIME_LEVEL_MIN;
}
function prizeRoomEarned() {
  return prizePassagesEarned() && moonWins >= MOON_WINS_TO_BEAT_GAME;
}

// An older save that already beat the game: the room's there, with one pick
onGameEvent('playStart', () => {
  if (prizes.open || !prizeRoomEarned()) return;
  prizes.open = true;
  prizes.picks = Math.max(prizes.picks, 1);
  writeSave();
  recalcInteractiveObjects();
});

// Beat the Moon: a pick (and the first time, the room appears)
onGameEvent('fightOver', ({ foe, won, res }) => {
  if (foe.id !== 'moon' || !won) return;
  const f = fight;
  if (f && (f.friend || f.superBubble)) {
    if (prizes.open) res.lines.push({ text: '🎁 No prize this time: beat the Moon without the orb or the bubble to win one!', color: '#FFCC80' });
    return;
  }
  if (!prizes.open) {
    if (!prizeRoomEarned()) {
      const left = MOON_WINS_TO_BEAT_GAME - moonWins;
      res.lines.push({
        text: prizePassagesEarned()
          ? `🎁 Beat the Moon ${left} more ${left === 1 ? 'time' : 'times'} and something special will happen in its palace...`
          : '🎁 Something special waits for campers who beat every boss at its toughest level, with no skipping!',
        color: '#FFCC80'
      });
      return;
    }
    prizes.open = true;
    prizes.picks++;
    res.lines.push({ text: '🎁✨ YOU BEAT THE WHOLE GAME! ✨🎁', color: '#FFD54F' });
    res.lines.push({ text: 'A Prize Room landed in the Moon\'s Palace, where the portal was. Go pick a prize!', color: '#FFF59D' });
  } else {
    prizes.picks++;
    res.lines.push({
      text: `🎁 You beat the game again! You can pick ${prizes.picks === 1 ? 'a prize' : `${prizes.picks} prizes`} in the Prize Room.`,
      color: '#FFD54F'
    });
  }
  writeSave();
  recalcInteractiveObjects();
});

// The door shows once the room's there; a prize you keep leaves its shelf
registerHotspotShown(def => {
  if (def.prizeRoomDoor) return prizes.open;
  const k = def.prize && PRIZE_KINDS[def.prize];
  if (k && k.keep) return !hasPrize(def.prize);
  return true;
});

// ---------- The house in the Moon's Palace ----------
// It floats down out of the sky, sparkling, the first time you see it
// (like Louisa's drawing), then just twinkles.
let prizeHouseLanding = null;   // when it started to land (this visit)
const PRIZE_HOUSE_LAND_MS = 2200;
onGameEvent('mapArrive', () => { prizeHouseLanding = null; });
registerMapLayer(22, () => {
  const o = interactiveObjects.find(o => o.prizeRoomDoor);
  if (!o) return;
  const now = performance.now();
  if (!prizes.seen) {
    prizes.seen = true;
    prizeHouseLanding = now;
    writeSave();
    kitchenToast('✨ WHOOSH! Something is coming down out of the sky... ✨');
  }
  const t = prizeHouseLanding === null ? 1 : Math.min(1, (now - prizeHouseLanding) / PRIZE_HOUSE_LAND_MS);
  const drop = (1 - easeOutCubic(t)) * (o.y + o.height + 200);
  drawPrizeHouse(o, drop, now, t);
});
function drawPrizeHouse(o, drop, now, landed) {
  const x = o.x, w = o.width, h = o.height, y = o.y - drop;
  const lw = Math.max(3, w * 0.018);
  const roofY = y + h * 0.36, baseY = y + h;
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#E53935';
  ctx.lineWidth = lw;
  // the walls
  ctx.fillStyle = '#FCE4EC';
  ctx.beginPath();
  ctx.rect(x + w * 0.06, roofY, w * 0.88, baseY - roofY);
  ctx.fill();
  ctx.stroke();
  // the roof, with its peak off to the right (as she drew it)
  ctx.fillStyle = '#EF9A9A';
  ctx.beginPath();
  ctx.moveTo(x, roofY + h * 0.01);
  ctx.lineTo(x + w * 0.62, y);
  ctx.lineTo(x + w, roofY + h * 0.05);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // "PRIZE ROOM"
  ctx.fillStyle = '#C62828';
  ctx.font = `bold ${Math.round(w * 0.12)}px "Comic Sans MS", cursive`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('PRIZE ROOM', x + w * 0.5, roofY + (baseY - roofY) * 0.22);
  // the door: an arch, with a heart for a knob
  const dw = w * 0.26, dh = (baseY - roofY) * 0.52, dx = x + w * 0.3, dy = baseY - dh;
  ctx.fillStyle = '#FFF59D';
  ctx.beginPath();
  ctx.moveTo(dx, baseY);
  ctx.lineTo(dx, dy + dw / 2);
  ctx.arc(dx + dw / 2, dy + dw / 2, dw / 2, Math.PI, 0);
  ctx.lineTo(dx + dw, baseY);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.font = `${Math.round(dw * 0.24)}px ${SCENE_EMOJI_FONT}`;
  ctx.fillText('❤️', dx + dw * 0.76, dy + dh * 0.58);
  ctx.font = `${Math.round(w * 0.13)}px ${SCENE_EMOJI_FONT}`;
  ctx.fillText('🎁', x + w * 0.76, baseY - (baseY - roofY) * 0.3);
  // sparkles all round it (lots while it lands)
  const n = landed < 1 ? 12 : 6;
  ctx.font = `${Math.round(w * 0.09)}px ${SCENE_EMOJI_FONT}`;
  for (let i = 0; i < n; i++) {
    const a = i / n * Math.PI * 2 + now / 1500;
    const tw = Math.sin(now / 240 + i * 1.7);
    if (tw < 0.1) continue;
    ctx.globalAlpha = tw;
    ctx.fillText('✨', x + w / 2 + Math.cos(a) * w * 0.62, y + h * 0.5 + Math.sin(a) * h * 0.58);
  }
  ctx.restore();
}

// ---------- Inside: the prizes on their shelves ----------
// Each prize hotspot gets its prize drawn in it, sitting at the bottom, with a
// tag saying what you'd get. Taken keepers are gone (registerHotspotShown).
registerMapLayer(23, () => {
  if (currentMapPath !== PRIZE_ROOM_MAP) return;
  const now = performance.now();
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const o of interactiveObjects) {
    const k = o.prize && PRIZE_KINDS[o.prize];
    if (!k) continue;
    const cx = o.x + o.width / 2, size = Math.min(o.width, o.height) * 0.62;
    const bob = Math.sin(now / 500 + o.x) * size * 0.04;
    const cy = o.y + o.height - size * 0.62 + bob;
    if (o.prize === 'bubble') drawPrizeBubble(cx, cy, size * 0.62, now);
    ctx.font = `${Math.round(size * (o.prize === 'bubble' ? 0.55 : 1))}px ${SCENE_EMOJI_FONT}`;
    ctx.fillText(k.emoji, cx, cy);
    // the tag: what you'd get
    const tag = k.keep ? 'KEEP IT!' : `× ${k.gives}`;
    ctx.font = `bold ${Math.round(size * 0.2)}px "Comic Sans MS", cursive`;
    const tw = ctx.measureText(tag).width + size * 0.16, th = size * 0.27;
    const ty = o.y + o.height + th * 0.1;
    ctx.fillStyle = '#FFFDE7';
    ctx.strokeStyle = '#E53935';
    ctx.lineWidth = 2;
    roundRect(cx - tw / 2, ty, tw, th, th * 0.3);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#C62828';
    ctx.fillText(tag, cx, ty + th / 2 + 1);
  }
  ctx.restore();
});

// The banner at the top: how many picks you have
registerScreenLayer(88, () => {
  if (currentMapPath !== PRIZE_ROOM_MAP || state === GameState.FIGHTING) return;
  const text = prizes.picks
    ? `🎁 You can pick ${prizes.picks === 1 ? 'a prize' : `${prizes.picks} prizes`}! Walk up to one and press ${isTouchDevice() ? 'on it' : 'Space'}.`
    : '🎁 Beat the Moon again to win another prize!';
  ctx.save();
  ctx.font = 'bold 16px "Comic Sans MS", cursive';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const w = ctx.measureText(text).width + 30, x = canvas.width / 2, y = 58, h = 32;
  ctx.fillStyle = 'rgba(198, 40, 40, 0.9)';
  roundRect(x - w / 2, y, w, h, 16);
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#FFF59D';
  ctx.stroke();
  ctx.fillStyle = '#FFFFFF';
  ctx.fillText(text, x, y + h / 2 + 1);
  ctx.restore();
});

// Space at a prize: the pop-up to take it (pouch.js)
registerHotspotKind({
  match: obj => !!(obj.prize && PRIZE_KINDS[obj.prize]),
  interact: obj => { openPrizePick(obj.prize); },
  hint: obj => `${actionKeyLabel()} ${PRIZE_KINDS[obj.prize].emoji} ${prizes.picks ? 'Pick me!' : 'Look'}`
});
