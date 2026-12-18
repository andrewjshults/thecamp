// ============================================================
// THE PRIZE POP-UP — picking a prize, and your prize bag
// ============================================================
// One HTML pop-up (#prizeModal, state PRIZE_MODAL) with a few pages:
//   pick     Space at a prize in the Prize Room: take it?
//   bag      P (or tap the 🏆 badge in the HUD): the prizes you have, and
//            a button for each one you can use
//   machine  the Wish Machine: anything in the game, one wish each
//   key      the Magic Portal Key: which camp to zoom to
//   codes    the Code Robot: every door code
const prizeModalEl = document.getElementById('prizeModal');
const prizeTitleEl = document.getElementById('prizeTitle');
const prizeSaysEl = document.getElementById('prizeSays');
const prizeListEl = document.getElementById('prizeList');
let prizePage = null;          // { page, kind?, menu? }
let prizeModalOpenedAt = 0;
let prizeHudRect = null;       // the 🏆 badge, for taps

registerGameState('PRIZE_MODAL', {
  draw: () => drawGame(),
  onKey: e => { if (e.key === 'Escape') closePrizeModal(); },
  inWorld: true,
  inputs: [prizeModalEl]
});

function showPrizeModal() {
  if (state !== GameState.PRIZE_MODAL) {
    prizeModalEl.hidden = false;
    state = GameState.PRIZE_MODAL;
    prizeModalOpenedAt = performance.now();
    backpackOpen = false;
    journalOpen = false;
    tapTarget = null;
    player.walking = false;
    player.frame = 0;
  }
  setTimeout(() => {
    const first = prizeListEl.querySelector('button:not([disabled])') || prizeModalEl.querySelector('[data-prize=close]');
    if (!prizeModalEl.hidden && first) first.focus();
  }, 80);
}
function closePrizeModal(toast) {
  if (state !== GameState.PRIZE_MODAL) return;
  prizeModalEl.hidden = true;
  if (prizeModalEl.contains(document.activeElement)) document.activeElement.blur();
  state = GameState.PLAYING;
  prizePage = null;
  if (toast) kitchenToast(toast);
}
function prizeSay(text) {
  prizeSaysEl.textContent = text;
  prizeSaysEl.animate([{ transform: 'scale(0.96)' }, { transform: 'scale(1)' }], { duration: 160, easing: 'ease-out' });
}
function prizeButton(act, html, { cls = 'blue', arg = '', disabled = false } = {}) {
  return `<button type="button" class="${cls}" data-act="${act}" data-arg="${svgEsc(arg)}"${disabled ? ' disabled' : ''}>${html}</button>`;
}
function prizeBackButton() { return prizeButton('bag', '⬅️ Back to your prizes', { cls: 'link' }); }

// ---------- Pick a prize ----------
function openPrizePick(kind) {
  const k = PRIZE_KINDS[kind];
  prizePage = { page: 'pick', kind };
  prizeTitleEl.textContent = '🎁 Prize Room';
  const have = !k.keep && prizes[kind] ? ` (You have ${prizeCountText(kind)} already.)` : '';
  prizeListEl.innerHTML = `<div class="prizeBig">${k.emoji}</div><h3>${k.name}</h3><p class="prizeAbout">${k.about}${have}</p>` +
    (prizes.picks ? prizeButton('take', `🎁 Take it!`, { cls: 'green', arg: kind }) + prizeButton('close', 'Not this one', { cls: 'link' }) : '');
  prizeSay(prizes.picks
    ? `You can pick ${prizes.picks === 1 ? 'one prize' : `${prizes.picks} prizes`}. Do you want this one?`
    : 'You\'ve picked your prize! Beat the Moon again to win another one. 🌙');
  showPrizeModal();
}
function takePrize(kind) {
  if (!prizes.picks) return;
  const k = PRIZE_KINDS[kind];
  prizes.picks--;
  prizes.picked++;
  givePrize(kind);
  recalcInteractiveObjects();   // a keeper leaves its shelf
  closePrizeModal(`🎉 You got the ${k.emoji} ${k.name}! Press ${isTouchDevice() ? 'the 🏆 button' : 'P'} to use your prizes.`);
}

