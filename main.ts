// Hammer & House hand-in program (Node 22, standard library only).
//
// The game itself is the static site under game/ — open game/index.html from
// any static server and it plays offline: a four-end curling match against an
// AI skip, drawn top-down on canvas with synthesized sound. This program is
// only the courier: it copies game/ and screenshots/ from beside itself into
// the output directory (/output in the grader, MAKEFUN_OUTPUT_DIR locally)
// and writes dossier.json there with the kit's buildDossier library, which
// the gate rebuilds byte for byte to check the hand-in is honest.
//
// Local check:  mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's caps. Only text_max_bytes shapes the dossier bytes; the rest
// refuse a hand-in the scorer would refuse anyway (too many or too-large
// screenshots, an oversized game tree), so a local run fails loudly here
// instead of silently at grading time.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function copyTree(name: string): void {
  const src = join(here, name);
  if (!existsSync(src)) {
    console.error(`missing ${name}/ beside main.ts — nothing to hand in`);
    process.exitCode = 1;
    return;
  }
  cpSync(src, join(out, name), { recursive: true });
}

// Fail before copying anything if the entry is incomplete: a missing page or
// the wrong number of screenshots would only be refused later by the gate,
// with less context than we have here.
const indexHtml = join(here, 'game', 'index.html');
if (!existsSync(indexHtml)) {
  console.error('game/index.html is missing — the game has no front door');
  process.exitCode = 1;
}
const shotDir = join(here, 'screenshots');
if (existsSync(shotDir)) {
  const shots = readdirSync(shotDir).filter((name) => /\.(png|jpe?g)$/i.test(name));
  if (shots.length < 3 || shots.length > 4) {
    console.error(`screenshots/ holds ${shots.length} images; the bounty wants 3 or 4`);
    process.exitCode = 1;
  }
}

mkdirSync(out, { recursive: true });
copyTree('game');
copyTree('screenshots');

if (!process.exitCode) {
  try {
    const dossier = buildDossier(out, caps);
    writeFileSync(join(out, 'dossier.json'), dossier);
    console.log(`handed in Hammer & House: game/, screenshots/, dossier.json (${dossier.length} bytes) -> ${out}`);
  } catch (err) {
    if (err instanceof DossierError) {
      console.error(`dossier refused: ${err.message}`);
      process.exitCode = 1;
    } else {
      throw err;
    }
  }
}
