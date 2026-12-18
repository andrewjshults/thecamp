// ============================================================
// PRIZES — what's on the Prize Room's shelves, and what each one does
// ============================================================
// You win the prizes in the Prize Room (prize-room.js): one pick every time
// you beat the game. Some you keep for good (`keep`: they leave the shelf
// once you take them); the others get used up, and taking one again gives
// you `gives` more. Use them from your prize bag (P, or tap the 🏆 badge:
// pouch.js). Everything is saved per camper in `prizes`. See docs/prize-room.md.
const PRIZE_KINDS = {
  robot: {
    name: 'Code Robot', emoji: '🤖', keep: true,
    about: 'Beep boop! It types the code into every door\'s keypad for you, and knows all the codes.'
  },
  coins: {
    name: 'Coin Cloud', emoji: '🪙', keep: true,
    about: 'Shiny coins pop up all over the camps. Walk over them to pick them up!'
  },
  sneakers: {
    name: 'Rocket Sneakers', emoji: '👟', keep: true,
    about: 'You run super fast everywhere. Zoom!'
  },
  crown: {
    name: 'Champion Crown', emoji: '👑', keep: true,
    about: 'A golden crown on your head, for the champion of the camp!'
  },
  bubble: {
    name: 'Super Bubble', emoji: '🫧', gives: 1,
    about: 'Nothing can hit you and every swing lands, so you win every boss fight on one level. It pops when you leave that level.'
  },
  orb: {
    name: 'Friendship Orb', emoji: '🔮', gives: 5,
    about: 'Hold it and the next boss becomes your friend instead of fighting, and the way to the next level opens. Works 5 times.'
  },
  machine: {
    name: 'Wish Machine', emoji: '🎰', gives: 100,
    about: 'Makes anything in the game: things for adventures, swords, armor, shields and charms. 100 wishes!'
  },
  star: {
    name: 'Strength Star', emoji: '🌟', gives: 5,
    about: '+6 💪 in each of your next 5 boss fights.'
  },
  key: {
    name: 'Magic Portal Key', emoji: '🗝️', gives: 10,
    about: 'Zoom to any camp, from anywhere. 10 trips.'
  },
  fireworks: {
    name: 'Fireworks', emoji: '🎆', gives: 10,
    about: 'Light up the sky! 10 fireworks.'
  }
};
const PRIZE_STAR_STRENGTH = 6;        // the Strength Star's 💪 in a fight
const PRIZE_SNEAKER_SPEED = 1.6;      // × your walking speed with the Rocket Sneakers on
const PRIZE_COINS_PER_MAP = 3;        // the Coin Cloud's coins on a map at a time
const PRIZE_COINS_BACK_MS = 90000;    // ...and how long before new ones pop up there
const PRIZE_COIN = { id: 'ten_dollar_coin', name: '$10 Coin', emoji: '🪙', coin: true, value: 10 };

function freshPrizes() {
  return {
    open: false,        // the Prize Room has appeared (prize-room.js)
    seen: false,        // ...and you've watched it land in the Moon's Palace
    picks: 0,           // prizes you can still pick
    picked: 0,          // prizes picked so far
    kept: [],           // the `keep` prizes you have
    bubble: 0, orb: 0, machine: 0, star: 0, key: 0, fireworks: 0,   // how many of each you have left
    bubbleOn: null,     // the level your Super Bubble is working on (null: none)
    orbHeld: false,     // you're holding the Friendship Orb
    sneakersOff: false, crownOff: false
  };
}
let prizes = freshPrizes();
registerSaveField('prizes', {
  save: () => prizes,
  load: s => {
    const saved = s && s.prizes && typeof s.prizes === 'object' ? s.prizes : {};
    const p = freshPrizes();
    p.open = !!saved.open;
    p.seen = !!saved.seen;
    p.orbHeld = !!saved.orbHeld;
    p.sneakersOff = !!saved.sneakersOff;
    p.crownOff = !!saved.crownOff;
    for (const k of ['picks', 'picked', 'bubble', 'orb', 'machine', 'star', 'key', 'fireworks']) {
      p[k] = Math.max(0, Math.floor(Number(saved[k]) || 0));
    }
    p.kept = Array.isArray(saved.kept) ? saved.kept.filter(id => PRIZE_KINDS[id] && PRIZE_KINDS[id].keep) : [];
    p.bubbleOn = Number.isInteger(saved.bubbleOn) ? saved.bubbleOn : null;
    if (!p.orb) p.orbHeld = false;
    prizes = p;
  }
});

