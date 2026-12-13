// PRISM KEEP hand-in (Node 22, standard library only).
// The game is the static game/ folder beside this file: plain HTML plus ES
// modules, no build step, no network requests, playable offline. This
// program copies game/ and screenshots/ into the output directory
// (/output in the grader, or $MAKEFUN_OUTPUT_DIR locally) and writes
// dossier.json there with the vendored make.fun library — the summary the
// judge reads, with the source outline and the four screenshots.
//
// Play it locally:  node serve.ts        then open http://localhost:8080
// Test the hand-in: mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { closeSync, lstatSync, openSync, readdirSync, readSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';
import { DOSSIER_MAX_BYTES, DOSSIER_MAX_IMAGES, GAME_PATH_MAX_BYTES, INDEX_HTML_MAX_BYTES } from './vendor/makefun-game.ts';
import type { DossierCaps } from './vendor/makefun-game.ts';

const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(outputDir, { recursive: true });
cpSync(join(repoRoot, 'game'), join(outputDir, 'game'), { recursive: true });
mkdirSync(join(outputDir, 'screenshots'), { recursive: true });
if (existsSync(join(repoRoot, 'screenshots'))) {
  cpSync(join(repoRoot, 'screenshots'), join(outputDir, 'screenshots'), { recursive: true });
}

// The scorer's caps: at most 4 screenshots of 256 KiB each, a bounded game
// tree, and a text budget for the dossier itself. Anything over a cap is
// refused here, locally, with every violation listed — not just the first.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  writeFileSync(join(outputDir, 'dossier.json'), buildDossier(outputDir, caps));
  console.log('PRISM KEEP: game/, screenshots/ and dossier.json written to ' + outputDir);
} catch (error) {
  if (!(error instanceof DossierError)) throw error;
  console.error(refusalReport(outputDir, caps, error));
  process.exitCode = 1;
}

function refusalReport(dir: string, dossierCaps: DossierCaps, firstError: Error): string {
  const problems = collectRefusals(dir, dossierCaps);
  if (!problems.length) return 'main.ts: no dossier.json written: ' + firstError.message;
  return [
    'main.ts: no dossier.json written — ' + problems.length + ' problem(s):',
    ...problems.map((problem) => '  ' + problem),
    '(buildDossier stopped at the first: ' + firstError.message + ')',
  ].join('\n');
}

function collectRefusals(dir: string, dossierCaps: DossierCaps): string[] {
  const problems: string[] = [];
  const pretty = (value: number): string => value.toLocaleString('en-US');
  const isDirectory = (path: string): boolean => {
    try { return lstatSync(path).isDirectory(); } catch { return false; }
  };
  const listEntries = (path: string, shown: string) => {
    try {
      return readdirSync(path, { withFileTypes: true });
    } catch {
      problems.push('dossier: ' + shown + ' cannot be read');
      return [];
    }
  };

  const gameDir = join(dir, 'game');
  const maxEntries = dossierCaps.game_max_files ?? Infinity;
  const maxGameBytes = dossierCaps.game_max_bytes ?? Infinity;
  const maxPathBytes = dossierCaps.game_path_max_bytes ?? GAME_PATH_MAX_BYTES;
  if (!isDirectory(gameDir)) {
    problems.push('dossier: game/ is missing or not a directory');
  } else {
    const files: { path: string; bytes: number }[] = [];
    let entries = 0;
    const stack = [''];
    while (stack.length) {
      const relative = stack.pop()!;
      for (const entry of listEntries(
        relative === '' ? gameDir : join(gameDir, relative),
        relative === '' ? 'game/' : 'game/' + relative + '/')) {
        const path = relative === '' ? entry.name : relative + '/' + entry.name;
        if (Buffer.byteLength(path) > maxPathBytes) {
          problems.push('dossier cap: game/' + path + ' path is ' +
            pretty(Buffer.byteLength(path)) + ' bytes (max ' + pretty(maxPathBytes) + ')');
        }
        entries++;
        const stats = lstatSync(join(gameDir, path));
        if (stats.isDirectory()) stack.push(path);
        else if (stats.isFile()) files.push({ path, bytes: stats.size });
        else problems.push('dossier: game/' + path + ' is a link or special file');
      }
    }
    if (entries > maxEntries) {
      problems.push('dossier cap: game/ has ' + pretty(entries) +
        ' entries (max ' + pretty(maxEntries) + ')');
    }
    const totalBytes = files.reduce((sum, file) => sum + file.bytes, 0);
    if (totalBytes > maxGameBytes) {
      problems.push('dossier cap: game/ totals ' + pretty(totalBytes) +
        ' bytes (max ' + pretty(maxGameBytes) + ')');
    }
    const indexPage = files.find((file) => file.path === 'index.html');
    if (!indexPage) problems.push('dossier: game/index.html is missing');
    else if (indexPage.bytes > INDEX_HTML_MAX_BYTES) {
      problems.push('dossier cap: game/index.html is ' + pretty(indexPage.bytes) +
        ' bytes (max ' + pretty(INDEX_HTML_MAX_BYTES) + ')');
    }
  }

  const shotsDir = join(dir, 'screenshots');
  const maxShots = Math.min(dossierCaps.screenshots?.max ?? DOSSIER_MAX_IMAGES, DOSSIER_MAX_IMAGES);
  const maxShotBytes = Math.min(dossierCaps.screenshots?.max_bytes ?? DOSSIER_MAX_BYTES, DOSSIER_MAX_BYTES);
  if (!isDirectory(shotsDir)) {
    problems.push('dossier: screenshots/ is missing or not a directory');
  } else {
    const shots = listEntries(shotsDir, 'screenshots/')
      .filter((entry) => entry.isFile() && !entry.name.startsWith('.'))
      .map((entry) => entry.name)
      .sort();
    if (!shots.length) problems.push('dossier: screenshots/ holds no image');
    if (shots.length > maxShots) {
      problems.push('dossier cap: screenshots/ has ' + pretty(shots.length) +
        ' files (max ' + pretty(maxShots) + '): ' + shots.join(', '));
    }
    const pngMagic = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    for (const name of shots) {
      const path = join(shotsDir, name);
      if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) {
        problems.push('dossier: screenshots/' + name + ' has an invalid name');
      }
      const bytes = lstatSync(path).size;
      if (bytes > maxShotBytes) {
        problems.push('dossier cap: screenshots/' + name + ' is ' + pretty(bytes) +
          ' bytes (max ' + pretty(maxShotBytes) + ')');
      }
      const head = Buffer.alloc(8);
      const handle = openSync(path, 'r');
      try { readSync(handle, head, 0, 8, 0); } finally { closeSync(handle); }
      const isPng = head.equals(pngMagic);
      const isJpeg = head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;
      if (!isPng && !isJpeg) {
        problems.push('dossier: screenshots/' + name + ' is neither PNG nor JPEG');
      }
    }
  }
  return problems;
}
