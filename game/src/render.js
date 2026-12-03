// Emberwords — renderer. Builds the DOM once, then updates it from game
// state every frame. All screens live in the DOM; only one is visible.
import { PHASE, FEATS } from "./game.js";
import { TILE, EMBER_FUSE_SECONDS, POWER_UPS, TARGET_SCORE, ROUND_SECONDS } from "./config.js";
import { WORD_COUNT } from "./words.js";

const KIND_ICON = { normal: "", ember: "🔥", wild: "★", gold: "◆" };

export function buildShell(root) {
  root.innerHTML = `
  <div id="app">
    <!-- ============ TITLE ============ -->
    <section id="screen-title" class="screen">
      <div class="title-bg"></div>
      <div class="title-inner">
        <div class="title-kicker">A WORD GAME THAT BURNS</div>
        <h1 class="title-logo">EMBER<span>WORDS</span></h1>
        <p class="title-tag">Words burn. Use them before they turn to ash.</p>
        <div class="title-cards">
          <div class="tcard">
            <div class="tcard-h">🔤 HOW TO PLAY</div>
            <ol>
              <li>Drag across <b>adjacent tiles</b> to spell words (3+ letters).</li>
              <li>Submit with <b>Enter</b> or the button. <b>Esc</b> clears.</li>
              <li>3 rounds × 60s — reach <b>${TARGET_SCORE} points</b> to win.</li>
              <li>Chained words within 8s build a <b>combo ×2</b>.</li>
            </ol>
          </div>
          <div class="tcard">
            <div class="tcard-h">🔥 THE TWIST — EMBER TILES</div>
            <ol>
              <li>Ember tiles burn on a <b>12s fuse</b>.</li>
              <li>Use one in a word: its letter scores <b>×2</b> and it <b>cools</b> neighbouring embers.</li>
              <li>Let it burn out: it <b>explodes</b>, destroying itself + 8 neighbours.</li>
              <li>New embers ignite every ~9s. Draft a power-up between rounds.</li>
            </ol>
          </div>
          <div class="tcard">
            <div class="tcard-h">💎 TILE TYPES</div>
            <div class="legend-row"><span class="mini-tile">A<sub>1</sub></span> Normal — base points</div>
            <div class="legend-row"><span class="mini-tile ember">E<sub>1</sub></span> Ember — ×2 if used, explodes if it burns out</div>
            <div class="legend-row"><span class="mini-tile wild">★</span> Wild — any letter, 0 pts</div>
            <div class="legend-row"><span class="mini-tile gold">G<sub>2</sub></span> Gold — letter value ×2, no downside</div>
            <div class="legend-row feats-prev">🏆 Feats: Long Word 7+ · Ember Trio · Hot Streak ×5 · Sharp Shooter 10</div>
          </div>
        </div>
        <button id="btn-play" class="btn-big">▶ &nbsp;PLAY — BURN SOME WORDS</button>
        <div class="title-foot"><span id="title-best">Best: —</span><span>${WORD_COUNT.toLocaleString()} words in the dictionary</span><span>3 rounds · 60s each · no network</span></div>
      </div>
    </section>

    <!-- ============ PLAY ============ -->
    <section id="screen-play" class="screen">
      <header class="hud">
        <div class="hud-logo">EMBER<span>WORDS</span></div>
        <div class="hud-rounds" id="hud-rounds"></div>
        <div class="hud-timer"><span id="hud-time">60</span><small>SEC</small></div>
        <div class="hud-score"><span id="hud-score">0</span><small>/ ${TARGET_SCORE} PTS</small></div>
        <div class="hud-target"><div class="target-fill" id="target-fill"></div><span id="target-label">0%</span></div>
        <button id="btn-pause" class="btn-icon" title="Pause (P)">⏸</button>
        <button id="btn-mute" class="btn-icon" title="Mute (M)">🔊</button>
      </header>
      <div class="play-main">
        <aside class="panel panel-left">
          <div class="panel-h">⚡ COMBO</div>
          <div class="combo-big" id="combo-big">×1.0</div>
          <div class="combo-bar"><div id="combo-fill"></div></div>
          <div class="combo-note" id="combo-note">Chain words within 8s</div>
          <div class="panel-h">🎒 POWER-UPS</div>
          <div class="owned" id="owned-ups"><span class="owned-none">None yet — draft between rounds</span></div>
          <div class="panel-h">🏆 FEATS</div>
          <div class="feats" id="feats-list"></div>
          <div class="panel-h">📊 ROUND</div>
          <div class="stat-rows">
            <div><span>Words</span><b id="stat-words">0</b></div>
            <div><span>Best word</span><b id="stat-best">—</b></div>
            <div><span>Embers used</span><b id="stat-embers">0</b></div>
            <div><span>Explosions</span><b id="stat-booms">0</b></div>
          </div>
        </aside>
        <div class="board-col">
          <div class="board-wrap" id="board-wrap">
            <div class="board" id="board"></div>
            <svg class="path-svg" id="path-svg"></svg>
            <div class="fx-layer" id="fx-layer"></div>
          </div>
          <div class="word-bar">
            <div class="current-word" id="current-word"><span class="cw-empty">Spell a word…</span></div>
            <button id="btn-submit" class="btn-word">✓ SUBMIT <small>Enter</small></button>
            <button id="btn-clear" class="btn-word ghost">✕ CLEAR <small>Esc</small></button>
          </div>
          <div class="feedback" id="feedback"></div>
        </div>
        <aside class="panel panel-right">
          <div class="panel-h">📝 LAST WORDS</div>
          <div class="word-log" id="word-log"><span class="log-empty">No words yet — your scored words appear here.</span></div>
          <div class="panel-h">🔥 EMBER WATCH</div>
          <div class="ember-watch" id="ember-watch"><span class="log-empty">No embers burning.</span></div>
          <div class="panel-h">💡 TIP</div>
          <div class="tip" id="tip">Ember letters score ×2 — and using one cools the embers next to it. Long words pay a length bonus.</div>
          <div class="deco">
            <div class="deco-row"><span>🔥</span><span>✦</span><span>★</span><span>◆</span><span>🔥</span><span>✦</span><span>★</span><span>◆</span></div>
            <div class="deco-word">BURN · SPELL · SCORE · REPEAT</div>
          </div>
        </aside>
      </div>
      <div class="message-bar" id="message-bar"></div>
    </section>

    <!-- ============ DRAFT ============ -->
    <section id="screen-draft" class="screen">
      <div class="end-bg" aria-hidden="true"><span>E</span><span>M</span><span>B</span><span>E</span><span>R</span><span>F</span><span>L</span><span>A</span><span>M</span><span>E</span><span>🔥</span><span>B</span><span>U</span><span>R</span><span>N</span><span>★</span><span>A</span><span>S</span><span>H</span><span>◆</span></div>
      <div class="draft-inner">
        <div class="draft-kicker" id="draft-kicker">ROUND 1 COMPLETE</div>
        <h2 class="draft-title">Draft a power-up</h2>
        <p class="draft-sub">Pick one — it lasts for the rest of the game.</p>
        <div class="draft-cards" id="draft-cards"></div>
        <div class="draft-score">Score <b id="draft-score">0</b> / ${TARGET_SCORE} — <span id="draft-next"></span></div>
      </div>
    </section>

    <!-- ============ WIN / OVER ============ -->
    <section id="screen-win" class="screen">
      <div class="end-bg" aria-hidden="true"><span>E</span><span>M</span><span>B</span><span>E</span><span>R</span><span>F</span><span>L</span><span>A</span><span>M</span><span>E</span><span>🔥</span><span>B</span><span>U</span><span>R</span><span>N</span><span>★</span><span>A</span><span>S</span><span>H</span><span>◆</span></div>
      <div class="end-inner">
        <div class="end-kicker" id="end-kicker">🔥 YOU WIN!</div>
        <h2 class="end-title" id="end-title">The fire is yours.</h2>
        <p class="end-sub" id="end-sub"></p>
        <div class="end-stats" id="end-stats"></div>
        <div class="end-feats" id="end-feats"></div>
        <div class="end-words" id="end-words"></div>
        <button id="btn-again" class="btn-big">↻ &nbsp;PLAY AGAIN</button>
        <button id="btn-title" class="btn-word ghost">TITLE SCREEN</button>
      </div>
    </section>

    <!-- ============ PAUSE ============ -->
    <section id="screen-pause" class="screen overlay">
      <div class="pause-box">
        <h2>⏸ PAUSED</h2>
        <p>The embers wait for no one — except now.</p>
        <button id="btn-resume" class="btn-big">▶ RESUME</button>
        <button id="btn-restart" class="btn-word">↻ RESTART</button>
        <button id="btn-quit" class="btn-word ghost">QUIT TO TITLE</button>
      </div>
    </section>
  </div>`;
  return {
    root,
    board: root.querySelector("#board"),
    boardWrap: root.querySelector("#board-wrap"),
    pathSvg: root.querySelector("#path-svg"),
    fxLayer: root.querySelector("#fx-layer"),
  };
}

