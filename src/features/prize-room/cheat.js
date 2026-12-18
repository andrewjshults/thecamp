// ============================================================
// THE PRIZE ROOM CHEAT CODE — P P P P P, then R R R R R
// ============================================================
// While you're walking around a map, press P five times in a row and then R
// five times in a row: you zoom straight to the Prize Room, with a pick
// waiting (at least one: picks you already had stay). The room isn't opened
// for good: its house in the Moon's Palace still only lands once you beat the
// game for real (prizes.open, prize-room.js).
//
// It listens on the window, like exploration mode's E, so it still hears the
// keys once the first P has opened the prize bag (whose pop-up keeps keys from
// the game). The R's turn your camper (playing.js): the cheat turns it back.
const PRIZE_CHEAT_CODE = 'ppppprrrrr';
let prizeCheatKeys = '';
let prizeCheatTurn = 0;   // your camper's turn at the last P, before the R's

window.addEventListener('keydown', (e) => {
  if (e.repeat || e.metaKey || e.ctrlKey || e.altKey || devMode || !mapConfig) return;
  if (state !== GameState.PLAYING && state !== GameState.PRIZE_MODAL) { prizeCheatKeys = ''; return; }
  if (e.key.length !== 1) return;   // Shift, the arrows and the like don't break the code
  const k = e.key.toLowerCase();
  if (k === 'p') prizeCheatTurn = player.rotation;   // (before any of the R's has turned it)
  prizeCheatKeys = (prizeCheatKeys + k).slice(-PRIZE_CHEAT_CODE.length);
  if (prizeCheatKeys !== PRIZE_CHEAT_CODE) return;
  prizeCheatKeys = '';
  usePrizeCheat();
});
onGameEvent('camperChosen', () => { prizeCheatKeys = ''; });

function usePrizeCheat() {
  player.rotation = prizeCheatTurn;
  closePrizeModal();
  prizes.picks = Math.max(prizes.picks, 1);
  writeSave();
  kitchenToast('🪄✨ Secret code! Off to the Prize Room: pick a prize! ✨🎁');
  if (currentMapPath === PRIZE_ROOM_MAP) recalcInteractiveObjects();
  else switchMap(PRIZE_ROOM_MAP, null);
}
