// Where each public URL comes from. Shared by the dev server and the static build.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const nm = (p) => path.join(root, 'node_modules', p);

export const FONTS = [
  ['atkinson-hyperlegible', 400], ['atkinson-hyperlegible', 700], ['young-serif', 400], ['pixelify-sans', 700],
  ['big-shoulders-display', 700], ['unbounded', 700], ['overpass', 700], ['saira-condensed', 700],
  ['special-elite', 400], ['grenze-gotisch', 700], ['fondamento', 400], ['baloo-2', 700], ['pirata-one', 400],
  ['krona-one', 400],
];

/** Every vendored file: [public path, file on disk]. */
export function vendored() {
  const rel = nm('@relate/relate-wasm');
  const files = ['relate.js', 'trap.js', 'envelope.js', 'opfs.js', 'relate_bg.wasm'].map((f) => [`vendor/relate/${f}`, path.join(rel, f)]);
  for (const f of fs.globSync('snippets/**/*.js', { cwd: rel })) files.push([`vendor/relate/${f.split(path.sep).join('/')}`, path.join(rel, f)]);
  for (const [name, w] of FONTS) files.push([`vendor/fonts/${name}-${w}.woff2`, nm(`@fontsource/${name}/files/${name}-latin-${w}-normal.woff2`)]);
  for (const name of new Set(FONTS.map((f) => f[0]))) files.push([`vendor/fonts/${name}-LICENSE.txt`, nm(`@fontsource/${name}/LICENSE`)]);
  return files;
}

/** Recipe books go out as base64 text (hearth.rl.txt for hearth.rl): some static hosts refuse file types they do not know. */
export const asText = (rl) => fs.readFileSync(rl).toString('base64');