// ---------- Your prize bag ----------
function prizeCountText(kind) {
  const n = prizes[kind];
  return { bubble: `${n} ${n === 1 ? 'bubble' : 'bubbles'}`, orb: `${n} ${n === 1 ? 'friend' : 'friends'} to make`,
    machine: `${n} ${n === 1 ? 'wish' : 'wishes'}`, star: `${n} ${n === 1 ? 'fight' : 'fights'}`,
    key: `${n} ${n === 1 ? 'trip' : 'trips'}`, fireworks: `${n}` }[kind] || `${n}`;
}
function openPrizeBag(said) {
  prizePage = { page: 'bag' };
  prizeTitleEl.textContent = '🏆 Your Prizes';
  const rows = [];
  const row = (kind, status, buttons) => {
    const k = PRIZE_KINDS[kind];
    rows.push(`<div class="prizeRow"><div class="prizeEmoji">${k.emoji}</div><div class="prizeInfo"><b>${k.name}</b>` +
      `<small>${status}</small></div><div class="prizeActs">${buttons}</div></div>`);
  };
  if (prizes.bubbleOn !== null || prizes.bubble) {
    const on = prizes.bubbleOn !== null;
    row('bubble', on ? `On for ${levelLabel(prizes.bubbleOn)}!${prizes.bubble ? ` ${prizeCountText('bubble')} more.` : ''}` : prizeCountText('bubble'),
      on ? '' : prizeButton('bubble', `Use it on ${levelLabel(prizeLevelNow)}`));
  }
  if (prizes.orb) {
    row('orb', `${prizes.orbHeld ? 'You\'re holding it! ' : ''}${prizeCountText('orb')}`,
      prizeButton('orb', prizes.orbHeld ? 'Put it away' : 'Hold it', { cls: prizes.orbHeld ? 'link' : 'blue' }));
  }
  if (prizes.machine) row('machine', prizeCountText('machine'), prizeButton('machine', 'Make a wish'));
  if (prizes.key) row('key', prizeCountText('key'), prizeButton('key', 'Go somewhere'));
  if (prizes.fireworks) row('fireworks', prizeCountText('fireworks'), prizeButton('fireworks', 'Light one!'));
  if (prizes.star) row('star', `+${PRIZE_STAR_STRENGTH} 💪 in your next ${prizeCountText('star')}`, '');
  if (hasPrize('robot')) row('robot', 'It types the door codes in for you.', prizeButton('codes', 'Tell me the codes'));
  if (hasPrize('coins')) row('coins', 'Coins pop up on every map.', '');
  if (hasPrize('sneakers')) row('sneakers', prizes.sneakersOff ? 'In your backpack.' : 'On your feet. Zoom!', prizeButton('sneakers', prizes.sneakersOff ? 'Put them on' : 'Take them off', { cls: 'link' }));
  if (hasPrize('crown')) row('crown', prizes.crownOff ? 'In your backpack.' : 'On your head!', prizeButton('crown', prizes.crownOff ? 'Put it on' : 'Take it off', { cls: 'link' }));
  prizeListEl.innerHTML = rows.join('') || '<p class="prizeAbout">No prizes yet! Beat the whole game to find the Prize Room. 🌙</p>';
  prizeSay(said || (prizes.picks ? `You have ${prizes.picks === 1 ? 'a prize' : `${prizes.picks} prizes`} to pick in the Prize Room! 🎁` : 'What do you want to use?'));
  showPrizeModal();
}

// ---------- The Wish Machine ----------
async function openWishMachine(said) {
  const menu = await wishMachineMenu();
  prizePage = { page: 'machine', menu };
  prizeTitleEl.textContent = '🎰 Wish Machine';
  prizeListEl.innerHTML = menu.map((g, gi) => `<h4>${g.group}</h4><div class="prizeGrid">` +
    g.list.map((e, ei) => prizeButton('wish', `${e.emoji} ${svgEsc(e.name)}`, { arg: `${gi}:${ei}`, disabled: !prizes.machine })).join('') +
    '</div>').join('') + prizeBackButton();
  prizeSay(said || `${prizes.machine ? `You have ${prizeCountText('machine')}.` : 'No wishes left!'} What do you wish for? ✨`);
  showPrizeModal();
}
function wishFor(arg) {
  const [gi, ei] = arg.split(':').map(Number);
  const entry = prizePage.menu[gi] && prizePage.menu[gi].list[ei];
  if (!entry) return;
  const said = makeWish(entry);
  if (said === null) {
    prizeSay(prizes.machine ? 'Your backpack is full! Put something down first. 🎒' : 'No wishes left! 😢');
    return;
  }
  prizeSay(`✨ BLING! The machine made a ${entry.emoji} ${entry.name}! ${said} (${prizeCountText('machine')} left)`);
  if (!prizes.machine) for (const b of prizeListEl.querySelectorAll('[data-act=wish]')) b.disabled = true;
}

