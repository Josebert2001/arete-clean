// The quick fixes from the 14 December 2026 audit (PR 131), checked together
// so a later change cannot quietly undo one. The home page, the offline notice,
// the /cybersecurity page and security.txt have their own suites
// (homeDoors, pwaUpdatePrompt, cybersecurity, securityTxt); this file covers
// the rest and the parts those suites cannot see.
import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { existsSync, readFileSync, statSync } from 'node:fs';

const auth = vi.hoisted(() => ({ value: {} }));
vi.mock('../context/AuthContext', () => ({ useAuth: () => auth.value }));

import AuthButton from '../components/AuthButton';
import Footer from '../components/Footer';
import HomeLanding from '../components/HomeLanding';
import CybersecurityLanding from '../components/CybersecurityLanding';
import { noteLoaders } from '../data/lectureNotes/index';
import { figurePathsIn } from '../utils/offlineCourse';

describe('navbar sign-in on a phone', () => {
  it('is a link with the word "Sign in", not an icon alone', () => {
    auth.value = { user: null, profile: null, authEnabled: true, signOut: vi.fn() };
    render(<MemoryRouter><AuthButton /></MemoryRouter>);
    const link = screen.getByRole('link', { name: 'Sign in' });
    expect(link).toHaveAttribute('href', '/signin');
    // jsdom applies no CSS, so check the classes: `hidden` (display: none)
    // removes the word from the accessibility tree as well as the screen.
    const label = Array.from(link.querySelectorAll('span')).find(s => s.textContent === 'Sign in');
    expect(label).toBeTruthy();
    expect(label.className).not.toMatch(/(^|\s)hidden(\s|$)/);
    // The icon is decoration once the word is there.
    expect(link.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
  });

  it('still renders nothing when sign-in is not configured', () => {
    auth.value = { user: null, profile: null, authEnabled: false, signOut: vi.fn() };
    const { container } = render(<MemoryRouter><AuthButton /></MemoryRouter>);
    expect(container).toBeEmptyDOMElement();
  });
});

describe('the prerendered home page', () => {
  // The static copy is what a phone shows before JavaScript arrives, and what
  // Google indexes. It must carry the account links above the doors too.
  const html = renderToStaticMarkup(<HomeLanding signedOut />);

  it('puts "Create a free account" and "Sign in" before the first door', () => {
    const door = html.indexOf("I&#x27;m a UniUyo student");
    expect(door).toBeGreaterThan(0);
    expect(html.indexOf('Create a free account')).toBeGreaterThan(0);
    expect(html.indexOf('Create a free account')).toBeLessThan(door);
    expect(html.indexOf('Sign in')).toBeLessThan(door);
  });

  it('shows the sign-in line once, not again below the doors', () => {
    expect(html).not.toContain('Already have an account?');
  });
});

describe('no service offer on Areté', () => {
  it('the footer neither offers team pilots nor skips heading levels', () => {
    const { container } = render(<Footer LinkAs="a" />);
    expect(container.textContent).not.toMatch(/pilot/i);
    expect(container.querySelector('h3, h4, h5, h6')).toBeNull();
    expect(screen.getByRole('heading', { level: 2, name: "What's inside" })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: 'Built by' })).toBeInTheDocument();
  });

  it('the /cybersecurity page addresses learners only', () => {
    const html = renderToStaticMarkup(<CybersecurityLanding />);
    expect(html).not.toMatch(/pilot|educators and organizations|id="teams"/i);
    expect(html).toContain('Create your free account');
  });

  it('an independent learner\'s home screen does not mention team pilots', () => {
    // Read as source: the component needs auth and progress hooks to render,
    // and the wording is all this checks.
    expect(readFileSync('src/components/IndependentLearningHome.jsx', 'utf8')).not.toMatch(/pilot/i);
  });
});

describe('Premium table contrast', () => {
  // WCAG 2.1 relative luminance and contrast ratio.
  const channel = (c) => { const s = c / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; };
  const luminance = ([r, g, b]) => 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
  const ratio = (a, b) => { const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x); return (hi + 0.05) / (lo + 0.05); };

  const css = readFileSync('src/index.css', 'utf8');
  const rootAt = css.indexOf(':root {');
  const darkAt = css.indexOf('\n.dark {');
  const varIn = (block, name) => {
    const m = block.match(new RegExp(`--${name}:\\s*(\\d+)\\s+(\\d+)\\s+(\\d+)`));
    if (!m) throw new Error(`--${name} not found`);
    return m.slice(1).map(Number);
  };
  const light = css.slice(rootAt, darkAt);
  const dark = css.slice(darkAt);

  it('uses the rust colour for the Premium column header', () => {
    const page = readFileSync('src/pages/Premium.jsx', 'utf8');
    expect(page).toMatch(/<th className="[^"]*text-rust[^"]*">Premium<\/th>/);
    expect(page).not.toMatch(/text-ember[^"]*">Premium</);
  });

  it.each([['light', light], ['dark', dark]])('rust on the table header passes AA (4.5:1) in %s mode', (_mode, block) => {
    expect(ratio(varIn(block, 'rust'), varIn(block, 'coffee-50'))).toBeGreaterThanOrEqual(4.5);
  });

  it('the old ember header colour really failed AA in light mode', () => {
    expect(ratio(varIn(light, 'ember-500'), varIn(light, 'coffee-50'))).toBeLessThan(4.5);
  });
});