function hasPrize(id) {
  return PRIZE_KINDS[id].keep ? prizes.kept.includes(id) : prizes[id] > 0;
}
function anyPrizes() {
  return Object.keys(PRIZE_KINDS).some(hasPrize) || prizes.bubbleOn !== null;
}
// Taking a prize off the shelf
function givePrize(id) {
  const k = PRIZE_KINDS[id];
  if (k.keep) { if (!prizes.kept.includes(id)) prizes.kept.push(id); }
  else prizes[id] += k.gives;
  writeSave();
}

// ---------- The level you're on (for the Super Bubble and the orb) ----------
// Worked out from the levels found last time straight away, then again once
// every map has been fetched (a map seen for the first time)
let prizeLevelNow = 1;
let prizeLevels = null;   // mapLevels() of every map, once crawled
function refreshPrizeLevel() {
  const path = currentMapPath;
  if (prizeLevels && prizeLevels.levelOf[path]) {
    prizeLevelNow = levelOfMap(prizeLevels, path);
    superBubbleCheck();
  }
  crawlMapConfigs().then(configs => {
    prizeLevels = mapLevels(configs);
    if (currentMapPath !== path) return;
    prizeLevelNow = levelOfMap(prizeLevels, path);
    superBubbleCheck();
  });
}
onGameEvent('playStart', () => refreshPrizeLevel());
onGameEvent('mapArrive', () => refreshPrizeLevel());