function tileClass(t) {
  if (t.kind === TILE.EMBER) return "tile ember";
  if (t.kind === TILE.WILD) return "tile wild";
  if (t.kind === TILE.GOLD) return "tile gold";
  return "tile";
}

// Full board rebuild — only when tile ids change (clear/refill/explosion).
let lastSig = "";
export function renderBoard(g, refs) {
  const sig = g.board.cells.map(t => t.id + ":" + t.kind + ":" + t.letter).join("|");
  if (sig === lastSig && refs.board.children.length === 36) return;
  lastSig = sig;
  refs.board.innerHTML = "";
  g.board.cells.forEach((t, i) => {
    const el = document.createElement("div");
    el.className = tileClass(t);
    el.dataset.index = i;
    el.innerHTML = `<span class="tile-letter">${t.letter}</span><span class="tile-value">${t.value > 0 ? t.value : ""}</span><span class="tile-badge">${KIND_ICON[t.kind] || ""}</span><div class="fuse-bar"><i></i></div><span class="path-num"></span>`;
    refs.board.appendChild(el);
  });
}

// Per-frame dynamic updates: fuses, selection, path line, HUD, panels.
export function render(g, refs) {
  const show = id => document.getElementById(id).classList.add("active");
  const hide = id => document.getElementById(id).classList.remove("active");
  ["screen-title", "screen-play", "screen-draft", "screen-win", "screen-pause"].forEach(hide);
  if (g.phase === PHASE.TITLE) show("screen-title");
  else if (g.phase === PHASE.PLAY) show("screen-play");
  else if (g.phase === PHASE.DRAFT) show("screen-draft");
  else if (g.phase === PHASE.WIN || g.phase === PHASE.OVER) show("screen-win");
  else if (g.phase === PHASE.PAUSED) { show("screen-play"); show("screen-pause"); }

  if (g.phase === PHASE.TITLE) {
    const best = Number(localStorage.getItem("emberwords-best") || 0);
    document.getElementById("title-best").textContent = best ? `Best: ${best.toLocaleString()} pts` : "Best: —";
    return;
  }

  if (g.phase === PHASE.DRAFT) {
    document.getElementById("draft-kicker").textContent = `ROUND ${g.round} COMPLETE`;
    document.getElementById("draft-score").textContent = g.score.toLocaleString();
    document.getElementById("draft-next").textContent = g.round < 3 ? `Round ${g.round + 1} of 3 next` : "Final round next";
    const wrap = document.getElementById("draft-cards");
    wrap.innerHTML = g.draftChoices.map(p => `
      <button class="draft-card" data-id="${p.id}">
        <div class="draft-icon">${p.icon}</div>
        <div class="draft-name">${p.name}</div>
        <div class="draft-desc">${p.desc}</div>
        <div class="draft-effect">${p.effect}</div>
      </button>`).join("");
    return;
  }

  if (g.phase === PHASE.WIN || g.phase === PHASE.OVER) {
    const won = g.phase === PHASE.WIN;
    document.getElementById("end-kicker").textContent = won ? "🔥 YOU WIN!" : "⏱ TIME'S UP";
    document.getElementById("end-title").textContent = won ? "The fire is yours." : "So close — the embers win this time.";
    document.getElementById("end-sub").textContent = won
      ? `You reached ${g.score.toLocaleString()} points — target was ${TARGET_SCORE}.`
      : `You scored ${g.score.toLocaleString()} of ${TARGET_SCORE} needed. One more round of practice?`;
    const feats = Object.entries(FEATS).filter(([, f]) => g.feats[f.id]);
    document.getElementById("end-stats").innerHTML = [
      ["Final score", g.score.toLocaleString()],
      ["Words found", g.stats.wordsFound],
      ["Best word", g.bestWord ? `${g.bestWord.word} (+${g.bestWord.points})` : "—"],
      ["Best combo", "×" + g.stats.bestCombo],
      ["Embers used", g.embersUsed],
      ["Embers cooled", g.stats.embersCooled],
      ["Explosions", g.stats.explosions],
      ["Target", TARGET_SCORE.toLocaleString()],
    ].map(([k, v]) => `<div class="end-stat"><span>${k}</span><b>${v}</b></div>`).join("");
    document.getElementById("end-feats").innerHTML = feats.length
      ? feats.map(([k, f]) => `<span class="feat-chip earned">${f.icon} ${f.name}</span>`).join("")
      : `<span class="feat-chip">No feats this run — try for a 7-letter word!</span>`;
    // Words of the run, as chips (fills the end screen, proves the game).
    const wordsRow = document.getElementById("end-words");
    if (wordsRow) {
      wordsRow.innerHTML = g.wordLog.length
        ? `<div class="end-words-h">WORDS OF THE RUN</div>` + g.wordLog.map(w => `<span class="word-chip">${w.word} <b>+${w.points}</b></span>`).join("")
        : "";
    }
    return;
  }

  // ---- PLAY / PAUSED ----
  renderBoard(g, refs);
  const tiles = refs.board.children;
  for (let i = 0; i < 36; i++) {
    const t = g.board.cells[i];
    const el = tiles[i];
    if (!el) continue;
    const selIdx = g.path.indexOf(i);
    el.classList.toggle("selected", selIdx >= 0);
    el.querySelector(".path-num").textContent = selIdx >= 0 ? selIdx + 1 : "";
    const bar = el.querySelector(".fuse-bar");
    if (t.kind === TILE.EMBER) {
      const pct = Math.max(0, t.fuse / EMBER_FUSE_SECONDS);
      bar.style.display = "block";
      bar.firstChild.style.width = (pct * 100).toFixed(1) + "%";
      bar.firstChild.style.background = pct < 0.25
        ? "linear-gradient(90deg,#ff2d1a,#ff7b2f)"
        : "linear-gradient(90deg,#ff7b2f,#ffd166)";
      el.classList.toggle("critical", t.fuse < 3);
    } else {
      bar.style.display = "none";
      el.classList.remove("critical");
    }
  }
  // path line
  const svg = refs.pathSvg;
  if (g.path.length >= 2) {
    const wrapRect = refs.boardWrap.getBoundingClientRect();
    const pts = g.path.map(i => {
      const r = tiles[i].getBoundingClientRect();
      return `${r.left - wrapRect.left + r.width / 2},${r.top - wrapRect.top + r.height / 2}`;
    }).join(" ");
    svg.innerHTML = `<polyline points="${pts}" />`;
  } else {
    svg.innerHTML = "";
  }
  // HUD
  document.getElementById("hud-time").textContent = Math.ceil(g.timeLeft);
  document.getElementById("hud-time").parentElement.classList.toggle("low", g.timeLeft <= 10);
  document.getElementById("hud-score").textContent = g.score.toLocaleString();
  const pct = Math.min(100, Math.round(g.score / TARGET_SCORE * 100));
  document.getElementById("target-fill").style.width = pct + "%";
  document.getElementById("target-label").textContent = pct + "%";
  document.getElementById("hud-rounds").innerHTML = [1, 2, 3].map(r =>
    `<span class="round-dot${r === g.round ? " now" : ""}${r < g.round ? " done" : ""}">R${r}</span>`).join("");
  const comboMult = 1 + Math.min(g.combo, 10) * 0.1;
  document.getElementById("combo-big").textContent = "×" + Math.min(comboMult, 2).toFixed(1);
  document.getElementById("combo-fill").style.width = (g.comboTimer / 8 * 100) + "%";
  document.getElementById("combo-note").textContent = g.combo > 0 ? `${g.combo} in a row — keep going!` : "Chain words within 8s";
  // owned power-ups
  document.getElementById("owned-ups").innerHTML = g.powerUps.length
    ? g.powerUps.map(id => { const p = POWER_UPS.find(x => x.id === id); return `<span class="owned-chip" title="${p.desc}">${p.icon} ${p.name}</span>`; }).join("")
    : `<span class="owned-none">None yet — draft between rounds</span>`;
  // feats
  document.getElementById("feats-list").innerHTML = Object.entries(FEATS).map(([, f]) =>
    `<div class="feat${g.feats[f.id] ? " earned" : ""}" title="${f.desc}">${f.icon}<span>${f.name}</span></div>`).join("");
  // round stats
  document.getElementById("stat-words").textContent = g.wordsThisRound;
  document.getElementById("stat-best").textContent = g.bestWord ? `${g.bestWord.word} +${g.bestWord.points}` : "—";
  document.getElementById("stat-embers").textContent = g.embersUsed;
  document.getElementById("stat-booms").textContent = g.stats.explosions;
  // current word
  const cw = document.getElementById("current-word");
  if (g.currentWord) {
    cw.innerHTML = g.currentWord.split("").map((ch, k) => {
      const idx = g.path[k];
      const t = idx !== undefined ? g.board.cells[idx] : null;
      const cls = t && t.kind === "ember" ? "cw-ember" : t && t.kind === "wild" ? "cw-wild" : t && t.kind === "gold" ? "cw-gold" : "";
      return `<span class="${cls}">${ch}</span>`;
    }).join("") + `<span class="cw-len">${g.currentWord.length} letters</span>`;
  } else {
    cw.innerHTML = `<span class="cw-empty">Spell a word…</span>`;
  }
  // feedback
  const fb = document.getElementById("feedback");
  if (g.lastWord) {
    fb.className = "feedback " + (g.lastWord.valid ? "good" : "bad");
    fb.textContent = g.lastWord.valid
      ? `✓ ${g.lastWord.word}  +${g.lastWord.points} — ${g.lastWord.reason}`
      : `✕ ${g.lastWord.word} — ${g.lastWord.reason}`;
  } else {
    fb.className = "feedback";
    fb.textContent = "";
  }
  // message bar
  const mb = document.getElementById("message-bar");
  mb.textContent = g.message || "";
  mb.className = "message-bar " + (g.messageKind || "");
  // word log
  document.getElementById("word-log").innerHTML = g.wordLog.length
    ? g.wordLog.map(w => `<div class="log-row"><span>${w.word}</span><b>+${w.points}</b></div>`).join("")
    : `<span class="log-empty">No words yet — your scored words appear here.</span>`;
  // ember watch
  const burning = g.board.cells.map((t, i) => ({ t, i })).filter(x => x.t.kind === TILE.EMBER)
    .sort((a, b) => a.t.fuse - b.t.fuse).slice(0, 4);
  document.getElementById("ember-watch").innerHTML = burning.length
    ? burning.map(({ t, i }) => {
        const r = Math.floor(i / 6) + 1, c = (i % 6) + 1;
        const s = Math.max(0, t.fuse).toFixed(0);
        return `<div class="ember-row${t.fuse < 3 ? " crit" : ""}"><span>🔥 ${t.letter} @ R${r}C${c}</span><b>${s}s</b></div>`;
      }).join("")
    : `<span class="log-empty">No embers burning.</span>`;
}
