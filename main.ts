// EMBERWORDS — make.fun entry program (Node 22, standard library only).
//
// What this program does, in three steps:
//   1. Make the output directory (never empty or remove it — the grader
//      mounts it, so deleting it fails).
//   2. Copy the finished game (game/) and its screenshots (screenshots/)
//      from beside this file into the output directory.
//   3. Ask the vendored make.fun library to summarise the output into
//      dossier.json, the summary the judge reads.
//
// The game itself is plain static files: index.html, style.css and the ES
// modules under src/. No libraries, no network requests, no build step.
// Run locally with:  mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';
import type { DossierCaps } from './vendor/makefun-game.ts';

// The scorer's own caps, so a local run refuses exactly what the gate
// would refuse: at most 4 screenshots of 256 KiB, at most 993 game files
// of 48 MiB in all, paths under 1000 bytes, index.html under 1 MiB.
const CAPS: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function copyTree(srcDir: string, destDir: string): void {
  cpSync(srcDir, destDir, { recursive: true });
}

function main(): void {
  const here = fileURLToPath(new URL('.', import.meta.url));
  const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

  // Step 1 — create only; the grader owns this directory.
  mkdirSync(outDir, { recursive: true });

  // Step 2 — the game, then its screenshots if they exist yet.
  copyTree(join(here, 'game'), join(outDir, 'game'));
  const shots = join(here, 'screenshots');
  if (existsSync(shots)) copyTree(shots, join(outDir, 'screenshots'));

  // Step 3 — the dossier. A cap breach aborts with a clear message
  // instead of writing a dossier the gate would reject.
  try {
    const dossier = buildDossier(outDir, CAPS);
    writeFileSync(join(outDir, 'dossier.json'), dossier);
  } catch (err) {
    if (err instanceof DossierError) {
      console.error('main.ts: no dossier.json written: ' + err.message);
      process.exitCode = 1;
      return;
    }
    throw err;
  }
}

main();
