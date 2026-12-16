// The career placement system, its investigation pilot and the partner and
// market research moved to the separate security-brand repository in December
// 2026. These tests prove Areté still works without them: nothing imports a
// removed file, the old routes redirect to /careers, and /careers is a static page whose
// every link goes somewhere real.
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { render, screen } from '@testing-library/react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter, Routes, Route } from 'react-router-dom';

const mocks = vi.hoisted(() => ({
  auth: {},
  deleteHandler: vi.fn(),
}));

vi.mock('../context/AuthContext', () => ({
  AuthProvider: ({ children }) => children,
  useAuth: () => mocks.auth,
}));
vi.mock('../context/PlanContext', () => ({
  PlanProvider: ({ children }) => children,
  usePlan: () => ({ status: 'ready', enabled: false, isPremium: false, gatesActive: false }),
}));
vi.mock('../components/useLecturer', () => ({
  useLecturer: () => ({ isLecturer: false, role: null, repScope: null, aideScope: null, loading: false }),
}));
vi.mock('../lib/supabase', () => {
  const result = { data: null, error: null };
  const chain = new Proxy(() => {}, {
    get: (_target, prop) => (prop === 'then' ? (resolve) => resolve(result) : chain),
    apply: () => chain,
  });
  return {
    supabase: chain,
    isConfigured: false,
    getAccessToken: async () => null,
    authHeaders: async () => ({}),
  };
});
vi.mock('../../api/_lib/accountDelete.js', () => ({ default: mocks.deleteHandler }));

import App from '../App';
import SignIn from '../pages/SignIn';
import CareerExplorer from '../components/CareerExplorer';
import * as careers from '../data/careers';
import { signInEntryQuery, hasSecurityEntry } from '../utils/learningEntry';
import { assembleUserData } from '../utils/userDataExport';
import { SCHEMA_MANIFEST } from '../data/schemaManifest';
import { trackMeta } from '../data/trackMeta';
import accountRouter from '../../api/account/[action].js';

const ROOT = path.resolve(__dirname, '../..');
const read = (file) => readFileSync(path.join(ROOT, file), 'utf8');

const MOVED_FILES = [
  'api/_lib/blueAssessmentHandler.js',
  'api/_lib/blueCases.js',
  'api/_lib/careerHandler.js',
  'api/_lib/careerPlacement.js',
  'src/pages/CareerDashboard.jsx',
  'src/pages/CareerPractice.jsx',
  'src/pages/CareerQuiz.jsx',
  'src/pages/CareerReviews.jsx',
  'src/pages/BlueInvestigation.jsx',
  'src/components/CareerAssessmentGate.jsx',
  'src/components/CareerHomeCard.jsx',
  'src/components/useCareer.js',
  'src/utils/careerApi.js',
  'src/data/blueAssessment.js',
  'supabase/tests/career_placement.sql',
  'supabase/tests/blue_investigations.sql',
  'docs/career-discovery-rollout.md',
  'docs/career-partner-prospects.csv',
  'docs/career-partners-research.md',
  'docs/career-pathway-implementation-plan.md',
  'docs/career-pilot-proposal.md',
  'docs/career-users-and-use-cases.md',
  'docs/cybersecurity-market-audit-2026-11-08.md',
  'docs/public-learner-portfolios-proposal.md',
  'docs/linux-lab-delivery-plan.md',
  'docs/blue-investigation-rollout.md',
  'docs/defender-pathway-implementation-plan.md',
];

// Names that only the moved code used. Any of them reappearing in the app
// means something still depends on the security brand's code.
const MOVED_NAMES = [
  'CareerHomeCard', 'CareerAssessmentGate', 'useCareer', 'careerRequest', 'careerApi',
  'careerHandler', 'careerPlacement', 'scorePlacement', 'blueCases', 'blueAssessment',
  'BlueInvestigation', 'CareerQuiz', 'CareerDashboard', 'CareerPractice', 'CareerReviews',
  'CAREER_START', 'CAREER_SIGN_IN', 'CAREER_PLACEMENT_ENABLED', 'CAREER_ASSESSMENT_ENABLED',
  'hasCareerEntry', 'rememberCareerEntry', 'placementQuestions', 'careerStarters',
  'PLACEMENT_VERSION', 'foundationTopics',
  '/career-quiz', '/career/', 'learn=career',
];
const REMOVED_ROUTES = ['/career', '/career-quiz', '/career/practice/blue', '/career/investigation', '/career/reviews'];

function sourceFiles(dir) {
  const out = [];
  for (const name of readdirSync(path.join(ROOT, dir))) {
    const rel = path.join(dir, name);
    if (statSync(path.join(ROOT, rel)).isDirectory()) out.push(...sourceFiles(rel));
    else if (/\.(js|jsx|mjs)$/.test(name)) out.push(rel);
  }
  return out;
}
// This file names the moved code on purpose.
const APP_SOURCES = [...sourceFiles('src'), ...sourceFiles('api'), ...sourceFiles('scripts')]
  .filter(file => !file.endsWith('securityBrandSplit.test.jsx'));

