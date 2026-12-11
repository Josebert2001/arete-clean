// Fails the build when the service worker's precache leaves out a chunk that a
// precached chunk imports statically.
//
// The precache is the app shell: it is what an installed app opens with no
// network. vite.config.js keeps the data chunks out of it by name (notes,
// banks, catalogues, track modules, KaTeX, walkthroughs), and a static import
// of one of those from the shell means the app opens offline to a blank page
// — with a green build, since nothing else notices. It happened: the
// `notes-explained` registry was imported by the entry chunk and left out of
// the precache until December 2026.
//
// Runs after `vite build` (see the `build` script), against dist/.
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

// fileURLToPath, not URL#pathname: on Windows the latter is "/C:/…" with
// spaces percent-encoded, which readFileSync cannot open.
const dist = fileURLToPath(new URL('../dist/', import.meta.url));
const sw = readFileSync(join(dist, 'sw.js'), 'utf8');
const precached = new Set([...sw.matchAll(/url:"([^"]+)"/g)].map((m) => m[1]));
if (precached.size === 0) {
  console.error('check-precache: found no precache entries in dist/sw.js — has its format changed?');
  process.exit(1);
}

const problems = [];
for (const file of precached) {
  if (!file.endsWith('.js') || !existsSync(join(dist, file))) continue;
  const source = readFileSync(join(dist, file), 'utf8');
  // Static imports only: `import("./x.js")` loads on demand and is cached then.
  for (const m of source.matchAll(/(?:\bfrom\s*|\bimport\s*)"\.\/([^"]+\.js)"/g)) {
    const dep = `assets/${m[1]}`;
    if (!precached.has(dep)) problems.push(`${file} imports ${dep}, which is not precached`);
  }
}

if (problems.length) {
  console.error('check-precache: the installed app would open offline to a blank page:');
  for (const p of problems) console.error(`  - ${p}`);
  console.error('Exempt the chunk from the data-chunk rules in vite.config.js (REGISTRY_FILES / globIgnores).');
  process.exit(1);
}
console.error(`check-precache: OK (${precached.size} entries, every static import precached)`);
