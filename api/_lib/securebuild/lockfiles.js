// Read exact package versions out of the dependency files builders commit:
//   package-lock.json (v1, v2, v3)  → npm
//   composer.lock                   → Packagist
//   requirements.txt (name==version) → PyPI
// A package.json alone has ranges, not versions, so it only produces an
// "upload your lockfile" note. Malformed files are reported, never thrown.

const MAX_PACKAGES = 1000;

function parseJson(text) {
  try { return JSON.parse(text); } catch { return null; }
}

export function parsePackageLock(text) {
  const json = parseJson(text);
  if (!json || typeof json !== 'object') return { packages: [], error: 'package-lock.json is not valid JSON.' };
  const out = new Map();
  if (json.packages && typeof json.packages === 'object') {
    for (const [path, info] of Object.entries(json.packages)) {
      if (!path || !info?.version || info.link) continue;
      const name = info.name ?? path.slice(path.lastIndexOf('node_modules/') + 'node_modules/'.length);
      if (name && /^[\w@./-]+$/.test(name)) out.set(`${name}@${info.version}`, { ecosystem: 'npm', name, version: String(info.version) });
    }
  } else if (json.dependencies && typeof json.dependencies === 'object') {
    const walk = (deps) => {
      for (const [name, info] of Object.entries(deps)) {
        if (info?.version && !/^(file|link|git)/.test(info.version)) out.set(`${name}@${info.version}`, { ecosystem: 'npm', name, version: String(info.version) });
        if (info?.dependencies) walk(info.dependencies);
      }
    };
    walk(json.dependencies);
  } else {
    return { packages: [], error: 'package-lock.json has no packages in it.' };
  }
  return { packages: [...out.values()] };
}

export function parseComposerLock(text) {
  const json = parseJson(text);
  if (!json || !Array.isArray(json.packages)) return { packages: [], error: 'composer.lock is not valid.' };
  const list = [...json.packages, ...(Array.isArray(json['packages-dev']) ? json['packages-dev'] : [])];
  const packages = list
    .filter((p) => typeof p?.name === 'string' && typeof p?.version === 'string')
    .map((p) => ({ ecosystem: 'Packagist', name: p.name, version: p.version.replace(/^v/, '') }));
  return { packages };
}

export function parseRequirements(text) {
  const packages = [];
  let unpinned = 0;
  for (const raw of String(text).split(/\r?\n/)) {
    const line = raw.replace(/\s+#.*$/, '').trim();
    if (!line || line.startsWith('#') || line.startsWith('-')) continue;
    const m = line.match(/^([A-Za-z0-9][A-Za-z0-9._-]*)(?:\[[^\]]*\])?\s*==\s*([A-Za-z0-9.!+_-]+)\s*(?:;.*)?$/);
    if (m) packages.push({ ecosystem: 'PyPI', name: m[1], version: m[2] });
    else unpinned += 1;
  }
  return { packages, unpinned };
}

/**
 * Find every dependency file in the uploaded files.
 * @returns {{ packages: Array<{ecosystem,name,version}>, notes: Array<{key, evidence, location?}>, sources: string[] }}
 */
export function collectDependencies(files) {
  const all = new Map();
  const notes = [];
  const sources = [];
  let sawManifestOnly = false;
  let unpinned = 0;

  for (const { path, text } of files) {
    const base = path.split('/').pop().toLowerCase();
    let result = null;
    if (base === 'package-lock.json') result = parsePackageLock(text);
    else if (base === 'composer.lock') result = parseComposerLock(text);
    else if (/^requirements.*\.txt$/.test(base)) {
      result = parseRequirements(text);
      unpinned += result.unpinned ?? 0;
    } else if (base === 'package.json' || base === 'composer.json' || base === 'pubspec.yaml') {
      sawManifestOnly = true;
      continue;
    } else continue;

    sources.push(path);
    if (result.error) {
      notes.push({ key: 'deps.unpinned', location: path, evidence: `${path} could not be read: ${result.error}` });
      continue;
    }
    for (const p of result.packages) all.set(`${p.ecosystem}|${p.name.toLowerCase()}|${p.version}`, p);
  }

  const hasLock = sources.some((s) => /package-lock\.json$|composer\.lock$/i.test(s));
  if (sawManifestOnly && !hasLock) {
    notes.push({ key: 'deps.unpinned', evidence: 'Found package.json / composer.json but no lockfile, so exact versions are unknown. Upload package-lock.json or composer.lock.' });
  }
  if (unpinned > 0) {
    notes.push({ key: 'deps.unpinned', evidence: `${unpinned} line${unpinned === 1 ? '' : 's'} in requirements.txt without an exact ==version could not be checked.` });
  }

  const packages = [...all.values()];
  if (packages.length > MAX_PACKAGES) {
    notes.push({ key: 'deps.unpinned', evidence: `Only the first ${MAX_PACKAGES} of ${packages.length} packages were checked.` });
  }
  return { packages: packages.slice(0, MAX_PACKAGES), notes, sources };
}
