// Emberwords — game state: rounds, timer, scoring, combos, ember fuses,
// power-ups, feats, win/lose. No DOM here; render.js draws this state.
import {
  ROUNDS, ROUND_SECONDS, TARGET_SCORE, MIN_WORD_LEN, LENGTH_BONUS_PER_EXTRA,
  COMBO_WINDOW_SECONDS, COMBO_STEP, COMBO_CAP, EMBER_MULTIPLIER, EMBER_FUSE_SECONDS,
  EMBERS_AT_START, EMBER_SPAWN_SECONDS, DOUBLE_WORD_MULTIPLIER, POWER_UPS,
} from "./config.js";
import { newBoard, igniteEmbers, igniteOne, explodeEmber, clearAndRefill, neighbours } from "./board.js";
import { isWord, WORD_COUNT } from "./words.js";
import { mulberry32 } from "./config.js";

export const PHASE = {
  TITLE: "title",
  PLAY: "play",
  DRAFT: "draft",
  WIN: "win",
  OVER: "over",
  PAUSED: "paused",
};

export const FEATS = {
  LONG_WORD: { id: "long", name: "Long Word", desc: "Spell a 7+ letter word", icon: "📏" },
  EMBER_TRIO: { id: "trio", name: "Ember Trio", desc: "Use 3 embers in one word", icon: "🔥" },
  HOT_STREAK: { id: "streak", name: "Hot Streak", desc: "Reach a 5-word combo", icon: "⚡" },
  SHARP: { id: "sharp", name: "Sharp Shooter", desc: "10 words in a single round", icon: "🎯" },
};

export function createGame(seed) {
  const rng = mulberry32(seed >>> 0 || 1);
  return {
    seed: seed >>> 0 || 1,
    rng,
    phase: PHASE.TITLE,
    prevPhase: PHASE.PLAY,
    round: 1,
    timeLeft: ROUND_SECONDS,
    score: 0,
    target: TARGET_SCORE,
    board: newBoard(rng),
    path: [],            // indices of the word being spelled
    currentWord: "",     // display word (wilds resolved)
    lastWord: null,      // { word, points, valid, reason } for feedback
    combo: 0,
    comboTimer: 0,
    lastScoreAt: 0,
    wordsThisRound: 0,
    wordsTotal: 0,
    bestWord: null,      // { word, points }
    embersUsed: 0,
    embersExploded: 0,
    emberSpawnTimer: EMBER_SPAWN_SECONDS,
    powerUps: [],        // owned power-up ids
    draftChoices: [],    // 3 offered between rounds
    doubleWordArmed: false,
    extraTime: 0,
    emberShield: 0,      // explosions absorbed
    feats: { long: false, trio: false, streak: false, sharp: false },
    stats: { wordsFound: 0, embersCooled: 0, explosions: 0, bestCombo: 0 },
    message: "",
    messageKind: "",
    wordLog: [],          // last scored words { word, points }
    tick: 0,             // frame counter for animation
    shake: 0,            // screen-shake timer
    events: [],          // { type, index, at } consumed by render/particles
  };
}

export function startGame(g) {
  g.phase = PHASE.PLAY;
  g.round = 1;
  g.timeLeft = ROUND_SECONDS;
  g.score = 0;
  g.combo = 0;
  g.comboTimer = 0;
  g.wordsThisRound = 0;
  g.wordsTotal = 0;
  g.bestWord = null;
  g.embersUsed = 0;
  g.embersExploded = 0;
  g.powerUps = [];
  g.doubleWordArmed = false;
  g.extraTime = 0;
  g.emberShield = 0;
  g.feats = { long: false, trio: false, streak: false, sharp: false };
  g.stats = { wordsFound: 0, embersCooled: 0, explosions: 0, bestCombo: 0 };
  g.lastWord = null;
  g.wordLog = [];
  g.path = [];
  g.currentWord = "";
  g.emberSpawnTimer = EMBER_SPAWN_SECONDS;
  g.message = "Round 1 — spell words before the embers burn out!";
  g.messageKind = "info";
  igniteEmbers(g.board, g.rng, EMBERS_AT_START);
}

// --- word resolution -------------------------------------------------------

