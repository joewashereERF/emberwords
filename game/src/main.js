// Emberwords — entry point. Builds the shell, wires input, runs the loop.
// URL params (for screenshots + deep links, all optional):
//   ?screen=title|play|draft|win|over   which screen to show
//   ?seed=N                             board seed (deterministic boards)
//   ?select=i,j,k                       pre-select these tile indices
//   ?word=FLAME                         force these letters onto the selection
//   ?demo=twist|win|over                stage a lively mid-game / end state
import { createGame, startGame, tick, PHASE, pickPowerUp, offerDraft } from "./game.js";
import { buildShell, render } from "./render.js";
import { bindInput } from "./input.js";
import { burst, floatText, ring } from "./particles.js";
import { sfx } from "./audio.js";
import { TILE, EMBER_FUSE_SECONDS } from "./config.js";

const params = new URLSearchParams(location.search);
const DEMO = params.has("screen") || params.has("demo");
const seed = Number(params.get("seed") || (Date.now() % 2147483647));

const g = createGame(seed);
const refs = buildShell(document.getElementById("root"));
let lastPhase = g.phase;
let lastEventAt = -1;

function tileCenter(i) {
  const el = refs.board.children[i];
  const wrap = refs.boardWrap.getBoundingClientRect();
  if (!el) return { x: 100, y: 100 };
  const r = el.getBoundingClientRect();
  return { x: r.left - wrap.left + r.width / 2, y: r.top - wrap.top + r.height / 2 };
}

function drainEvents() {
  for (const ev of g.events) {
    if (ev.at <= lastEventAt) continue;
    lastEventAt = ev.at;
    if (ev.type === "score" && ev.indices && ev.indices.length) {
      const c = tileCenter(ev.indices[ev.indices.length - 1]);
      burst(refs.fxLayer, c.x, c.y, 16);
      floatText(refs.fxLayer, c.x, c.y - 30, "+" + ev.points, "ft-score");
    } else if (ev.type === "explode") {
      const c = tileCenter(ev.index);
      ring(refs.fxLayer, c.x, c.y, true);
      burst(refs.fxLayer, c.x, c.y, 26, "#ff5a3c");
      sfx.explode();
    } else if (ev.type === "ignite") {
      const c = tileCenter(ev.index);
      ring(refs.fxLayer, c.x, c.y, false);
      sfx.ignite();
    } else if (ev.type === "shield") {
      sfx.chime();
    }
  }
}

function onPhaseChange() {
  if (g.phase === PHASE.WIN) { sfx.win(); saveBest(); }
  if (g.phase === PHASE.OVER) { sfx.lose(); saveBest(); }
}

function saveBest() {
  try {
    const best = Number(localStorage.getItem("emberwords-best") || 0);
    if (g.score > best) localStorage.setItem("emberwords-best", String(g.score));
  } catch (_) { /* storage unavailable — ignore */ }
}

bindInput(g, refs, {
  onPlay() {
    sfx.unlock();
    sfx.chime();
    const fresh = createGame((Date.now() % 2147483647) || 7);
    // keep the same object identity for the loop: copy fresh state over
    Object.assign(g, fresh);
    startGame(g);
    lastPhase = g.phase;
    lastEventAt = -1;
  },
  onTitle() {
    g.phase = PHASE.TITLE;
    g.message = "";
  },
  onDraftPick(id) {
    if (pickPowerUp(g, id)) { sfx.chime(); onPhaseChange(); }
  },
  onPhaseChange,
  onScore() { /* particles handled by drainEvents */ },
  onPathChange() { /* render picks it up next frame */ },
  onMute() { /* button label handled in input.js */ },
});

