// SecureBuild score and grade — shared by the scanner (which stores them) and
// the browser (which explains them). Start at 100, deduct per finding by
// severity, never below 0. Info findings never deduct.

export const DEDUCTIONS = { critical: 25, high: 10, medium: 4, low: 1, info: 0 };

export function scoreFindings(findings) {
  const list = Array.isArray(findings) ? findings : [];
  const lost = list.reduce((sum, f) => sum + (DEDUCTIONS[f?.severity] ?? 0), 0);
  return Math.max(0, 100 - lost);
}

export function gradeFor(score) {
  const s = Number.isFinite(score) ? score : 0;
  if (s >= 90) return 'A';
  if (s >= 75) return 'B';
  if (s >= 60) return 'C';
  if (s >= 40) return 'D';
  return 'F';
}

export const GRADE_MEANING = {
  A: 'Strong basics. Keep it that way as you ship.',
  B: 'Good, with a few gaps worth closing.',
  C: 'Several common weaknesses. Fix the high and critical ones first.',
  D: 'Serious gaps that attackers routinely look for.',
  F: 'Critical problems. Fix these before anything else.',
};

/** Count findings per severity, always with every key present (no NaN in the UI). */
export function severityCounts(findings) {
  const counts = { critical: 0, high: 0, medium: 0, low: 0, info: 0 };
  for (const f of Array.isArray(findings) ? findings : []) {
    if (Object.hasOwn(counts, f?.severity)) counts[f.severity] += 1;
  }
  return counts;
}

// Badges: grade B or better on a scan that checked the live, verified site,
// and less than 90 days old. A code-only scan cannot earn one — an empty zip
// would otherwise score 100.
export const BADGE_MAX_AGE_DAYS = 90;

export function badgeEligible(scan, now = Date.now()) {
  if (!scan || scan.status !== 'done') return false;
  if (scan.grade !== 'A' && scan.grade !== 'B') return false;
  if (!Array.isArray(scan.sources) || !scan.sources.includes('url')) return false;
  const finished = Date.parse(scan.finished_at ?? '');
  if (!Number.isFinite(finished)) return false;
  return now - finished < BADGE_MAX_AGE_DAYS * 24 * 60 * 60 * 1000;
}