function resolvesTo(fromFile, specifier) {
  const base = path.resolve(ROOT, path.dirname(fromFile), specifier);
  return ['', '.js', '.jsx', '.mjs', '/index.js', '/index.jsx'].some(ext => {
    const candidate = base + ext;
    return existsSync(candidate) && statSync(candidate).isFile();
  });
}

beforeEach(() => {
  sessionStorage.clear();
  localStorage.clear();
  mocks.auth = {
    user: { id: 'student' },
    profile: { full_name: 'Ada Obi', department: 'cybersecurity', level: 200, learning_mode: 'university' },
    profileComplete: true,
    profileLoading: false,
    authLoading: false,
    authEnabled: true,
    learningModeAvailable: true,
  };
  mocks.deleteHandler.mockReset().mockImplementation((_req, res) => res.status(200).json({ ok: true }));
});

describe('moved files are gone from Areté', () => {
  it.each(MOVED_FILES)('%s no longer exists', (file) => {
    expect(existsSync(path.join(ROOT, file))).toBe(false);
  });

  it('every relative import in src, api and scripts points at a file that exists', () => {
    const broken = [];
    const pattern = /(?:from\s+|import\s*\(\s*|import\s+)['"](\.{1,2}\/[^'"]+)['"]/g;
    for (const file of APP_SOURCES) {
      // Comments may quote an example import; only real code counts.
      const code = read(file).replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
      for (const [, specifier] of code.matchAll(pattern)) {
        if (!resolvesTo(file, specifier)) broken.push(`${file} -> ${specifier}`);
      }
    }
    expect(broken).toEqual([]);
  });

  it('no app source still names the moved code', () => {
    const hits = [];
    for (const file of APP_SOURCES) {
      // The redirects that send old career URLs to /careers name those URLs.
      const text = read(file).split('\n').filter(line => !line.includes('<Navigate to="/careers" replace />')).join('\n');
      for (const name of MOVED_NAMES) if (text.includes(name)) hits.push(`${file}: ${name}`);
    }
    expect(hits).toEqual([]);
  });

  it('no doc in the repo links to a moved doc', () => {
    const movedDocs = MOVED_FILES.filter(f => f.startsWith('docs/')).map(f => path.basename(f));
    const docs = ['README.md', 'CLAUDE.md', ...readdirSync(path.join(ROOT, 'docs')).map(f => `docs/${f}`)];
    const hits = [];
    for (const doc of docs) {
      const text = read(doc);
      for (const moved of movedDocs) if (text.includes(moved)) hits.push(`${doc}: ${moved}`);
    }
    expect(hits).toEqual([]);
  });

  it('the env example no longer offers the career switches', () => {
    expect(read('.env.example')).not.toMatch(/CAREER_/);
  });

  // The career tables still hold students' records, so their migrations,
  // their Database setup entries and the export stay until a migration drops
  // them. Only the feature moved.
  it('keeps the career migrations and their Database setup entries while the tables hold data', () => {
    for (const file of ['20261109000000_career_placement.sql', '20261109010000_blue_investigations.sql']) {
      expect(existsSync(path.join(ROOT, 'supabase/migrations', file)), file).toBe(true);
      expect(SCHEMA_MANIFEST.some(entry => entry.file === file), file).toBe(true);
    }
  });

  it('still exports and discloses the career records', () => {
    expect(read('src/pages/ProfileSettings.jsx')).toMatch(/loadCareer\(user\.id\)/);
    expect(read('src/components/PrivacyPolicy.jsx')).toMatch(/Career placement and investigation records/);
  });

  it('still fits Vercel Hobby: at most 12 serverless functions', () => {
    const functions = sourceFiles('api').filter(file => !file.split(path.sep).some(part => part.startsWith('_')));
    expect(functions.length).toBeLessThanOrEqual(12);
  });
});

describe('routes', () => {
  function renderAt(pathname) {
    return render(<MemoryRouter initialEntries={[pathname]}><App /></MemoryRouter>);
  }

  it('/careers still opens the career explorer', async () => {
    renderAt('/careers');
    expect(await screen.findByRole('heading', { level: 1, name: /Find work you want/ })).toBeInTheDocument();
  });

  it.each(REMOVED_ROUTES)('%s now opens the career explorer, not a page from the moved system', async (pathname) => {
    renderAt(pathname);
    expect(await screen.findByRole('heading', { level: 1, name: /Find work you want/ })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Page not found' })).not.toBeInTheDocument();
  });

  it('a signed-out visitor to an old career route reaches the explorer, not a sign-in detour', async () => {
    mocks.auth = { ...mocks.auth, user: null, profile: null, profileComplete: false };
    renderAt('/career');
    expect(await screen.findByRole('heading', { level: 1, name: /Find work you want/ })).toBeInTheDocument();
  });

  it('the Careers link in the navbar goes to /careers only', async () => {
    renderAt('/careers');
    await screen.findByRole('heading', { level: 1, name: /Find work you want/ });
    const hrefs = [...document.querySelectorAll('a[href]')].map(a => a.getAttribute('href'));
    expect(hrefs.filter(href => /^\/career(\/|-|$|\?)/.test(href))).toEqual([]);
  });
});

describe('/careers explorer', () => {
  const html = renderToStaticMarkup(<CareerExplorer />);
  const hrefs = [...html.matchAll(/href="([^"]+)"/g)].map(([, href]) => href);
  const securityRooms = new Set(trackMeta.security.moduleIndex.map(mod => trackMeta.security.detailPath(mod.id)));
  const trackLists = new Set(Object.values(trackMeta).map(track => track.listPath));

  it('renders the same page for the prerender with no quiz, roadmap or practice link', () => {
    expect(html).toMatch(/Find work you want/);
    expect(html).not.toMatch(/career-quiz|\/career\/|My career roadmap|Find my direction|discovery quiz/);
  });

  it('every link goes to an existing Security room or track', () => {
    expect(hrefs.length).toBeGreaterThan(0);
    const dead = hrefs.filter(href => !securityRooms.has(href) && !trackLists.has(href));
    expect(dead).toEqual([]);
  });

  it('lists every starting direction with at least one study link', () => {
    for (const id of careers.ENTRY_PATHS) {
      expect(careers.careerResources[id]?.length, id).toBeGreaterThan(0);
      expect(careers.careerPaths.some(p => p.id === id), id).toBe(true);
    }
  });

  it('the careers data no longer exports the placement quiz or worksheets', () => {
    for (const name of ['placementQuestions', 'careerStarters', 'PLACEMENT_VERSION', 'foundationTopics', 'interestOptions']) {
      expect(careers[name], name).toBeUndefined();
    }
  });
});

describe('sign-in entry after the split', () => {
  it('the magic link no longer carries a career entry', () => {
    expect(signInEntryQuery('career')).toBe('');
    expect(signInEntryQuery('cybersecurity')).toBe('?learn=cybersecurity');
  });

  it('an old ?learn=career link signs a returning student in to the home page', async () => {
    render(<MemoryRouter initialEntries={['/signin?learn=career']}><Routes>
      <Route path="/signin" element={<SignIn />} />
      <Route path="/" element={<p>Home reached</p>} />
      <Route path="/career" element={<p>Old roadmap</p>} />
    </Routes></MemoryRouter>);
    expect(await screen.findByText('Home reached')).toBeInTheDocument();
    expect(screen.queryByText('Old roadmap')).not.toBeInTheDocument();
  });

  it('an old ?learn=career link is not remembered as an entry', () => {
    mocks.auth = { ...mocks.auth, user: null, profile: null, profileComplete: false };
    render(<MemoryRouter initialEntries={['/signin?learn=career']}><Routes>
      <Route path="/signin" element={<SignIn />} />
    </Routes></MemoryRouter>);
    expect(sessionStorage.getItem('arete-learning-entry')).toBeNull();
    expect(hasSecurityEntry()).toBe(false);
  });
});

describe('account API after the split', () => {
  function response() {
    return {
      code: null, body: null, headers: {},
      setHeader(name, value) { this.headers[name] = value; return this; },
      status(code) { this.code = code; return this; },
      json(body) { this.body = body; return this; },
    };
  }

  it('/api/account/career is an unknown operation', async () => {
    const res = response();
    await accountRouter({ url: '/api/account/career', method: 'POST', body: { action: 'status' } }, res);
    expect(res.code).toBe(404);
    expect(mocks.deleteHandler).not.toHaveBeenCalled();
  });

  it('/api/account/delete still reaches account deletion', async () => {
    const res = response();
    await accountRouter({ url: '/api/account/delete', method: 'POST', body: { confirm: 'DELETE' } }, res);
    expect(mocks.deleteHandler).toHaveBeenCalledTimes(1);
    expect(res.code).toBe(200);
  });
});

describe('data export after the split', () => {
  it('still carries career records, and null where the database never had them', () => {
    const none = assembleUserData({ profile: {}, progress: [], attendance: [], materials: [], google: null });
    expect(none.career).toBeNull();
    const kept = assembleUserData({ profile: {}, progress: [], attendance: [], materials: [], google: null, career: { attempts: [{ id: 1 }] } });
    expect(kept.career.attempts).toHaveLength(1);
  });
});