// A path may contain wild ★ tiles. Try every letter for each wild and
// return the first dictionary word that fits, else null.
export function resolveWord(g, path) {
  const letters = path.map(i => g.board.cells[i].letter);
  const wilds = [];
  letters.forEach((L, k) => { if (L === "★") wilds.push(k); });
  if (!wilds.length) {
    const w = letters.join("");
    return isWord(w) ? w : null;
  }
  const alpha = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
  const tryAll = (depth, cur) => {
    if (depth === wilds.length) {
      const w = cur.join("");
      return isWord(w) ? w : null;
    }
    const k = wilds[depth];
    for (const ch of alpha) {
      cur[k] = ch;
      const hit = tryAll(depth + 1, cur);
      if (hit) return hit;
    }
    cur[k] = "★";
    return null;
  };
  return tryAll(0, [...letters]);
}

export function pathIsAdjacent(g, index) {
  if (!g.path.length) return true;
  const last = g.path[g.path.length - 1];
  if (g.path.includes(index)) return false;
  return neighbours(last).includes(index);
}

// --- scoring ---------------------------------------------------------------

export function scoreWord(g, path, word) {
  let base = 0;
  let embers = 0;
  for (let k = 0; k < path.length; k++) {
    const t = g.board.cells[path[k]];
    let v = t.value;
    if (t.kind === "ember") { v = v * EMBER_MULTIPLIER; embers++; }
    base += v;
  }
  const lenBonus = Math.max(0, word.length - MIN_WORD_LEN) * LENGTH_BONUS_PER_EXTRA;
  let points = base + lenBonus;
  const comboMult = 1 + Math.min(g.combo, 10) * COMBO_STEP;
  points = Math.round(points * Math.min(comboMult, COMBO_CAP));
  if (g.doubleWordArmed) {
    points = Math.round(points * DOUBLE_WORD_MULTIPLIER);
    g.doubleWordArmed = false;
    g.powerUps = g.powerUps.filter(p => p !== "double");
  }
  return { points, embers, comboMult: Math.min(comboMult, COMBO_CAP) };
}

// --- submitting ------------------------------------------------------------

export function submitWord(g) {
  if (g.phase !== PHASE.PLAY || g.path.length < MIN_WORD_LEN) {
    if (g.path.length > 0 && g.path.length < MIN_WORD_LEN) {
      g.lastWord = { word: g.path.map(i => g.board.cells[i].letter).join(""), points: 0, valid: false, reason: "Too short — need 3+ letters" };
    }
    g.path = [];
    g.currentWord = "";
    return null;
  }
  const word = resolveWord(g, g.path);
  if (!word) {
    const shown = g.path.map(i => g.board.cells[i].letter).join("");
    g.lastWord = { word: shown, points: 0, valid: false, reason: "Not in the dictionary" };
    g.events.push({ type: "invalid", at: g.tick });
    g.path = [];
    g.currentWord = "";
    return null;
  }
  const { points, embers, comboMult } = scoreWord(g, g.path, word);
  // Cool adjacent embers: using an ember resets the fuses around it.
  let cooled = 0;
  for (const i of g.path) {
    const t = g.board.cells[i];
    if (t.kind === "ember") {
      for (const n of neighbours(i)) {
        const nt = g.board.cells[n];
        if (nt.kind === "ember" && nt.fuse < EMBER_FUSE_SECONDS) { nt.fuse = EMBER_FUSE_SECONDS; cooled++; }
      }
    }
  }
  g.score += points;
  g.combo += 1;
  g.comboTimer = COMBO_WINDOW_SECONDS;
  g.stats.bestCombo = Math.max(g.stats.bestCombo, g.combo);
  g.wordsThisRound += 1;
  g.wordsTotal += 1;
  g.stats.wordsFound += 1;
  g.stats.embersCooled += cooled;
  g.embersUsed += embers;
  if (!g.bestWord || points > g.bestWord.points) g.bestWord = { word, points };
  // Feats
  if (word.length >= 7) g.feats.long = true;
  if (embers >= 3) g.feats.trio = true;
  if (g.combo >= 5) g.feats.streak = true;
  if (g.wordsThisRound >= 10) g.feats.sharp = true;
  g.lastWord = { word, points, valid: true, reason: embers ? `${embers} ember${embers > 1 ? "s" : ""} burned ×2` : (comboMult > 1 ? `Combo ×${comboMult.toFixed(1)}` : "Nice word!"), embers };
  g.wordLog.unshift({ word, points });
  if (g.wordLog.length > 6) g.wordLog.pop();
  g.events.push({ type: "score", word, points, at: g.tick, indices: [...g.path] });
  clearAndRefill(g.board, g.rng, g.path);
  g.path = [];
  g.currentWord = "";
  return { word, points, embers };
}

export function clearPath(g) {
  g.path = [];
  g.currentWord = "";
}

