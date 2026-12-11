import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import SignIn from '../pages/SignIn';
import SetupProfile from '../pages/SetupProfile';
import SecureBuildLanding from '../components/securebuild/SecureBuildLanding';
import { signInEntryQuery, signInPathFor, SECUREBUILD_SIGN_IN } from '../utils/learningEntry';
import { isResumable } from '../utils/lastLocation';

const mocks = vi.hoisted(() => ({ upsert: vi.fn(), refreshProfile: vi.fn(), profileComplete: false }));
vi.mock('../context/AuthContext', () => ({ useAuth: () => ({
  user: { id: 'builder' }, profileComplete: mocks.profileComplete, profileLoading: false,
  authLoading: false, authEnabled: true, refreshProfile: mocks.refreshProfile,
}) }));
vi.mock('../lib/supabase', () => ({ supabase: { from: () => ({ upsert: mocks.upsert }) } }));

beforeEach(() => {
  sessionStorage.clear();
  mocks.profileComplete = false;
  mocks.upsert.mockReset().mockResolvedValue({ error: null });
  mocks.refreshProfile.mockReset().mockResolvedValue(undefined);
});

describe('SecureBuild sign-in entry', () => {
  it('builds the fixed query and never a redirect target', () => {
    expect(signInEntryQuery('securebuild')).toBe('?learn=securebuild');
    expect(SECUREBUILD_SIGN_IN).toBe('/signin?learn=securebuild');
  });

  it('takes an existing account straight to the SecureBuild questions', async () => {
    mocks.profileComplete = true;
    render(<MemoryRouter initialEntries={['/signin?learn=securebuild']}><Routes>
      <Route path="/signin" element={<SignIn />} />
      <Route path="/securebuild/start" element={<p>SecureBuild start reached</p>} />
    </Routes></MemoryRouter>);
    expect(await screen.findByText('SecureBuild start reached')).toBeInTheDocument();
    expect(sessionStorage.getItem('arete-learning-entry')).toBeNull();
  });

  it('carries a new builder through independent setup to SecureBuild', async () => {
    render(<MemoryRouter initialEntries={['/signin?learn=securebuild']}><Routes>
      <Route path="/signin" element={<SignIn />} />
      <Route path="/setup-profile" element={<SetupProfile />} />
      <Route path="/securebuild/start" element={<p>SecureBuild start reached</p>} />
    </Routes></MemoryRouter>);
    expect(await screen.findByRole('radio', { name: /Learn cybersecurity and coding/ })).toBeChecked();
    fireEvent.change(screen.getByLabelText(/Full name/), { target: { value: 'Ada' } });
    fireEvent.click(screen.getByRole('button', { name: 'Set up my profile' }));
    expect(await screen.findByText('SecureBuild start reached')).toBeInTheDocument();
    expect(mocks.upsert).toHaveBeenCalledWith(expect.objectContaining({ learning_mode: 'independent', level: null }));
  });
});

describe('SecureBuild landing page', () => {
  const html = renderToStaticMarkup(<SecureBuildLanding />);

  it('renders without a router or context (prerendered)', () => {
    expect(html).toContain('Build it. Break it.');
    expect(html).toContain('href="/signin?learn=securebuild"');
  });

  it('cites a source for every figure and publishes nothing from the synthetic dataset', () => {
    const figures = html.match(/<figure/g) ?? [];
    const sources = html.match(/Source: <a href="https:\/\//g) ?? [];
    expect(figures.length).toBeGreaterThan(0);
    expect(sources.length).toBe(figures.length);
    expect(html).not.toMatch(/75\s?%|never been audited/i);
  });

  it('states the legal limit and that a scan is not a penetration test', () => {
    expect(html).toMatch(/Cybercrimes \(Prohibition, Prevention, etc\.\) Act 2015/);
    expect(html).toMatch(/not a penetration test/);
    expect(html).toMatch(/not legal advice/);
    expect(html).toMatch(/not run or endorsed by the University of Uyo/);
  });
});

describe('signing in from a student auditor or admin link', () => {
  it('sends builder pages to the builder sign-up, and auditor/admin pages to the plain sign-in', () => {
    expect(signInPathFor('/securebuild/projects/abc')).toBe(SECUREBUILD_SIGN_IN);
    expect(signInPathFor('/securebuild/start')).toBe(SECUREBUILD_SIGN_IN);
    expect(signInPathFor('/securebuild/auditors')).toBe('/signin');
    expect(signInPathFor('/securebuild/auditors/reviews/r1')).toBe('/signin');
    expect(signInPathFor('/securebuild/admin')).toBe('/signin');
    expect(signInPathFor('/securebuild/auditorsx')).toBe(SECUREBUILD_SIGN_IN);
    expect(signInPathFor('/career')).toBe('/signin?learn=career');
    expect(signInPathFor('/lab')).toBe('/signin');
  });

  it('resumes the auditor and admin pages after sign-in', () => {
    expect(isResumable('/securebuild/auditors')).toBe(true);
    expect(isResumable('/securebuild/auditors/reviews/r1')).toBe(true);
    expect(isResumable('/securebuild/admin')).toBe(true);
    expect(isResumable('/securebuild/projects/abc')).toBe(false);
  });
});
