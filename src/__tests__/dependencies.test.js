import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const lock = JSON.parse(readFileSync('package-lock.json', 'utf8'));
const packages = Object.entries(lock.packages).filter(([path]) => path.startsWith('node_modules/'));

describe('installed packages', () => {
  it('all come from the npm registry with a checksum', () => {
    expect(packages.length).toBeGreaterThan(100);
    const bad = packages
      .filter(([, p]) => !p.inBundle && !(p.resolved?.startsWith('https://registry.npmjs.org/') && p.integrity?.startsWith('sha512-')))
      .map(([path]) => path);
    expect(bad).toEqual([]);
  });

  // An install script runs on every machine that installs, including the one
  // that holds the build secrets. Read the script before adding a name here.
  it('do not run code on install, apart from the ones reviewed', () => {
    const scripted = packages.filter(([, p]) => p.hasInstallScript).map(([path]) => path.replace(/^.*node_modules\//, ''));
    expect([...new Set(scripted)]).toEqual(['fsevents']);
  });
});

describe('GitHub workflows', () => {
  const DIR = '.github/workflows';
  const files = readdirSync(DIR);

  it('pin every action to a commit', () => {
    for (const file of files) {
      for (const [, ref] of readFileSync(`${DIR}/${file}`, 'utf8').matchAll(/uses:\s*(\S+)/g)) {
        expect(ref, file).toMatch(/@[0-9a-f]{40}$/);
      }
    }
  });

  it('keep the read-only token', () => {
    for (const file of files) {
      expect(readFileSync(`${DIR}/${file}`, 'utf8'), file).toMatch(/^permissions:\n {2}contents: read$/m);
    }
  });

  it('wait before taking a new release', () => {
    expect(existsSync('.npmrc') && readFileSync('.npmrc', 'utf8')).toMatch(/^min-release-age=7$/m);
    expect(readFileSync('.github/dependabot.yml', 'utf8').match(/default-days: 7/g)).toHaveLength(2);
  });
});