// ---------- The Magic Portal Key ----------
async function openPortalKey() {
  const camps = await portalKeyCamps();
  prizePage = { page: 'key' };
  prizeTitleEl.textContent = '🗝️ Magic Portal Key';
  prizeListEl.innerHTML = '<div class="prizeGrid">' + camps.map(c =>
    prizeButton('go', `${levelLabel(c.n)}: ${svgEsc(c.name)}`, { arg: c.path, disabled: c.path === currentMapPath })).join('') + '</div>' + prizeBackButton();
  prizeSay(`Where do you want to go? (${prizeCountText('key')} left)`);
  showPrizeModal();
}

// ---------- The Code Robot's codes ----------
async function openRobotCodes() {
  const locks = await robotLocks();
  prizePage = { page: 'codes' };
  prizeTitleEl.textContent = '🤖 Code Robot';
  prizeListEl.innerHTML = '<div class="prizeCodes">' + locks.map(l =>
    `<div>${l.emoji || '🚪'} ${svgEsc(l.name)} <b>${spacedCode(codeFor(l.id))}</b></div>`).join('') + '</div>' + prizeBackButton();
  prizeSay(locks.length
    ? `Beep boop! Here are the door codes for ${levelLabel(prizeLevelNow)}. They change when you come back, but I'll always type them in for you! 🤖`
    : `Beep boop! No doors need codes on ${levelLabel(prizeLevelNow)}. I'll type them in for you on Levels 4 and 5! 🤖`);
  showPrizeModal();
}

prizeModalEl.addEventListener('click', (e) => {
  if (performance.now() - prizeModalOpenedAt < 300) return;
  if (e.target.closest('[data-prize=close]')) { closePrizeModal(); return; }
  const btn = e.target.closest('[data-act]');
  if (!btn || btn.disabled) return;
  const arg = btn.dataset.arg;
  switch (btn.dataset.act) {
    case 'close': closePrizeModal(); break;
    case 'take': takePrize(arg); break;
    case 'bag': openPrizeBag(); break;
    case 'bubble':
      if (startSuperBubble()) closePrizeModal(`🫧 A Super Bubble pops up all around you! Every boss fight on ${levelLabel(prizes.bubbleOn)} is yours!`);
      break;
    case 'orb':
      prizes.orbHeld = !prizes.orbHeld && prizes.orb > 0;
      writeSave();
      if (prizes.orbHeld) closePrizeModal('🔮 You hold up the Friendship Orb. The next boss you meet will be your friend!');
      else openPrizeBag('You put the orb away. The bosses will fight you again!');
      break;
    case 'machine': openWishMachine(); break;
    case 'wish': wishFor(arg); break;
    case 'key': openPortalKey(); break;
    case 'go':
      closePrizeModal();
      usePortalKey(arg);
      break;
    case 'fireworks':
      if (launchFireworks()) closePrizeModal('🎆 WHEEE... BOOM! BOOM! BOOM! 🎇');
      break;
    case 'codes': openRobotCodes(); break;
    case 'sneakers':
      prizes.sneakersOff = !prizes.sneakersOff;
      writeSave();
      openPrizeBag(prizes.sneakersOff ? 'You take off the Rocket Sneakers.' : '👟 Zoom zoom! The Rocket Sneakers are on.');
      break;
    case 'crown':
      prizes.crownOff = !prizes.crownOff;
      writeSave();
      openPrizeBag(prizes.crownOff ? 'You take off the crown.' : '👑 You put the crown on. All hail the champion!');
      break;
  }
});
prizeModalEl.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') { e.preventDefault(); closePrizeModal(); }
});

// P opens your prize bag (once you have any)
registerPlayingKey(e => {
  if (e.key !== 'p' && e.key !== 'P') return false;
  if (!anyPrizes() && !prizes.open) return false;
  openPrizeBag();
  return true;
});
// The 🏆 badge in the HUD (tap it on a touch screen)
registerHudBadge((x, y) => {
  if (!anyPrizes() || !mapConfig) { prizeHudRect = null; return 0; }
  const text = isTouchDevice() ? '🏆' : '🏆 P';
  ctx.save();
  ctx.font = 'bold 15px "Comic Sans MS", cursive';
  const w = ctx.measureText(text).width + 22;
  ctx.fillStyle = prizes.orbHeld ? 'rgba(173, 20, 87, 0.75)' : 'rgba(0, 0, 0, 0.5)';
  roundRect(x, y, w, 36, 8);
  ctx.fill();
  ctx.fillStyle = '#FFD54F';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x + 11, y + 19);
  ctx.restore();
  prizeHudRect = { x, y, w, h: 36 };
  return w;
});
registerPlayingTap((sx, sy) => {
  const r = prizeHudRect;
  if (!r || sx < r.x || sx > r.x + r.w || sy < r.y || sy > r.y + r.h) return false;
  openPrizeBag();
  return true;
});
onGameEvent('camperChosen', () => { prizeHudRect = null; });
