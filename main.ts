// Moonlit Creel — entry point. Copies game/ and screenshots/ to the output
// directory and writes dossier.json with the kit's buildDossier.
import { cpSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { buildDossier } from './vendor/makefun-game.ts';

const outDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';
const root = new URL('.', import.meta.url).pathname;

mkdirSync(outDir, { recursive: true });
cpSync(join(root, 'game'), join(outDir, 'game'), { recursive: true });
cpSync(join(root, 'screenshots'), join(outDir, 'screenshots'), { recursive: true });

const dossier = buildDossier(outDir, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
});
writeFileSync(join(outDir, 'dossier.json'), dossier);

// A short human summary so a local run confirms what was handed in.
const parsed = JSON.parse(new TextDecoder().decode(dossier));
const shotCount = Array.isArray(parsed.images) ? parsed.images.length : 0;
console.log(`Moonlit Creel: game + ${shotCount} screenshots copied to ${outDir}, ` +
  `dossier.json written (${dossier.length} bytes).`);
