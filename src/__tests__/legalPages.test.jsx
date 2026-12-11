import { describe, expect, it, afterEach } from 'vitest';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { render, screen, cleanup } from '@testing-library/react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';

import Privacy from '../pages/Privacy';
import Terms from '../pages/Terms';
import PrivacyPolicy from '../components/PrivacyPolicy';
import TermsOfService from '../components/TermsOfService';
import { useNoIndex } from '../utils/usePageTitle';
import { PRIVACY_PAGE, TERMS_PAGE, SITE_URL } from '../data/siteMeta';

// /privacy and /terms are in the sitemap. Before they were prerendered, Vercel
// answered them with dist/index.html — the home page's title and a canonical
// pointing at "/" — and the pages themselves only changed the tab title, so
// even Google's rendered copy said they were duplicates of the home page.

const head = () => {
  document.head.innerHTML = `
    <meta name="description" content="home">
    <meta name="robots" content="max-image-preview:large">
    <link rel="canonical" href="${SITE_URL}/">`;
};

afterEach(cleanup);

describe('the legal pages', () => {
  it('set their own canonical and description on the live page', () => {
    head();
    render(<MemoryRouter><Privacy /></MemoryRouter>);
    expect(document.querySelector('link[rel=canonical]').href).toBe(`${SITE_URL}/privacy`);
    expect(document.querySelector('meta[name=description]').content).toBe(PRIVACY_PAGE.description);
    expect(document.title).toBe(PRIVACY_PAGE.title);
    cleanup();

    head();
    render(<MemoryRouter><Terms /></MemoryRouter>);
    expect(document.querySelector('link[rel=canonical]').href).toBe(`${SITE_URL}/terms`);
    expect(document.title).toBe(TERMS_PAGE.title);
  });

  it('show the contact email on the live page but never in the prerendered HTML', () => {
    render(<MemoryRouter><Privacy /></MemoryRouter>);
    expect(screen.getByRole('link', { name: /@gmail\.com$/ })).toHaveAttribute('href', expect.stringMatching(/^mailto:/));
    cleanup();
    render(<MemoryRouter><Terms /></MemoryRouter>);
    expect(screen.getByRole('link', { name: /@gmail\.com$/ })).toBeInTheDocument();

    for (const html of [renderToStaticMarkup(<PrivacyPolicy />), renderToStaticMarkup(<TermsOfService />)]) {
      expect(html).not.toMatch(/@|mailto:/i);
    }
  });

  it('render the same headings prerendered as live', () => {
    const headings = (root) => [...root.querySelectorAll('h1, h2')].map((h) => h.textContent);
    const asDom = (html) => Object.assign(document.createElement('div'), { innerHTML: html });

    const live = render(<MemoryRouter><Terms /></MemoryRouter>).container;
    const prerendered = asDom(renderToStaticMarkup(<TermsOfService />));
    expect(headings(prerendered)).toEqual(headings(live));
    expect(prerendered.querySelector('a[href="/privacy"]')).not.toBeNull();
    cleanup();

    const livePrivacy = render(<MemoryRouter><Privacy /></MemoryRouter>).container;
    expect(headings(asDom(renderToStaticMarkup(<PrivacyPolicy />)))).toEqual(headings(livePrivacy));
  });

  it('are prerendered rather than listed as un-rendered sitemap pages', () => {
    const root = path.resolve(__dirname, '../..');
    const entry = readFileSync(path.join(root, 'src/prerender/entry-server.jsx'), 'utf8');
    const prerender = readFileSync(path.join(root, 'scripts/prerender.mjs'), 'utf8');
    expect(entry).toMatch(/\[PRIVACY_PAGE, renderToStaticMarkup\(<PrivacyPolicy \/>\)\]/);
    expect(entry).toMatch(/\[TERMS_PAGE, renderToStaticMarkup\(<TermsOfService \/>\)\]/);
    expect(prerender).not.toMatch(/path: '\/(privacy|terms)'/);
  });
});

describe('useNoIndex', () => {
  function Probe() {
    useNoIndex();
    return null;
  }

  it('marks the page noindex while mounted and restores the old directive', () => {
    head();
    const { unmount } = render(<Probe />);
    expect(document.querySelector('meta[name=robots]').content).toBe('noindex');
    unmount();
    expect(document.querySelector('meta[name=robots]').content).toBe('max-image-preview:large');
  });

  it('adds the tag when the page has none, and removes it again', () => {
    document.head.innerHTML = '';
    const { unmount } = render(<Probe />);
    expect(document.querySelector('meta[name=robots]').content).toBe('noindex');
    unmount();
    expect(document.querySelector('meta[name=robots]')).toBeNull();
  });
});
