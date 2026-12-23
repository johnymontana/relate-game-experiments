// Static build: copy the site and its vendored files into dist/. Nothing is bundled or minified.
import fs from 'node:fs';
import path from 'node:path';
import { asText, root, vendored } from './paths.mjs';

const out = path.join(root, 'dist');
fs.rmSync(out, { recursive: true, force: true });
fs.cpSync(path.join(root, 'site'), out, { recursive: true, filter: (f) => !f.endsWith('.md') });
for (const f of fs.globSync('**/*.rl', { cwd: out })) { const rl = path.join(out, f); fs.writeFileSync(`${rl}.txt`, asText(rl)); fs.rmSync(rl); }
for (const [to, from] of vendored()) {
  fs.mkdirSync(path.dirname(path.join(out, to)), { recursive: true });
  fs.copyFileSync(from, path.join(out, to));
}
fs.copyFileSync(path.join(root, 'LICENSE'), path.join(out, 'licenses/LICENSE.txt'));
const all = fs.globSync('**/*', { cwd: out, withFileTypes: true }).filter((d) => d.isFile());
const bytes = all.reduce((n, d) => n + fs.statSync(path.join(d.parentPath, d.name)).size, 0);
console.log(`dist/: ${all.length} files, ${(bytes / 1e6).toFixed(1)} MB`);
