// Gobble Dash — the great turkey escape (Node 22, standard library only):
// the game is this directory's game/ folder, plain static files a desktop
// browser loads offline (game/index.html and its ES modules, no library and
// no network request), and the program hands it in. It copies game/ and
// screenshots/ from beside this file to /output and writes /output/dossier.json,
// the summary the judge reads, with the vendored make.fun library.
//
// The game: a side-scrolling runner. A turkey flees the farmer across a
// farmyard at dawn, jumping brick ovens, fences and hay bales, sliding under
// low branches, dodging falling carving knives, eating corn and golden
// feathers, for 1,500 metres to the Freedom Forest. Three lives; the farmer
// closes in on every hit. Title screen, HUD (score, distance, lives), caught
// and escaped end screens, restart. Sounds are synthesised in code.
//
// Serve it locally with `node serve.ts`, then open http://localhost:8080.
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { chmodSync, cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Best effort only: the grader may run as a different user on a pre-created
// /output it does not own, so a chmod failure must never fail the run.
process.umask(0o022);
try { chmodSync(out, 0o755); } catch {}
mkdirSync(out, { recursive: true });
try { chmodSync(out, 0o755); } catch {}
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });

// The scorer's own caps (reference/gate.json): only text_max_bytes shapes the bytes; the others refuse an entry the
// scorer would refuse (more than 4 screenshots or one over 256 KiB; more than 993 files in game/ or 48 MiB of game
// files, in all, or a path under game/ over 1000 bytes: game/ counts beside /output's own 1000-entry cap, its
// screenshots/ and dossier.json).
writeFileSync(
  join(out, 'dossier.json'),
  buildDossier(out, {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    game_max_files: 993,
    game_max_bytes: 50331648,
    game_path_max_bytes: 1000,
  }),
  { encoding: 'utf8', mode: 0o644 },
);
try { chmodSync(join(out, 'dossier.json'), 0o644); } catch {}
