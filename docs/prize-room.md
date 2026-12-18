# The Prize Room

Code: `src/features/prize-room/` (`prizes.js` the prizes and what each one
does; `prize-room.js` beating the game, the house in the Moon's Palace and the
shelves; `pouch.js` the pop-up for picking a prize and your prize bag;
`cheat.js` the cheat code),
`src/world/props/prize-room.js` (the shelves and stands).
Map: `assets/prize_room.json`, from Louisa's drawings: a little house with a
pointy roof, a door with a heart for a knob, and "prize room" written on it,
coming down out of the sky; inside, shelves of prizes, a big bubble and a
machine on the floor, each with a tag.

## Beating the game

The Level 6 portal in the Moon's Palace is gone. In its place (the hotspot
`prize_room`, with `"prizeRoomDoor": true`), the Prize Room appears once you
beat the game **for real**, with no skipping levels in exploration mode:

- every passage opened by a win: each lower boss beaten at its top level
  (the Blob at 5, Mega Mallow at 10, the Brick at 15, the Slime Brick at 20)
- and the Moon beaten 5 times (`MOON_WINS_TO_BEAT_GAME`: its 5th win is at its
  top level, 25)

`prizeRoomEarned()` reads this from the win counters (`bossWins > 5`,
`mallowWins > 4`, `brickWins > 4`, `slimeWins > 4`, `moonWins >= 5`): you can
only fight a boss at its top level after beating it at every level below, and
you can't fight at all in exploration mode. So a camper who explored up to a
camp and only fought there doesn't count.

The first time (the Moon fight's `fightOver`), the room appears with one pick
in it, and the win screen says so. Every Moon win after that is another pick
(`prizes.picks`; unused ones wait for you), unless the Friendship Orb or the
Super Bubble won it for you. A Moon win before that says how many more wins
it takes (or, with a passage skipped, that something waits for campers who
beat every boss at its toughest level). An older save that already beat the
game gets the room and one pick when it loads (`playStart`).

Until then the palace's door hotspot is left out (`registerHotspotShown` in
`src/core/hooks.js`, used by `recalcInteractiveObjects`). The first time you
see it, the house floats down out of the sky in a cloud of sparkles
(`drawPrizeHouse`, `prizes.seen`), as in the drawing.

## The cheat code

While you're walking around a map, press **P five times, then R five times**
(`PRIZE_CHEAT_CODE`, `cheat.js`): you go straight to the Prize Room with a
pick waiting (`prizes.picks` raised to at least 1; picks you had stay). It
doesn't open the room for good (`prizes.open`): the house in the palace still
needs a real win. The listener is on the window, like exploration mode's E,
so it still hears the keys after the first P opens the prize bag (it closes
the bag), and it turns your camper back after the R's (R turns it).
Held-down keys don't count; Shift, the arrows and other non-letter keys don't
break the code.

## Picking a prize

Each prize is a hotspot with `"prize": "<kind>"` (a key of `PRIZE_KINDS` in
`prizes.js`). The game draws the prize in it, sitting on its shelf, with a tag
under it: "KEEP IT!" or how many you get ("× 5"). A banner at the top of the
room says how many picks you have. Space at a prize opens `#prizeModal` (state
`PRIZE_MODAL`): what it is, and **Take it!** if you have a pick.

Prizes you keep for good (`keep: true`) leave the shelf once you take them.
The others get used up, so they stay on the shelf, and taking one again gives
you `gives` more.

