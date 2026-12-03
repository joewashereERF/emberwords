// Emberwords — configuration: every tunable number lives here.
// Grid 6x6, 3 rounds of 60s, target 600 points. Embers are the twist:
// they count down, score double if used, explode if they burn out.
export const GRID = 6;
export const MIN_WORD_LEN = 3;
export const ROUNDS = 3;
export const ROUND_SECONDS = 60;
export const TARGET_SCORE = 600;

// Ember behaviour.
export const EMBERS_AT_START = 4; // embers on the board when a round starts
export const EMBER_SPAWN_SECONDS = 9; // seconds between new ignitions
export const EMBER_FUSE_SECONDS = 12; // seconds an ember lives before it burns out
export const EMBER_MULTIPLIER = 2; // ember letter scores double when used

// Tile kinds.
export const TILE = {
  NORMAL: "normal",
  EMBER: "ember",
  WILD: "wild",
  GOLD: "gold",
};

// Tile spawn chances for new letters falling in.
export const GOLD_CHANCE = 0.04;
export const WILD_CHANCE = 0.02;

// Scoring.
export const LENGTH_BONUS_PER_EXTRA = 4; // extra points per letter past 3
export const COMBO_WINDOW_SECONDS = 8; // seconds between valid words to keep a combo
export const COMBO_STEP = 0.1; // +10% score per combo step
export const COMBO_CAP = 2; // combo multiplier caps at 2x
export const DOUBLE_WORD_MULTIPLIER = 2; // Double Word power-up

// Letter values (Scrabble-like, tuned for a 6x6 board).
export const LETTER_VALUES = {
  A: 1, E: 1, I: 1, O: 1, N: 1, R: 1, S: 1, T: 1, L: 1, U: 1,
  D: 2, G: 2, B: 3, C: 3, M: 3, P: 3, F: 4, H: 4, V: 4, W: 4, Y: 4,
  K: 5, J: 8, X: 8, Q: 10, Z: 10,
};

// Draft power-ups offered between rounds (pick 1 of 3).
// `desc` is the card text; `effect` is the short tag on the card.
export const POWER_UPS = [
  { id: "coolant", name: "Coolant", icon: "❄️", desc: "Cool every burning ember back to a full 12s fuse.", effect: "All fuses reset" },
  { id: "wildrain", name: "Wild Rain", icon: "★", desc: "Three random tiles turn wild — each one counts as any letter.", effect: "+3 wild tiles" },
  { id: "goldrush", name: "Gold Rush", icon: "◆", desc: "Five random tiles turn gold — their letter values double.", effect: "+5 gold tiles" },
  { id: "double", name: "Double Word", icon: "×2", desc: "Your next submitted word scores double points.", effect: "Next word ×2" },
  { id: "time", name: "Extra Time", icon: "+15", desc: "The next round lasts 75 seconds instead of 60.", effect: "+15s next round" },
  { id: "shield", name: "Ember Shield", icon: "🛡️", desc: "Absorbs the next ember explosion — the ember just fizzles out.", effect: "Blocks 1 explosion" },
];

// Small deterministic RNG so a seed always builds the same board.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
