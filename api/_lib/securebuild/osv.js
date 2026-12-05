// Known vulnerabilities from OSV.dev (free, no key). One batch query for every
// package, then the details of each distinct vulnerability (capped), to get a
// severity, a summary and the version that fixes it.
// Fixed host, fixed paths: this never fetches a user-supplied URL.

const OSV = 'https://api.osv.dev/v1';
const MAX_DETAILS = 60;
const CONCURRENCY = 8;
const SEVERITY_RANK = { critical: 4, high: 3, medium: 2, low: 1 };

let fetchImpl = (...args) => fetch(...args);
export function setOsvFetchForTests(fn) { fetchImpl = fn ?? ((...args) => fetch(...args)); }

async function postJson(url, body, timeoutMs) {
  const res = await fetchImpl(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!res.ok) throw new Error(`OSV answered ${res.status}`);
  return res.json();
}

async function getJson(url, timeoutMs) {
  const res = await fetchImpl(url, { signal: AbortSignal.timeout(timeoutMs) });
  if (!res.ok) throw new Error(`OSV answered ${res.status}`);
  return res.json();
}

/** Map an OSV record's severity to ours. GitHub advisories say MODERATE for medium. */
export function osvSeverity(vuln) {
  const s = String(vuln?.database_specific?.severity ?? '').toUpperCase();
  if (s === 'CRITICAL') return 'critical';
  if (s === 'HIGH') return 'high';
  if (s === 'MODERATE' || s === 'MEDIUM') return 'medium';
  if (s === 'LOW') return 'low';
  // No label: a CVSS vector alone is not worth parsing here; assume medium.
  return 'medium';
}

/** The lowest "fixed" version OSV lists for this package. */
export function fixedVersion(vuln, name, ecosystem) {
  const fixes = [];
  for (const a of vuln?.affected ?? []) {
    if (a?.package?.name?.toLowerCase() !== name.toLowerCase() || a?.package?.ecosystem !== ecosystem) continue;
    for (const r of a.ranges ?? []) for (const e of r.events ?? []) if (e.fixed) fixes.push(String(e.fixed));
  }
  if (!fixes.length) return null;
  const parse = (v) => v.split(/[.+-]/).map((x) => (/^\d+$/.test(x) ? Number(x) : x));
  fixes.sort((x, y) => {
    const a = parse(x); const b = parse(y);
    for (let i = 0; i < Math.max(a.length, b.length); i += 1) {
      if (a[i] === b[i]) continue;
      if (a[i] === undefined) return -1;
      if (b[i] === undefined) return 1;
      if (typeof a[i] === 'number' && typeof b[i] === 'number') return a[i] - b[i];
      return String(a[i]).localeCompare(String(b[i]));
    }
    return 0;
  });
  return fixes[fixes.length - 1];
}

async function pool(items, fn) {
  const out = new Array(items.length);
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(CONCURRENCY, items.length) }, async () => {
    while (next < items.length) {
      const i = next++;
      try { out[i] = await fn(items[i]); } catch { out[i] = null; }
    }
  }));
  return out;
}

/**
 * @param {Array<{ecosystem,name,version}>} packages
 * @returns {Promise<Array<{ key, severity, title, evidence, location, detail }>>}
 */
export async function checkVulnerabilities(packages) {
  if (!packages.length) return [];
  const batch = await postJson(`${OSV}/querybatch`, {
    queries: packages.map((p) => ({ package: { name: p.name, ecosystem: p.ecosystem }, version: p.version })),
  }, 15000);
  const results = Array.isArray(batch?.results) ? batch.results : [];

  const hits = [];
  results.forEach((r, i) => {
    const ids = (r?.vulns ?? []).map((v) => v.id).filter(Boolean);
    if (ids.length && packages[i]) hits.push({ pkg: packages[i], ids });
  });
  if (!hits.length) return [];

  const uniqueIds = [...new Set(hits.flatMap((h) => h.ids))].slice(0, MAX_DETAILS);
  const details = await pool(uniqueIds, (id) => getJson(`${OSV}/vulns/${encodeURIComponent(id)}`, 8000));
  const byId = new Map(uniqueIds.map((id, i) => [id, details[i]]));

  return hits.map(({ pkg, ids }) => {
    const vulns = ids.map((id) => {
      const v = byId.get(id);
      return {
        id,
        aliases: (v?.aliases ?? []).filter((a) => /^CVE-/.test(a)).slice(0, 3),
        summary: String(v?.summary ?? '').slice(0, 200),
        severity: v ? osvSeverity(v) : 'medium',
        fixed: v ? fixedVersion(v, pkg.name, pkg.ecosystem) : null,
      };
    });
    const severity = vulns.reduce((best, v) => (SEVERITY_RANK[v.severity] > SEVERITY_RANK[best] ? v.severity : best), 'low');
    const fixes = vulns.map((v) => v.fixed).filter(Boolean);
    const fixedIn = fixes.length ? fixes.sort((a, b) => a.localeCompare(b, undefined, { numeric: true })).pop() : null;
    const cves = [...new Set(vulns.flatMap((v) => v.aliases))];
    return {
      key: 'deps.vulnerable',
      severity,
      title: `${pkg.name} ${pkg.version} has ${vulns.length} known vulnerabilit${vulns.length === 1 ? 'y' : 'ies'}`,
      location: `${pkg.ecosystem}: ${pkg.name}@${pkg.version}`,
      evidence: `${cves.length ? cves.join(', ') : ids.slice(0, 3).join(', ')}${fixedIn ? ` · fixed in ${fixedIn}` : ' · no fixed version listed yet'}`,
      detail: { ecosystem: pkg.ecosystem, package: pkg.name, version: pkg.version, fixed: fixedIn, vulns: vulns.slice(0, 10) },
    };
  });
}