describe('lecture-note figures', () => {
  const CONVERTED = [
    '/lecture-notes/cos-221/05-for-loop-flow-diagram',
    ...[
      'agile-scrum-model', 'decision-tree-admission-example', 'decision-tree-discount-example',
      'decision-tree-example', 'evolutionary-lifecycle-model', 'incremental-model-lifecycle',
      'iterative-sdlc-models', 'level-1-dfd-course-registration', 'level-2-dfd-course-registration',
      'prototyping-model', 'spiral-lifecycle-model', 'use-case-diagram-atm', 'v-model-lifecycle',
      'waterfall-model',
    ].map(name => `/lecture-notes/ins-224/${name}`),
  ];

  const loadAllFigures = async () => {
    const paths = new Set();
    for (const load of Object.values(noteLoaders)) {
      for (const path of figurePathsIn(await load())) paths.add(path);
    }
    return paths;
  };

  it('every figure a note shows exists in public/', async () => {
    const paths = await loadAllFigures();
    expect(paths.size).toBeGreaterThan(100);
    const missing = [...paths].filter(path => !existsSync(`public${path}`));
    expect(missing).toEqual([]);
  });

  it('the 15 oversized diagrams are served as WebP, not PNG', async () => {
    const paths = await loadAllFigures();
    for (const base of CONVERTED) {
      expect(paths.has(`${base}.webp`), `${base}.webp`).toBe(true);
      expect(paths.has(`${base}.png`), `${base}.png`).toBe(false);
    }
  });

  it('no figure a note shows is heavier than 400 KB', async () => {
    const paths = await loadAllFigures();
    const heavy = [...paths]
      .map(path => [path, statSync(`public${path}`).size])
      .filter(([, bytes]) => bytes > 400 * 1024);
    expect(heavy).toEqual([]);
  });

  // Each original PNG's width and height, recorded when the WebP was made, so
  // the PNGs can be deleted from public/ without breaking this check.
  const ORIGINAL_SIZE = {
    '/lecture-notes/cos-221/05-for-loop-flow-diagram': [621, 660],
    '/lecture-notes/ins-224/agile-scrum-model': [1680, 950],
    '/lecture-notes/ins-224/decision-tree-admission-example': [1800, 1129],
    '/lecture-notes/ins-224/decision-tree-discount-example': [1800, 1162],
    '/lecture-notes/ins-224/decision-tree-example': [1800, 1286],
    '/lecture-notes/ins-224/evolutionary-lifecycle-model': [1670, 1050],
    '/lecture-notes/ins-224/incremental-model-lifecycle': [1270, 720],
    '/lecture-notes/ins-224/iterative-sdlc-models': [1600, 730],
    '/lecture-notes/ins-224/level-1-dfd-course-registration': [1800, 1070],
    '/lecture-notes/ins-224/level-2-dfd-course-registration': [1800, 1076],
    '/lecture-notes/ins-224/prototyping-model': [1630, 1100],
    '/lecture-notes/ins-224/spiral-lifecycle-model': [1570, 950],
    '/lecture-notes/ins-224/use-case-diagram-atm': [1800, 1089],
    '/lecture-notes/ins-224/v-model-lifecycle': [1580, 1200],
    '/lecture-notes/ins-224/waterfall-model': [1190, 800],
  };

  it('each WebP keeps its PNG original\'s dimensions', () => {
    // WebP header: "RIFF" .... "WEBP", then a VP8 / VP8L / VP8X chunk.
    const webpSize = (buf) => {
      const kind = buf.toString('ascii', 12, 16);
      if (kind === 'VP8X') return [1 + buf.readUIntLE(24, 3), 1 + buf.readUIntLE(27, 3)];
      if (kind === 'VP8L') {
        const bits = buf.readUInt32LE(21);
        return [1 + (bits & 0x3fff), 1 + ((bits >> 14) & 0x3fff)];
      }
      return [buf.readUInt16LE(26) & 0x3fff, buf.readUInt16LE(28) & 0x3fff];
    };
    for (const base of CONVERTED) {
      const webp = readFileSync(`public${base}.webp`);
      expect(webp.toString('ascii', 0, 4)).toBe('RIFF');
      expect(webp.toString('ascii', 8, 12)).toBe('WEBP');
      expect(webpSize(webp), base).toEqual(ORIGINAL_SIZE[base]);
    }
  });
});
