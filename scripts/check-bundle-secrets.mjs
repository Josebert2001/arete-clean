// Fails the build when a server secret has ended up in dist/, which is public.
// Runs last in `npm run build`, so on Vercel a leaking build is never deployed.
// Prints the kind of secret and the file, never the value: build logs are read
// by more people than the settings page is.
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { findSecrets } from '../src/utils/secretPatterns.js';

const dist = fileURLToPath(new URL('../dist/', import.meta.url));
const files = readdirSync(dist, { recursive: true, withFileTypes: true })
  .filter((f) => f.isFile() && /\.(?:js|css|html|json|map|txt|xml|webmanifest)$/.test(f.name))
  .map((f) => join(f.parentPath, f.name));

const problems = files.flatMap((file) =>
  findSecrets(readFileSync(file, 'utf8'), process.env).map((name) => `${name} in dist/${relative(dist, file)}`));

if (files.length === 0 || problems.length) {
  console.error(files.length === 0
    ? 'check-bundle-secrets: dist/ is empty — nothing was checked.'
    : `check-bundle-secrets: this build would publish a secret:\n  ${problems.join('\n  ')}\n`
      + 'Remove it from any VITE_ setting, then replace the key: treat it as leaked.');
  process.exit(1);
}
