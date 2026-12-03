// Emberwords — input: pointer drag across tiles + keyboard.
// Click a tile to start, drag (or click) adjacent tiles to extend the path,
// release to keep the word, Enter to submit, Esc to clear.
import { PHASE, pathIsAdjacent, submitWord, clearPath, togglePause, resolveWord } from "./game.js";
import { sfx } from "./audio.js";

export function bindInput(g, refs, hooks) {
  const board = refs.board;
  let dragging = false;

  function tileFromEvent(e) {
    const el = e.target.closest ? e.target.closest(".tile") : null;
    if (!el || !board.contains(el)) return -1;
    return Number(el.dataset.index);
  }

  function tryAdd(index) {
    if (g.phase !== PHASE.PLAY || index < 0) return;
    if (!pathIsAdjacent(g, index)) return;
    g.path.push(index);
    const resolved = resolveWord(g, g.path);
    g.currentWord = resolved || g.path.map(i => g.board.cells[i].letter).join("");
    sfx.pick(g.path.length);
    if (hooks.onPathChange) hooks.onPathChange();
  }

  board.addEventListener("pointerdown", e => {
    if (g.phase !== PHASE.PLAY) return;
    e.preventDefault();
    sfx.unlock();
    const i = tileFromEvent(e);
    if (i < 0) return;
    dragging = true;
    g.path = [];
    tryAdd(i);
    board.setPointerCapture && e.pointerId !== undefined && board.setPointerCapture(e.pointerId);
  });

  board.addEventListener("pointerover", e => {
    if (!dragging) return;
    tryAdd(tileFromEvent(e));
  });

  board.addEventListener("pointerup", () => { dragging = false; });
  board.addEventListener("pointercancel", () => { dragging = false; });
  board.addEventListener("pointerleave", () => { dragging = false; });

  // Keyboard: Enter submits, Esc clears, P pauses, M mutes.
  document.addEventListener("keydown", e => {
    if (e.key === "Enter" && g.phase === PHASE.PLAY) {
      e.preventDefault();
      doSubmit();
    } else if (e.key === "Escape") {
      if (g.phase === PHASE.PLAY) { clearPath(g); if (hooks.onPathChange) hooks.onPathChange(); }
    } else if (e.key === "p" || e.key === "P") {
      if (togglePause(g) && hooks.onPhaseChange) hooks.onPhaseChange();
    } else if (e.key === "m" || e.key === "M") {
      const muted = sfx.toggleMute();
      if (hooks.onMute) hooks.onMute(muted);
    }
  });

  function doSubmit() {
    const before = g.score;
    const res = submitWord(g);
    if (res) {
      sfx.score(res.points);
      if (hooks.onScore) hooks.onScore(res, before);
    } else if (g.lastWord && !g.lastWord.valid) {
      sfx.invalid();
    }
    if (hooks.onPathChange) hooks.onPathChange();
  }

  document.getElementById("btn-submit").addEventListener("click", () => { if (g.phase === PHASE.PLAY) doSubmit(); });
  document.getElementById("btn-clear").addEventListener("click", () => { clearPath(g); if (hooks.onPathChange) hooks.onPathChange(); });
  document.getElementById("btn-pause").addEventListener("click", () => { if (togglePause(g) && hooks.onPhaseChange) hooks.onPhaseChange(); });
  document.getElementById("btn-mute").addEventListener("click", e => {
    const muted = sfx.toggleMute();
    e.currentTarget.textContent = muted ? "🔇" : "🔊";
    if (hooks.onMute) hooks.onMute(muted);
  });
  document.getElementById("btn-play").addEventListener("click", () => { if (hooks.onPlay) hooks.onPlay(); });
  document.getElementById("btn-again").addEventListener("click", () => { if (hooks.onPlay) hooks.onPlay(); });
  document.getElementById("btn-title").addEventListener("click", () => { if (hooks.onTitle) hooks.onTitle(); });
  document.getElementById("btn-resume").addEventListener("click", () => { if (togglePause(g) && hooks.onPhaseChange) hooks.onPhaseChange(); });
  document.getElementById("btn-restart").addEventListener("click", () => { if (hooks.onPlay) hooks.onPlay(); });
  document.getElementById("btn-quit").addEventListener("click", () => { if (hooks.onTitle) hooks.onTitle(); });

  // Draft cards are re-rendered each time; delegate clicks.
  document.getElementById("draft-cards").addEventListener("click", e => {
    const card = e.target.closest(".draft-card");
    if (!card) return;
    if (hooks.onDraftPick) hooks.onDraftPick(card.dataset.id);
  });
}
