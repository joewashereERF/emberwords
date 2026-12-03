// Emberwords — board: 6x6 letter grid, tile types, ember ignition,
// gravity refill. Pure state, no DOM here.
import { LETTER_VALUES, TILE, EMBER_FUSE_SECONDS, WILD_CHANCE, GOLD_CHANCE } from "./config.js";

export function randomLetter(rng) {
  // Weighted letter bag: common letters appear more often, so the board
  // almost always holds a playable word.
  const bag = "EEEEEEEEAAAAAAIIIIOOOONNNNRRRRTTTTLLLLSSSSUUUUDDDDGGGBBCCMMPPFFHHVVWWYYKJXQZ";
  return bag[Math.floor(rng() * bag.length)];
}

export function makeTile(rng, kind) {
  const letter = randomLetter(rng);
  const t = { letter, kind: kind || TILE.NORMAL, value: LETTER_VALUES[letter] || 1, fuse: 0, id: 0 };
  if (t.kind === TILE.WILD) { t.letter = "★"; t.value = 0; }
  if (t.kind === TILE.GOLD) { t.value = t.value * 2; }
  return t;
}

export function rollKind(rng) {
  const r = rng();
  if (r < WILD_CHANCE) return TILE.WILD;
  if (r < WILD_CHANCE + GOLD_CHANCE) return TILE.GOLD;
  return TILE.NORMAL;
}

export function newBoard(rng) {
  const cells = [];
  let id = 1;
  for (let r = 0; r < 6; r++) {
    for (let c = 0; c < 6; c++) {
      const t = makeTile(rng, rollKind(rng));
      t.id = id++;
      cells.push(t);
    }
  }
  return { cells, nextId: id };
}

// Light `count` random tiles as embers. Never two embers adjacent at start
// (so one explosion cannot chain-wipe the opening board).
export function igniteEmbers(board, rng, count) {
  const spots = [];
  for (let i = 0; i < board.cells.length; i++) {
    const t = board.cells[i];
    if (t.kind !== TILE.EMBER) spots.push(i);
  }
  // shuffle
  for (let i = spots.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [spots[i], spots[j]] = [spots[j], spots[i]];
  }
  let lit = 0;
  const chosen = new Set();
  for (const i of spots) {
    if (lit >= count) break;
    const r = Math.floor(i / 6), c = i % 6;
    let near = false;
    for (const j of chosen) {
      const r2 = Math.floor(j / 6), c2 = j % 6;
      if (Math.abs(r - r2) <= 1 && Math.abs(c - c2) <= 1) { near = true; break; }
    }
    if (near) continue;
    board.cells[i].kind = TILE.EMBER;
    board.cells[i].fuse = EMBER_FUSE_SECONDS;
    chosen.add(i);
    lit++;
  }
  return lit;
}

// One random non-ember tile catches fire.
export function igniteOne(board, rng) {
  const spots = [];
  for (let i = 0; i < board.cells.length; i++) {
    if (board.cells[i].kind !== TILE.EMBER) spots.push(i);
  }
  if (!spots.length) return -1;
  const i = spots[Math.floor(rng() * spots.length)];
  board.cells[i].kind = TILE.EMBER;
  board.cells[i].fuse = EMBER_FUSE_SECONDS;
  return i;
}

// Neighbours of a cell index (8 directions, in-bounds only).
export function neighbours(i) {
  const r = Math.floor(i / 6), c = i % 6;
  const out = [];
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      if (!dr && !dc) continue;
      const nr = r + dr, nc = c + dc;
      if (nr >= 0 && nr < 6 && nc >= 0 && nc < 6) out.push(nr * 6 + nc);
    }
  }
  return out;
}

// Remove the tiles at `indices`, then drop the tiles above down and refill
// the top with fresh tiles. Returns the list of removed indices.
export function clearAndRefill(board, rng, indices) {
  const removed = new Set(indices);
  for (let c = 0; c < 6; c++) {
    const kept = [];
    for (let r = 5; r >= 0; r--) {
      const t = board.cells[r * 6 + c];
      if (!removed.has(r * 6 + c)) kept.push(t);
    }
    let r = 5;
    for (const t of kept) { board.cells[r * 6 + c] = t; r--; }
    while (r >= 0) {
      const t = makeTile(rng, rollKind(rng));
      t.id = board.nextId++;
      board.cells[r * 6 + c] = t;
      r--;
    }
  }
  return [...removed];
}

// An ember whose fuse hit zero explodes: it and all 8 neighbours turn to
// ash and are replaced by fresh falling tiles. Returns removed indices.
export function explodeEmber(board, rng, index) {
  const gone = [index, ...neighbours(index)];
  return clearAndRefill(board, rng, gone);
}