// ---------- 🫧 Super Bubble: win every fight on one level ----------
function superBubbleOn() { return prizes.bubbleOn !== null && prizes.bubbleOn === prizeLevelNow; }
function startSuperBubble() {
  if (!prizes.bubble || prizes.bubbleOn !== null) return false;
  prizes.bubble--;
  prizes.bubbleOn = prizeLevelNow;
  writeSave();
  return true;
}
// Left the level: it pops
function superBubbleCheck() {
  if (prizes.bubbleOn === null || prizes.bubbleOn === prizeLevelNow) return;
  kitchenToast(`🫧 POP! Your Super Bubble stayed behind on ${levelLabel(prizes.bubbleOn)}.`);
  prizes.bubbleOn = null;
  writeSave();
}
registerPlayerSureHit(f => !!f.superBubble);
registerPlayerHitGuard((f, now) => {
  if (!f.superBubble) return false;
  const away = f.p.x > f.b.x ? 1 : -1;
  f.p.pushV = 320 * away;
  f.superBubbleAt = now;
  fightPop(f, pickOne(['🫧 BOING!', '🫧 BOUNCE!', '🫧 NOPE!', '🫧 CAN\'T TOUCH THIS!']), f.p.x, 300, '#E1F5FE', 1);
  return true;
});
// A big rainbow bubble round you in the fight...
registerFightLayer(21, (v, f, now) => {
  if (!f.superBubble || f.phase === 'result') return;
  const wobble = (now - (f.superBubbleAt || -1e9)) < 250 ? 1.12 : 1 + 0.03 * Math.sin(now / 260);
  drawPrizeBubble(v.sx(f.p.x), v.sy(f.p.y + 100), 140 * v.scale * wobble, now);
});
// ...and out on the map
registerScreenLayer(15, () => {
  if (!superBubbleOn() || !player.character || state === GameState.FIGHTING) return;
  const k = bossK();
  drawPrizeBubble(player.x - camera.x, player.y - player.height * 0.45 - camera.y, player.height * 0.62 + 6 * k, performance.now());
});
function drawPrizeBubble(x, y, r, now) {
  ctx.save();
  ctx.translate(x, y);
  const g = ctx.createLinearGradient(-r, -r, r, r);
  const shift = (now / 3000) % 1;
  ['#80DEEA', '#CE93D8', '#FFF59D', '#A5D6A7', '#80DEEA'].forEach((c, i) => g.addColorStop((i / 4 + shift) % 1, c));
  ctx.globalAlpha = 0.18;
  ctx.fillStyle = '#E1F5FE';
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 0.8;
  ctx.strokeStyle = g;
  ctx.lineWidth = Math.max(3, r * 0.05);
  ctx.stroke();
  ctx.globalAlpha = 0.75;
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.ellipse(-r * 0.4, -r * 0.45, r * 0.16, r * 0.09, -0.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// ---------- 🔮 Friendship Orb: the boss becomes your friend ----------
// Holding it, the next boss fight ends before it starts: the boss is your
// friend, it counts as a win (its coin, its next level), and the way to the
// next level opens. The bosses on that map stay friendly until you leave it.
const ORB_OPENS = {
  1: () => { level2Open = true; },
  2: () => { level3Open = true; },
  3: () => { level4Open = true; },
  4: () => { level5Open = true; }
};
let friendlyMap = null;   // the map where the bosses are your friends
registerFoesFriendly(() => !!friendlyMap && friendlyMap === currentMapPath);
onGameEvent('mapLeave', () => { friendlyMap = null; });
onGameEvent('camperChosen', () => { friendlyMap = null; });
function friendName(foe) {
  const name = (foe.def && foe.def.name) || 'boss';
  return /mallow/i.test(name) ? name : `the ${name}`;
}
function capitalized(s) { return s.charAt(0).toUpperCase() + s.slice(1); }

// ---------- 🌟 Strength Star, 🫧 and 🔮 when a fight starts ----------
// (Before the charms (charms.js loads later), so an orb fight uses up no charms.)
onGameEvent('fightStart', f => {
  if (f.foe.id === 'sim' || f.phase === 'result') return;   // fight-sim.js, or already over (no sword)
  if (prizes.orbHeld && prizes.orb > 0) {
    prizes.orb--;
    if (!prizes.orb) prizes.orbHeld = false;
    f.friend = true;
    f.winner = 'player';
    f.p.score = f.toWin;
    finishFight(false);
    f.b.act = 'idle';
    return;
  }
  let popY = 470;
  if (superBubbleOn()) {
    f.superBubble = true;
    if (f.foe.id === 'moon' && typeof moonFreezeState === 'function') moonFreezeState(f).proof = true;
    fightPop(f, '🫧 SUPER BUBBLE!', f.p.x, popY, '#80DEEA', 0.9);
    popY += 40;
  }
  if (prizes.star > 0) {
    prizes.star--;
    f.p.strength += PRIZE_STAR_STRENGTH;
    f.p.maxStrength += PRIZE_STAR_STRENGTH;
    f.strengthStar = true;
    fightPop(f, `🌟 STRENGTH STAR! +${PRIZE_STAR_STRENGTH} 💪`, f.p.x, popY, '#FFF176', 0.8);
    writeSave();
  }
});
onGameEvent('fightOver', ({ foe, res }) => {
  const f = fight;
  if (!f) return;
  if (f.friend) {
    const who = friendName(foe);
    res.title = 'NEW FRIEND! 💖';
    res.lines.unshift({ text: `🔮 The Friendship Orb glows... ${who} is your FRIEND now! 💖 No fighting!`, color: '#F8BBD0' });
    const open = ORB_OPENS[prizeLevelNow];
    if (open) {
      open();
      res.lines.push({ text: `🌀 ${capitalized(who)} shows you the way to ${levelLabel(prizeLevelNow + 1)}. It's open!`, color: '#CE93D8' });
    }
    res.lines.push({ text: prizes.orb ? `🔮 The orb can make ${prizes.orb} more ${prizes.orb === 1 ? 'friend' : 'friends'}.` : '🔮 That was the orb\'s last friend. It goes dim.', color: '#E1BEE7' });
    friendlyMap = currentMapPath;
  } else if (f.superBubble && res.won) {
    res.lines.push({ text: '🫧 Your Super Bubble kept you safe!', color: '#80DEEA' });
  }
  if (f.strengthStar) {
    res.lines.push({ text: `🌟 Strength Star used${prizes.star ? ` (${prizes.star} left)` : ' (that was the last one)'}`, color: '#FFF176' });
  }
});

// ---------- 👟 Rocket Sneakers ----------
registerPlayerSpeed(() => hasPrize('sneakers') && !prizes.sneakersOff ? PRIZE_SNEAKER_SPEED : 1);

// ---------- 👑 Champion Crown: on your head ----------
registerScreenLayer(16, () => {
  if (!hasPrize('crown') || prizes.crownOff || !player.character || state === GameState.FIGHTING) return;
  const lift = typeof hopLift === 'function' ? hopLift() : 0;
  const size = Math.round(player.height * 0.3);
  ctx.save();
  ctx.font = `${size}px ${SCENE_EMOJI_FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'bottom';
  ctx.fillText('👑', player.x - camera.x, player.y - player.height * 0.86 - lift - camera.y);
  ctx.restore();
});

// ---------- 🤖 Code Robot: types the code in for you ----------
let robotTypedAt = 0;
registerFrameUpdate(46, () => {
  if (!hasPrize('robot') || state !== GameState.CODE_PAD || !codePadDoor) return;
  if (robotTypedAt === codePadOpenedAt) return;
  robotTypedAt = codePadOpenedAt;
  const code = codeFor(codePadDoor.codeLock);
  codePadInput.value = code;
  codePadSays.textContent = `🤖 Beep boop! Your Code Robot typed it in: ${spacedCode(code)}. Press Open!`;
  codePadSays.className = '';
});
// Every lock the code keepers know about: [{ id, name, emoji }],
// on the level you're on: the codes change every time you come to a level
// (doorCodesLevel in codes.js), so another level's would be wrong by then
async function robotLocks() {
  const configs = await crawlMapConfigs();
  const levels = mapLevels(configs);
  const seen = new Set(), out = [];
  for (const [path, cfg] of Object.entries(configs)) {
    if (levelOfMap(levels, path) !== prizeLevelNow) continue;
    for (const h of cfg.hotspots || []) {
      for (const lock of (h.codeKeeper && h.codeKeeper.locks) || []) {
        if (seen.has(lock.id)) continue;
        seen.add(lock.id);
        out.push(lock);
      }
    }
  }
  return out;
}

// ---------- 🪙 Coin Cloud: coins lying about, to pick up ----------
const prizeCoins = {};   // map path → { coins: [{ fx, fy, born }], backAt }
function prizeCoinSpot() {
  const sc = mapConfig.scene;
  const top = sc ? ((sc.floor && sc.floor.from) || 0.5) + 0.06 : 0.18;
  for (let i = 0; i < 12; i++) {
    const fx = randBetween(0.08, 0.92), fy = randBetween(top, 0.92);
    const x = fx * scaledMapW, y = fy * scaledMapH;
    // not in the lava, the slime pit, or the poison moat (or the island inside it)
    if (typeof overLava === 'function' && overLava(x, y)) continue;
    if (typeof moatCfg === 'function' && moatCfg() && inMapEllipse(x, y, moatCfg().outer)) continue;
    if (typeof inSlimePit === 'function' && inSlimePit(x, y)) continue;
    if (interactiveObjects.some(o => x > o.x - 20 && x < o.x + o.width + 20 && y > o.y - 20 && y < o.y + o.height + 20)) continue;
    return { fx, fy };
  }
  return null;
}
function prizeCoinsHere() {
  if (!hasPrize('coins') || !mapConfig || devMode) return null;
  const now = performance.now();
  let here = prizeCoins[currentMapPath];
  if (!here) here = prizeCoins[currentMapPath] = { coins: [], backAt: 0 };
  if (!here.coins.length && now >= here.backAt && mapLoaded) {
    for (let i = 0; i < PRIZE_COINS_PER_MAP; i++) {
      const spot = prizeCoinSpot();
      if (spot) here.coins.push({ ...spot, born: now + i * 200 });
    }
    here.backAt = Infinity;   // set again once they're all picked up
  }
  return here;
}
registerMapUpdate(47, () => {
  const here = prizeCoinsHere();
  if (!here || !here.coins.length) return;
  const reach = 45 * bossK();
  const got = here.coins.find(c => Math.hypot(c.fx * scaledMapW - player.x, c.fy * scaledMapH - player.y) < reach);
  if (!got) return;
  here.coins.splice(here.coins.indexOf(got), 1);
  if (!here.coins.length) here.backAt = performance.now() + PRIZE_COINS_BACK_MS;
  if (backpack.length < BACKPACK_CAPACITY) {
    backpack.push({ ...PRIZE_COIN });
    kitchenToast('🪙 Cha-ching! A $10 coin from your Coin Cloud. It\'s in your backpack!');
  } else {
    bankBalance += PRIZE_COIN.value;
    kitchenToast('🪙 Cha-ching! Your backpack is full, so the $10 coin went into the Camp Bank. 🏦');
  }
  writeSave();
});
registerMapLayer(57, () => {
  const here = prizeCoinsHere();
  if (!here) return;
  const now = performance.now(), size = Math.round(34 * bossK());
  ctx.save();
  ctx.font = `${size}px ${SCENE_EMOJI_FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const c of here.coins) {
    const t = (now - c.born) / 1000;
    if (t < 0) continue;
    const x = c.fx * scaledMapW, y = c.fy * scaledMapH;
    const drop = t < 0.5 ? (1 - t / 0.5) * 120 : 0;
    ctx.fillStyle = 'rgba(0, 0, 0, 0.18)';
    ctx.beginPath();
    ctx.ellipse(x, y + size * 0.45, size * 0.4, size * 0.13, 0, 0, Math.PI * 2);
    ctx.fill();
    const bob = Math.sin(now / 300 + c.fx * 20) * 4;
    ctx.fillText('🪙', x, y - drop + bob);
    if (Math.sin(now / 180 + c.fy * 30) > 0.7) {
      ctx.fillText('✨', x + size * 0.45, y - size * 0.45 - drop + bob);
    }
  }
  ctx.restore();
});

// ---------- 🎆 Fireworks ----------
let fireworkShow = null;   // { start, bursts: [{ x, y, at, color }] } in screen fractions
function launchFireworks() {
  if (!prizes.fireworks) return false;
  prizes.fireworks--;
  writeSave();
  const now = performance.now(), colors = ['#FF5252', '#FFD740', '#69F0AE', '#40C4FF', '#E040FB', '#FFAB40'];
  const bursts = [];
  for (let i = 0; i < 7; i++) bursts.push({ x: randBetween(0.15, 0.85), y: randBetween(0.12, 0.42), at: now + i * 380, color: pickOne(colors) });
  fireworkShow = { start: now, bursts };
  return true;
}
registerScreenLayer(95, () => {
  const show = fireworkShow;
  if (!show) return;
  const now = performance.now();
  let live = false;
  ctx.save();
  for (const b of show.bursts) {
    const t = (now - b.at) / 1000;
    if (t > 1.6) continue;
    live = true;
    if (t < 0) continue;
    const x = b.x * canvas.width, y = b.y * canvas.height;
    if (t < 0.4) {   // the rocket going up
      const u = t / 0.4;
      ctx.fillStyle = '#FFF8E1';
      ctx.beginPath();
      ctx.arc(x, canvas.height - (canvas.height - y) * u, 4, 0, Math.PI * 2);
      ctx.fill();
      continue;
    }
    const u = (t - 0.4) / 1.2, r = 30 + 110 * Math.sqrt(u);
    ctx.globalAlpha = 1 - u;
    ctx.fillStyle = b.color;
    for (let i = 0; i < 16; i++) {
      const a = i / 16 * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(x + Math.cos(a) * r, y + Math.sin(a) * r + u * u * 30, 5 * (1 - u) + 2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  ctx.restore();
  if (!live) fireworkShow = null;
});

// ---------- 🗝️ Magic Portal Key: off to any camp ----------
// The main map of each level, lowest first: [{ n, path, name }]
async function portalKeyCamps() {
  const configs = await crawlMapConfigs();
  const levels = mapLevels(configs), byLevel = {};
  for (const [path, cfg] of Object.entries(configs)) {
    const n = levelOfMap(levels, path);
    if (cfg.scene || byLevel[n]) continue;   // a camp is drawn, not a room
    byLevel[n] = { n, path, name: cfg.name };
  }
  byLevel[1] = { n: 1, path: MP_MAIN_MAP, name: (configs[MP_MAIN_MAP] || {}).name || 'The Camp' };
  return Object.values(byLevel).sort((a, b) => a.n - b.n);
}
function usePortalKey(path) {
  if (!prizes.key) return false;
  prizes.key--;
  writeSave();
  switchMap(path, null);
  return true;
}

// ---------- 🎰 Wish Machine: anything in the game ----------
// What it can make, by kind: [{ group, list: [{ id, emoji, name, give() → text }] }]
async function wishMachineMenu() {
  const configs = await crawlMapConfigs();
  const levels = mapLevels(configs);
  const groups = [];
  const items = {};   // level → { id → item }
  for (const [path, cfg] of Object.entries(configs)) {
    const n = levelOfMap(levels, path);
    for (const h of cfg.hotspots || []) {
      for (const it of h.items || []) {
        if (!it || !it.id || isCoin(it) || it.id === SWORD_ITEM.id) continue;
        const seenAt = Object.values(items).some(l => l[it.id]);
        if (!seenAt) (items[n] || (items[n] = {}))[it.id] = it;
      }
    }
  }
  for (const n of Object.keys(items).map(Number).sort((a, b) => a - b)) {
    groups.push({
      group: `🎒 Adventure things from ${levelLabel(n)}`,
      list: Object.values(items[n]).map(it => ({ id: `item:${it.id}`, emoji: it.emoji, name: it.name, give: () => wishItem(it) }))
    });
  }
  groups.push({ group: '🗡️ Swords', list: Object.entries(SWORD_KINDS).map(([id, k]) =>
    ({ id: `sword:${id}`, emoji: k.emoji, name: k.name, give: () => { equipSwordKind(id); return `It's in your hand, good as new!`; } })) });
  groups.push({ group: '🐢 Armor', list: Object.entries(ARMOR_KINDS).map(([id, k]) =>
    ({ id: `armor:${id}`, emoji: k.emoji, name: k.name, give: () => { equipArmor(id); return `You're wearing it now!`; } })) });
  groups.push({ group: '🛡️ Shields', list: Object.entries(SHIELD_KINDS).map(([id, k]) =>
    ({ id: `shield:${id}`, emoji: k.emoji, name: k.name, give: () => { equipShield(id); return `It's on your arm. Hold B to block!`; } })) });
  groups.push({ group: '🎁 Fight charms', list: Object.entries(CHARM_KINDS).map(([id, k]) =>
    ({ id: `charm:${id}`, emoji: k.emoji, name: k.name, give: () => { addCharm(id); return 'It\'s in your charm pouch.'; } })) });
  return groups;
}
function wishItem(it) {
  if (backpack.length >= BACKPACK_CAPACITY) return null;
  backpack.push({ ...it });
  return 'It\'s in your backpack! 🎒';
}
// One wish: returns what to say, or null if it couldn't (and no wish is used)
function makeWish(entry) {
  if (!prizes.machine) return null;
  const said = entry.give();
  if (said === null) return null;
  prizes.machine--;
  writeSave();
  return said;
}
