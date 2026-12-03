// ForgeWords entrypoint (Node 22, standard library only).
//
// The game is this directory's game/ folder: plain static files a desktop
// browser loads offline (game/index.html and its ES modules, no library and
// no network request). This program hands it in: it copies game/ and
// screenshots/ from beside this file to /output and writes
// /output/dossier.json, the summary the judge reads, with the vendored
// make.fun library.
//
// Safety rule learned the hard way: NEVER delete /output itself, or the
// folder the grader handed us. Only the CONTENTS of the game/ and
// screenshots/ folders inside it are cleared, one entry at a time, and
// every file and directory written is forced to 0644 / 0755 so the grader
// can read them whatever umask the container runs with.
//
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { copyFileSync, mkdirSync, readdirSync, rmSync, statSync, writeFileSync, chmodSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';
import { DossierError } from './vendor/makefun-game.ts';
import type { DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's own caps: only text_max_bytes shapes the dossier's bytes;
// the others refuse an entry the scorer would refuse (more than 4
// screenshots or one over 256 KiB; more than 993 files in game/ or 48 MiB
// of game files in all, or a path under game/ over 1000 bytes).
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

/** Remove every entry inside `dir` (files, links, subdirectories) without removing `dir` itself. */
function clearContents(dir: string): void {
  let entries;
  try {
    entries = readdirSync(dir);
  } catch {
    return; // Missing directory: nothing to clear; the copy below creates it.
  }
  for (const name of entries) {
    rmSync(join(dir, name), { recursive: true, force: true });
  }
}

/** Copy a directory tree, forcing directory mode 0755 and file mode 0644. */
function copyTree(src: string, dest: string): void {
  mkdirSync(dest, { recursive: true });
  chmodSync(dest, 0o755);
  for (const name of readdirSync(src)) {
    const from = join(src, name);
    const to = join(dest, name);
    const st = statSync(from);
    if (st.isDirectory()) {
      copyTree(from, to);
    } else if (st.isFile()) {
      copyFileSync(from, to);
      chmodSync(to, 0o644);
    }
    // Anything else (symlink, socket, device) is skipped: game/ holds plain
    // files and directories only, and the gate refuses the rest.
  }
}

function main(): void {
  const gameSrc = join(here, 'game');
  const shotsSrc = join(here, 'screenshots');
  const gameDest = join(out, 'game');
  const shotsDest = join(out, 'screenshots');

  mkdirSync(out, { recursive: true });
  mkdirSync(gameDest, { recursive: true });
  mkdirSync(shotsDest, { recursive: true });
  clearContents(gameDest);
  clearContents(shotsDest);
  copyTree(gameSrc, gameDest);
  copyTree(shotsSrc, shotsDest);

  try {
    writeFileSync(join(out, 'dossier.json'), buildDossier(resolve(out), caps));
  } catch (err) {
    if (err instanceof DossierError) {
      console.error(`main.ts: no dossier.json written: ${err.message}`);
      process.exitCode = 1;
      return;
    }
    throw err;
  }
  console.log(`main.ts: wrote ${resolve(out)}/dossier.json`);
}

main();
