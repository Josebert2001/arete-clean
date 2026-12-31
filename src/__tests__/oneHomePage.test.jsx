import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { render, screen, within } from '@testing-library/react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';

const mocks = vi.hoisted(() => ({ auth: {} }));
vi.mock('../context/AuthContext', () => ({ useAuth: () => mocks.auth }));
vi.mock('../components/ProgressDashboard', () => ({ default: () => null }));
vi.mock('../components/StudentDashboard', () => ({ default: () => <div>STUDENT DASHBOARD</div> }));
vi.mock('../components/IndependentLearningHome', () => ({ default: () => <div>INDEPENDENT HOME</div> }));

import Home from '../pages/Home';
import HomePreview from '../components/HomePreview';
import PrerenderFrame from '../prerender/PrerenderFrame';
import { SITE_FAQS } from '../data/publicCatalogue';

// Students reported "three home pages": the page Google showed (and a slow
// phone showed until the JavaScript loaded) was a separate text-only page with
// no navigation bar, which then turned into the two-door home page. These tests
// hold the crawler's copy and the live page to one source.

const textOf = (html) => {
  const div = document.createElement('div');
  div.innerHTML = html;
  return div;
};

describe('the home page Google indexes is the home page a visitor sees', () => {
  beforeEach(() => {
    mocks.auth = { user: null, profile: null, authEnabled: true, authLoading: false };
  });

  it('has the same headings, links and FAQ in the prerendered copy and the live page', () => {
    const { container } = render(<MemoryRouter><Home /></MemoryRouter>);
    const live = container;
    const prerendered = textOf(renderToStaticMarkup(<HomePreview />));

    const headings = (root) => [...root.querySelectorAll('h1, h2, summary')].map(h => h.textContent.trim());
    const links = (root) => [...root.querySelectorAll('a')].map(a => [a.textContent.trim(), a.getAttribute('href')]);

    expect(headings(prerendered)).toEqual(headings(live));
    expect(links(prerendered)).toEqual(links(live));
  });

  it('renders every FAQ answer on the live page, which carries the FAQPage JSON-LD', () => {
    render(<MemoryRouter><Home /></MemoryRouter>);
    const faq = screen.getByRole('heading', { name: 'Questions students ask' }).closest('section');
    for (const { q, a } of SITE_FAQS) {
      expect(within(faq).getByText(q)).toBeInTheDocument();
      expect(within(faq).getByText(a)).toBeInTheDocument();
    }
  });

  it('says in the first screen what Areté is, in the words students search with', () => {
    render(<MemoryRouter><Home /></MemoryRouter>);
    expect(screen.getByText(/lecture notes, course outlines and practice questions for University of Uyo \(UniUyo\)/)).toBeInTheDocument();
  });
});

describe('the prerendered frame', () => {
  const html = renderToStaticMarkup(<PrerenderFrame path="/courses"><p>PAGE</p></PrerenderFrame>);
  const root = textOf(html);

  it('wraps a page in the app navigation bar and footer', () => {
    expect(root.querySelector('nav a[href="/"]')).not.toBeNull();
    expect(root.querySelector('nav a[href="/courses"]').getAttribute('aria-current')).toBe('page');
    expect(root.querySelector('footer')).not.toBeNull();
    expect(root.querySelector('main#main').textContent).toBe('PAGE');
  });

  it('marks the page, the footer and the sign-in links as hideable, never the bar itself', () => {
    const marked = [...root.querySelectorAll('[data-prerender]')];
    expect(marked.some(el => el.textContent === 'PAGE')).toBe(true);
    expect(marked.some(el => el.querySelector('footer'))).toBe(true);
    expect(root.querySelectorAll('a[href="/signin"]').length).toBeGreaterThan(0);
    for (const a of root.querySelectorAll('nav a[href="/signin"]')) expect(a.hasAttribute('data-prerender')).toBe(true);
    expect(root.querySelector('nav').hasAttribute('data-prerender')).toBe(false);
    // The link row is the signed-out set with the active link fixed at build
    // time: wrong for a signed-in student or another URL, so hideable too.
    for (const a of root.querySelectorAll('nav a[href="/courses"], nav a[href="/lab"]')) expect(a.hasAttribute('data-prerender')).toBe(true);
    expect(root.querySelector('nav a[href="/"] img')).not.toBeNull();
    expect(root.querySelector('nav a[href="/"] img').closest('[data-prerender]')).toBeNull();
  });
});

describe('theme-init.js hides prerendered markup that is not for this visit', () => {
  const script = readFileSync(path.resolve('public/theme-init.js'), 'utf8');
  const run = () => new Function(script)();
  const html = document.documentElement;

  beforeEach(() => {
    html.className = '';
    localStorage.clear();
  });
  afterEach(() => {
    html.removeAttribute('data-prerendered');
    html.className = '';
    localStorage.clear();
    window.history.replaceState(null, '', '/');
  });

  it('shows the copy written for this URL to a signed-out visitor', () => {
    html.setAttribute('data-prerendered', '/courses/cyb-224');
    window.history.replaceState(null, '', '/courses/cyb-224/');
    run();
    expect(html.classList.contains('skip-prerender')).toBe(false);
  });

  it('hides the home copy on a route that fell back to index.html', () => {
    html.setAttribute('data-prerendered', '/');
    window.history.replaceState(null, '', '/lab');
    run();
    expect(html.classList.contains('skip-prerender')).toBe(true);
  });

  it('hides it from a signed-in student, whose own page replaces it', () => {
    html.setAttribute('data-prerendered', '/');
    localStorage.setItem('sb-abcdefgh-auth-token', '{}');
    run();
    expect(html.classList.contains('skip-prerender')).toBe(true);
  });

  it('does nothing on a page that was not prerendered', () => {
    window.history.replaceState(null, '', '/lab');
    run();
    expect(html.classList.contains('skip-prerender')).toBe(false);
  });
});

describe('the shell head matches the prerendered home head', () => {
  it('carries the same title and description', async () => {
    const { homeTitle, homeDescription } = await import('../data/siteMeta');
    const shell = readFileSync(path.resolve('index.html'), 'utf8');
    const decode = (s) => s.replace(/&amp;/g, '&');
    expect(decode(shell.match(/<title>([^<]*)<\/title>/)[1])).toBe(homeTitle());
    expect(decode(shell.match(/<meta name="description" content="([^"]*)"/)[1])).toBe(homeDescription());
  });
});