// --- power-ups -------------------------------------------------------------

export function offerDraft(g) {
  const pool = [...POWER_UPS];
  // shuffle
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(g.rng() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  g.draftChoices = pool.slice(0, 3);
  g.phase = PHASE.DRAFT;
}

export function pickPowerUp(g, id) {
  const p = POWER_UPS.find(x => x.id === id);
  if (!p || !g.draftChoices.includes(p)) return false;
  g.powerUps.push(id);
  if (id === "double") g.doubleWordArmed = true;
  if (id === "shield") g.emberShield += 1;
  if (id === "wildrain") {
    // turn 3 random tiles wild
    const spots = [];
    for (let i = 0; i < 36; i++) if (g.board.cells[i].kind !== "ember") spots.push(i);
    for (let n = 0; n < 3 && spots.length; n++) {
      const k = Math.floor(g.rng() * spots.length);
      const i = spots.splice(k, 1)[0];
      g.board.cells[i].kind = "wild";
      g.board.cells[i].letter = "★";
      g.board.cells[i].value = 0;
    }
  }
  if (id === "goldrush") {
    const spots = [];
    for (let i = 0; i < 36; i++) if (g.board.cells[i].kind !== "ember") spots.push(i);
    for (let n = 0; n < 5 && spots.length; n++) {
      const k = Math.floor(g.rng() * spots.length);
      const i = spots.splice(k, 1)[0];
      g.board.cells[i].kind = "gold";
      g.board.cells[i].value = (g.board.cells[i].value || 1) * 2;
    }
  }
  if (id === "coolant") {
    for (const t of g.board.cells) if (t.kind === "ember") t.fuse = EMBER_FUSE_SECONDS;
  }
  g.draftChoices = [];
  g.round += 1;
  g.timeLeft = ROUND_SECONDS + (id === "time" ? 15 : 0);
  g.wordsThisRound = 0;
  g.combo = 0;
  g.comboTimer = 0;
  g.phase = PHASE.PLAY;
  g.message = `Round ${g.round} — ${p.name} ready!`;
  g.messageKind = "info";
  return true;
}

// --- main tick (dt in seconds) ---------------------------------------------

export function tick(g, dt) {
  g.tick += 1;
  if (g.phase !== PHASE.PLAY) return;
  g.timeLeft -= dt;
  if (g.comboTimer > 0) {
    g.comboTimer -= dt;
    if (g.comboTimer <= 0) g.combo = 0;
  }
  if (g.shake > 0) g.shake = Math.max(0, g.shake - dt);
  // ember fuses burn down
  for (let i = 0; i < g.board.cells.length; i++) {
    const t = g.board.cells[i];
    if (t.kind === "ember") {
      t.fuse -= dt;
      if (t.fuse <= 0) {
        if (g.emberShield > 0) {
          g.emberShield -= 1;
          t.fuse = EMBER_FUSE_SECONDS;
          g.events.push({ type: "shield", index: i, at: g.tick });
          g.message = "Ember Shield absorbed an explosion!";
          g.messageKind = "info";
        } else {
          g.stats.explosions += 1;
          g.embersExploded += 1;
          g.events.push({ type: "explode", index: i, at: g.tick });
          g.shake = 0.35;
          explodeEmber(g.board, g.rng, i);
          g.message = "An ember exploded — 9 tiles turned to ash!";
          g.messageKind = "danger";
          // the word in progress is lost with the blast
          g.path = [];
          g.currentWord = "";
        }
      }
    }
  }
  // new embers ignite over time
  g.emberSpawnTimer -= dt;
  if (g.emberSpawnTimer <= 0) {
    g.emberSpawnTimer = EMBER_SPAWN_SECONDS;
    const i = igniteOne(g.board, g.rng);
    if (i >= 0) g.events.push({ type: "ignite", index: i, at: g.tick });
  }
  // round end
  if (g.timeLeft <= 0) {
    g.timeLeft = 0;
    g.path = [];
    g.currentWord = "";
    if (g.round >= ROUNDS) {
      g.phase = g.score >= g.target ? PHASE.WIN : PHASE.OVER;
    } else {
      offerDraft(g);
    }
  }
}

export function togglePause(g) {
  if (g.phase === PHASE.PLAY) { g.prevPhase = PHASE.PLAY; g.phase = PHASE.PAUSED; return true; }
  if (g.phase === PHASE.PAUSED) { g.phase = g.prevPhase; return true; }
  return false;
}

export function wordCount() { return WORD_COUNT; }
