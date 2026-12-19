// Lantern Skies — Mail Run, entry program (Node 22, standard library only).
//
// The playable game lives beside this file in game/ as plain static files a
// desktop browser loads offline: game/index.html plus its ES module, canvas
// art drawn in code, no library and no network request. You pilot a
// lantern-lit mail plane between five floating-island post offices, threading
// each glowing delivery ring against fuel, hull and daylight limits, with a
// full instrument HUD (airspeed, altitude, heading compass, wind, route
// strip) and Calm / Breezy / Storm routes.
//
// Running this program hands the entry in: it copies game/ and screenshots/
// into the output directory and writes dossier.json there, the summary the
// judge reads, using the vendored make.fun library in vendor/.
//
// Play it locally:   node serve.ts        then open http://localhost:8080
// Hand it in here:   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';
import type { DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The caps the scorer enforces for this competition. The dossier builder
// refuses anything over them, so pass them through exactly: at most four
// screenshots of 256 KiB each, a bounded game/ tree, and a text budget for
// the source outline the judge reads.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function copyEntry(): void {
  mkdirSync(outDir, { recursive: true });
  cpSync(join(here, 'game'), join(outDir, 'game'), { recursive: true });
  const shots = join(here, 'screenshots');
  if (existsSync(shots)) {
    cpSync(shots, join(outDir, 'screenshots'), { recursive: true });
  } else {
    mkdirSync(join(outDir, 'screenshots'), { recursive: true });
  }
}

function main(): void {
  copyEntry();
  try {
    const dossier = buildDossier(outDir, caps);
    writeFileSync(join(outDir, 'dossier.json'), dossier);
    console.log(`Lantern Skies handed in: game/, screenshots/ and dossier.json written to ${outDir}`);
  } catch (err) {
    if (err instanceof DossierError) {
      console.error(`dossier refused: ${err.message}`);
      console.error('Fix the named file or cap, then run this program again before submitting.');
      process.exitCode = 1;
      return;
    }
    throw err;
  }
}

main();
