// Floodlight Five — the hand-in program for the
// best-soccer-game-20261207-1600 bounty (Node 22, standard library only).
//
// It stages this repository into the output directory and asks the
// kit's library to build the dossier from the staged files:
//
//   1. copy game/ (the playable static game) into the output,
//   2. copy screenshots/ (four real renders of the game) beside it,
//   3. write /output/dossier.json with buildDossier from
//      vendor/makefun-game.ts (the kit's copy, unchanged),
//   4. print a short summary, or every refusal with its fix, and
//      exit non-zero when the dossier is refused.
//
// Local run:  mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// The grader runs this program twice and requires identical bytes both
// times, so nothing here reads the clock or the network: the staging
// is a plain copy and the dossier bytes come only from buildDossier.

import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildDossier,
  DOSSIER_MAX_BYTES,
  DOSSIER_MAX_IMAGES,
  DossierError,
  type DossierCaps,
} from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's caps, from the kit's gate: the text cap shapes the
// dossier bytes; the others refuse an entry the scorer would refuse
// (more than 4 screenshots, one over 256 KiB, game/ over 993 files or
// 48 MiB, a game path over 1000 bytes).
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function listShots(dir: string): string[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((name) => !name.startsWith('.'))
    .filter((name) => statSync(join(dir, name)).isFile())
    .sort();
}

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

try {
  const dossier = buildDossier(out, caps);
  writeFileSync(join(out, 'dossier.json'), dossier);
} catch (err) {
  if (err instanceof DossierError) {
    console.error(`dossier refused: ${err.message}`);
    process.exit(1);
  }
  throw err;
}

const shots = listShots(join(out, 'screenshots'));
const gameFiles = readdirSync(join(out, 'game'));
console.log(
  `Floodlight Five handed in: game/ (${gameFiles.length} top-level entries), ` +
  `${shots.length} screenshot(s) (${shots.join(', ')}), dossier.json written.`,
);
console.log(`Dossier caps: text ${caps.text_max_bytes} B, screenshots at most ${DOSSIER_MAX_IMAGES} x ${DOSSIER_MAX_BYTES} B.`);