| Prize | Where | You get | What it does |
|---|---|---|---|
| 🤖 Code Robot | top shelf | keep | Types the code into every keypad for you as it opens, and lists the door codes of the level you're on (from its code keepers' `locks`: the codes change each time you come to a level) |
| 👑 Champion Crown | top shelf | keep | A crown on your head, on every map (take it off and on in the bag) |
| 🪙 Coin Cloud | top shelf | keep | `PRIZE_COINS_PER_MAP` (3) $10 coins pop up on each map you visit; walk over one to pick it up (into the backpack, or the bank if it's full). New ones come `PRIZE_COINS_BACK_MS` (90 s) after you've picked them all. Never in the lava, the slime pit or the poison moat |
| 🔮 Friendship Orb | middle shelf | 5 | Hold it (in the bag) and the next boss fight ends before it starts: the boss is your friend ("NEW FRIEND! 💖"). It counts as a win (its coin, its next level) and opens the way to the next level (`ORB_OPENS`). The bosses on that map stay friendly until you leave it |
| 🌟 Strength Star | middle shelf | 5 | +`PRIZE_STAR_STRENGTH` (6) 💪 in each of your next 5 boss fights (used up by itself) |
| 🗝️ Magic Portal Key | middle shelf | 10 | Zoom to any camp's main map from anywhere (`portalKeyCamps`) |
| 👟 Rocket Sneakers | bottom shelf | keep | × `PRIZE_SNEAKER_SPEED` (1.6) walking speed (`registerPlayerSpeed`); take them off and on in the bag |
| 🎆 Fireworks | bottom shelf | 10 | A firework show over the camp |
| 🫧 Super Bubble | floor, left | 1 | Turn it on and nothing can hit you, and every swing of yours lands, in every boss fight on the level you're on (`prizes.bubbleOn`), until you leave that level (it pops). Against the Moon it also stops the freeze |
| 🎰 Wish Machine | floor, middle | 100 | Makes anything in the game but the prizes: every item at a hotspot on any map (grouped by level, not coins), and every sword, armor, shield and fight charm. One wish each; a wish that can't happen (a full backpack) isn't used up |

Louisa thought up the Code Robot, the Super Bubble, the Friendship Orb, the
Wish Machine and the Coin Cloud; the rest fill out the shelves.

## Your prize bag

Press **P** (or tap the 🏆 badge in the map HUD, `registerHudBadge`) to open
the bag: every prize you have, with a button for the ones you use (turn on the
bubble, hold the orb, make a wish, go somewhere, light a firework, see the
codes, the sneakers and crown on or off). The badge turns pink while you hold
the orb.

## In a fight

The prizes' `fightStart` listener (`prizes.js`) runs before the fight charms'
(`charms.js` loads later):

- **Orb**: sets `fight.friend`, finishes the fight as a win straight away
  (like having no sword finishes it as a loss), and its `fightOver` listener
  sets `res.title` ("NEW FRIEND! 💖", drawn instead of "YOU WIN!"), opens the
  next level and makes the map's bosses friendly (`registerFoesFriendly`:
  each boss's `hunting` and `engage...` check `foesFriendly()`). The charms
  skip a fight that's already over, so none are used up.
- **Super Bubble**: sets `fight.superBubble`. Its hit guard
  (`registerPlayerHitGuard`) stops every hit, and `registerPlayerSureHit`
  makes `resolveHit` skip the boss's block, dodge and CLANG for your swings.
  Drawn as a rainbow bubble round you, in the fight and on the map.
- **Strength Star**: +6 💪 and max 💪, one used per fight.

## Saved

Everything is one saved value per camper, `prizes` (`freshPrizes()`): `open`,
`seen`, `picks`, `picked`, `kept` (the keep prizes), how many of each
used-up prize are left, `bubbleOn` (the level, or null), `orbHeld`,
`sneakersOff`, `crownOff`. The Coin Cloud's coins aren't saved.

## Testing

`prizeRoom()` in `tests/smoke.js`: no room after 4 Moon wins, the room and one
pick after the 5th, the house and the room, taking the Code Robot (it leaves
the shelf; no picks left after), the bag, a wish, the codes, the portal key,
picking up a coin, the robot typing a code, a Super Bubble fight (the boss
scores nothing), the bubble popping on another level, the orb on the Blob
(the cave opens, the Blob is friendly), the cheat code, and no pick for a Moon win with the
orb.
