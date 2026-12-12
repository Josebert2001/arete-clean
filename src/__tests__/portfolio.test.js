import { describe, expect, it } from 'vitest';
import { LIMITS, SELF_REPORTED_NOTICE, achievementsFrom, emptyPortfolio, safeUrl, sanitizePortfolio, suggestHandle, validHandle } from '../utils/portfolio';
import { LINUX_LABS } from '../data/linuxLabs';

describe('validHandle', () => {
  it('accepts 3–32 lowercase letters, digits and inner hyphens only', () => {
    for (const ok of ['ada', 'ada-okon', 'a1b', 'x'.repeat(32)]) expect(validHandle(ok), ok).toBe(true);
    for (const bad of ['ab', 'Ada', '-ada', 'ada-', 'ada okon', 'ada_okon', 'x'.repeat(33), '', null, '../admin']) expect(validHandle(bad), String(bad)).toBe(false);
  });

  it('matches the database CHECK constraint', async () => {
    const { readFileSync } = await import('node:fs');
    const sql = readFileSync('supabase/migrations/20261212000000_public_portfolios.sql', 'utf8');
    expect(sql).toContain("handle ~ '^[a-z0-9][a-z0-9-]{1,30}[a-z0-9]$'");
  });
});

describe('safeUrl', () => {
  it('keeps http(s) links and adds https:// to bare domains', () => {
    expect(safeUrl('https://github.com/ada')).toBe('https://github.com/ada');
    expect(safeUrl('github.com/ada')).toBe('https://github.com/ada');
    expect(safeUrl('http://example.org')).toBe('http://example.org/');
  });

  it('rejects script, data and credentialed URLs', () => {
    for (const bad of ['javascript:alert(1)', 'JaVaScRiPt:alert(1)', 'data:text/html,<b>x</b>', 'vbscript:x', 'https://user:pass@example.com', 'ftp://example.com', '', '   ', 42]) {
      expect(safeUrl(bad), String(bad)).toBe('');
    }
  });
});

describe('sanitizePortfolio', () => {
  it('returns an empty document for junk', () => {
    expect(sanitizePortfolio(null)).toEqual(emptyPortfolio());
    expect(sanitizePortfolio('x')).toEqual(emptyPortfolio());
    expect(sanitizePortfolio([1, 2])).toEqual(emptyPortfolio());
  });

  it('caps every field, drops unsafe links and untitled projects', () => {
    const doc = sanitizePortfolio({
      name: 'A'.repeat(500),
      about: 'line one\n\n\n\n\nline two\u0007',
      pathway: 'astronaut',
      links: [{ label: 'x', url: 'javascript:alert(1)' }, ...Array.from({ length: 9 }, (_, i) => ({ label: `L${i}`, url: `https://e.com/${i}` }))],
      projects: [{ title: '' }, ...Array.from({ length: 20 }, (_, i) => ({ title: `P${i}`, skills: Array(20).fill('s'), url: 'data:x' }))],
    });
    expect(doc.name).toHaveLength(LIMITS.name);
    expect(doc.about).toBe('line one\n\nline two');
    expect(doc.pathway).toBeNull();
    expect(doc.links).toHaveLength(LIMITS.links);
    expect(doc.links.every((l) => l.url.startsWith('https://'))).toBe(true);
    expect(doc.projects).toHaveLength(LIMITS.projects);
    expect(doc.projects[0].title).toBe('P0');
    expect(doc.projects[0].skills).toHaveLength(LIMITS.skills);
    expect(doc.projects[0].url).toBe('');
  });

  it('keeps only achievements Areté knows, with sane counts', () => {
    const doc = sanitizePortfolio({
      achievements: {
        rooms: ['sec-intro', 'sec-intro', 'made-up-room', 7],
        labs: ['lx-first-steps', '<img src=x onerror=alert(1)>'],
        pathways: [{ id: 'soc', done: 999, total: 10 }, { id: 'fake', done: 1, total: 1 }, { id: 'grc', done: -3, total: 'x' }],
      },
    });
    expect(doc.achievements.rooms).toEqual(['sec-intro']);
    expect(doc.achievements.labs).toEqual(['lx-first-steps']);
    expect(doc.achievements.pathways).toEqual([{ id: 'soc', done: 10, total: 10 }, { id: 'grc', done: 0, total: 0 }]);
  });

  it('is idempotent, so a saved document re-reads unchanged', () => {
    const once = sanitizePortfolio({ name: ' Ada  Okon ', links: [{ label: 'GH', url: 'github.com/ada' }], projects: [{ title: 'Report', summary: 'Did it.' }] });
    expect(sanitizePortfolio(once)).toEqual(once);
  });
});

describe('achievementsFrom', () => {
  it('snapshots rooms, finished labs and pathways with progress', () => {
    const a = achievementsFrom({ rooms: new Set(['sec-intro', 'not-a-room']), labs: new Set(['lx-first-steps', 'lx-first-steps#home']), ticks: new Set() });
    expect(a.rooms).toEqual(['sec-intro']);
    expect(a.labs).toEqual(['lx-first-steps']);
    expect(a.pathways.map((p) => p.id)).toEqual(['soc', 'ethical-hacking', 'grc', 'forensics', 'identity']);
    expect(a.pathways[0]).toMatchObject({ done: 2 });
  });
});

describe('suggestHandle and the notice', () => {
  it('builds a handle from a name', () => {
    expect(suggestHandle('Ada Okon')).toBe('ada-okon');
    expect(suggestHandle('Ọlá Àdé')).toBe('ola-ade');
    expect(suggestHandle('A')).toBe('');
  });

  it('says it is self-reported and not a certification', () => {
    expect(SELF_REPORTED_NOTICE).toMatch(/self-reported/i);
    expect(SELF_REPORTED_NOTICE).toMatch(/not a certification/i);
  });
});

describe('pathway project suggestions', () => {
  it('fit within the skill cap, so a suggested project is never cut off mid-word', () => {
    for (const lab of LINUX_LABS) {
      for (const skill of lab.skills) {
        expect(skill.length, `${lab.id}: ${skill}`).toBeLessThanOrEqual(LIMITS.skill);
        // The editor's skills field is comma-separated: a comma inside one
        // skill would split it into several the moment the learner edits it.
        expect(skill, `${lab.id}: ${skill}`).not.toContain(',');
      }
    }
  });
});