// --- screenshot / demo staging ---------------------------------------------
// Deterministic states so the 4 screenshots each prove a different system.
function stageDemo() {
  const screen = params.get("screen") || "title";
  const demo = params.get("demo") || "";
  startGame(g);
  // A lively mid-game baseline for play screenshots.
  if (screen === "play" || demo === "twist") {
    g.score = 342;
    g.combo = 3;
    g.comboTimer = 5.2;
    g.timeLeft = 32;
    g.wordsThisRound = 6;
    g.wordsTotal = 6;
    g.stats.wordsFound = 6;
    g.stats.bestCombo = 3;
    g.bestWord = { word: "FLAME", points: 124 };
    g.embersUsed = 2;
    g.wordLog = [
      { word: "FLAME", points: 124 },
      { word: "BURN", points: 86 },
      { word: "ASH", points: 42 },
      { word: "GLOW", points: 64 },
      { word: "FIRE", points: 58 },
    ];
    g.feats.long = true;
    g.powerUps = ["coolant"];
    g.message = "Nice — FLAME +124! Keep the combo alive.";
    g.messageKind = "good";
  }
  // Force the selection + letters (a real word being spelled).
  const select = (params.get("select") || "").split(",").filter(s => s !== "").map(Number);
  const word = (params.get("word") || "").toUpperCase();
  if (select.length) {
    g.path = select.slice(0, word.length || select.length);
    for (let k = 0; k < g.path.length; k++) {
      const t = g.board.cells[g.path[k]];
      if (!t) continue;
      if (word[k]) { t.letter = word[k]; t.kind = TILE.NORMAL; t.value = { A: 1, B: 3, C: 3, D: 2, E: 1, F: 4, G: 2, H: 4, I: 1, J: 8, K: 5, L: 1, M: 3, N: 1, O: 1, P: 3, Q: 10, R: 1, S: 1, T: 1, U: 1, V: 4, W: 4, X: 8, Y: 4, Z: 10 }[word[k]] || 1; }
    }
    g.currentWord = word || g.path.map(i => g.board.cells[i].letter).join("");
    g.lastWord = { word: word || "FLAME", points: 124, valid: true, reason: "1 ember burned ×2" };
  }
  if (demo === "twist" && g.path.length >= 3) {
    // The middle tile of the word is an ember about to blow.
    const mid = g.path[2];
    const t = g.board.cells[mid];
    t.kind = TILE.EMBER;
    t.fuse = 1.8;
    g.message = "⚠ An ember is about to blow — use it or lose 9 tiles!";
    g.messageKind = "danger";
    // One more ember burning elsewhere, for the Ember Watch panel.
    for (let i = 0; i < 36; i++) {
      if (g.board.cells[i].kind !== TILE.EMBER && !g.path.includes(i)) {
        g.board.cells[i].kind = TILE.EMBER;
        g.board.cells[i].fuse = 6.5;
        break;
      }
    }
  }
  if (screen === "draft" || demo === "draft") {
    g.score = 410;
    g.round = 1;
    offerDraft(g);
  }
  if (screen === "win" || demo === "win") {
    g.score = 648;
    g.phase = PHASE.WIN;
    g.stats.wordsFound = 21;
    g.stats.bestCombo = 5;
    g.stats.embersCooled = 7;
    g.stats.explosions = 2;
    g.embersUsed = 6;
    g.bestWord = { word: "EMBER", points: 156 };
    g.wordLog = [
      { word: "EMBER", points: 156 },
      { word: "FLAME", points: 124 },
      { word: "BURN", points: 86 },
      { word: "GLOW", points: 64 },
      { word: "FIRE", points: 58 },
      { word: "ASH", points: 42 },
    ];
    g.feats = { long: true, trio: true, streak: true, sharp: true };
  }
  if (screen === "over" || demo === "over") {
    g.score = 410;
    g.phase = PHASE.OVER;
    g.stats.wordsFound = 14;
    g.stats.bestCombo = 3;
    g.bestWord = { word: "FLAME", points: 124 };
    g.feats = { long: true, trio: false, streak: false, sharp: false };
  }
  if (screen === "title") {
    g.phase = PHASE.TITLE;
    try { localStorage.setItem("emberwords-best", "648"); } catch (_) {}
  }
}

if (DEMO) stageDemo();

// --- main loop ---------------------------------------------------------------
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!DEMO) {
    tick(g, dt);
    drainEvents();
    if (g.phase !== lastPhase) { onPhaseChange(); lastPhase = g.phase; }
  } else {
    render(g, refs);
    requestAnimationFrame(frame);
    return;
  }
  // screen shake while an explosion rings
  const app = document.getElementById("app");
  if (app) {
    if (g.shake > 0) {
      const m = 6 * g.shake;
      app.style.transform = `translate(${(Math.random() - 0.5) * m}px, ${(Math.random() - 0.5) * m}px)`;
    } else {
      app.style.transform = "";
    }
  }
  render(g, refs);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
