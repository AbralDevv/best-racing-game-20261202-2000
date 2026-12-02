// Entrypoint for make.fun best-racing-game-20261202-2000 (Node 22, standard library only).
// Copies static game/ and screenshots/ into MAKEFUN_OUTPUT_DIR (or /output) and emits dossier.json via buildDossier.

import { chmodSync, copyFileSync, existsSync, lstatSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildDossier,
  DossierError,
  type DossierCaps,
} from './vendor/makefun-game.ts';

const REPO_ROOT = fileURLToPath(new URL('.', import.meta.url));
const OUTPUT_ROOT = process.env.MAKEFUN_OUTPUT_DIR || '/output';

const DOSSIER_CAPS: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function tryChmod(targetPath: string, mode: number): void {
  try {
    chmodSync(targetPath, mode);
  } catch (err) {
    const code = (err as NodeJS.ErrnoException)?.code;
    if (code === 'EPERM' || code === 'EACCES' || code === 'EROFS') return;
    throw err;
  }
}

function ensureDir(dirPath: string): void {
  if (!existsSync(dirPath)) {
    mkdirSync(dirPath, { recursive: true });
    tryChmod(dirPath, 0o755);
  }
}

function copyTreeDeterministic(srcDir: string, destDir: string): void {
  ensureDir(destDir);
  const entries = readdirSync(srcDir, { withFileTypes: true })
    .filter((entry) => !entry.name.startsWith('.'))
    .sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));

  for (const entry of entries) {
    const srcPath = join(srcDir, entry.name);
    const destPath = join(destDir, entry.name);
    const st = lstatSync(srcPath);
    if (st.isDirectory()) {
      copyTreeDeterministic(srcPath, destPath);
    } else if (st.isFile()) {
      copyFileSync(srcPath, destPath);
      tryChmod(destPath, 0o644);
    }
  }
}

function runSubmissionExport(): void {
  // Never chmod OUTPUT_ROOT directly (in grader sandbox /output is owned by root mode 0777, uid 65534 cannot chmod it).
  if (!existsSync(OUTPUT_ROOT)) {
    mkdirSync(OUTPUT_ROOT, { recursive: true });
  }

  const srcGame = join(REPO_ROOT, 'game');
  const srcShots = join(REPO_ROOT, 'screenshots');
  const outGame = join(OUTPUT_ROOT, 'game');
  const outShots = join(OUTPUT_ROOT, 'screenshots');

  copyTreeDeterministic(srcGame, outGame);
  if (existsSync(srcShots)) {
    copyTreeDeterministic(srcShots, outShots);
  } else {
    ensureDir(outShots);
  }

  try {
    const dossierPayload = buildDossier(OUTPUT_ROOT, DOSSIER_CAPS);
    const dossierPath = join(OUTPUT_ROOT, 'dossier.json');
    writeFileSync(dossierPath, dossierPayload, { mode: 0o644 });
    tryChmod(dossierPath, 0o644);
  } catch (err) {
    if (err instanceof DossierError) {
      console.error(`main.ts: buildDossier refused output: ${err.message}`);
      process.exitCode = 1;
      return;
    }
    throw err;
  }
}

runSubmissionExport();
