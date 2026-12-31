import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';

const mocks = vi.hoisted(() => ({ auth: {} }));
vi.mock('../context/AuthContext', () => ({ useAuth: () => mocks.auth }));
vi.mock('../components/ProgressDashboard', () => ({ default: () => null }));
vi.mock('../components/StudentDashboard', () => ({ default: () => <div>STUDENT DASHBOARD</div> }));
vi.mock('../components/IndependentLearningHome', () => ({ default: () => <div>INDEPENDENT HOME</div> }));

import Home from '../pages/Home';

function At() {
  const { pathname, search } = useLocation();
  return <output data-testid="at">{pathname}{search}</output>;
}
const renderHome = () => render(<MemoryRouter><Home /><At /></MemoryRouter>);

describe('signed-out homepage', () => {
  beforeEach(() => {
    mocks.auth = { user: null, profile: null, authEnabled: true, authLoading: false };
  });

  it('opens on finding a course: a labelled search and the four levels', () => {
    renderHome();
    const box = screen.getByRole('searchbox', { name: 'Course code or title' });
    // A plain GET form, so it works before the JavaScript has loaded.
    expect(box).toHaveAttribute('name', 'q');
    expect(box.closest('form')).toHaveAttribute('action', '/courses');
    const levels = within(screen.getByRole('navigation', { name: 'Courses by level' })).getAllByRole('link');
    expect(levels.map(a => a.getAttribute('href'))).toEqual([100, 200, 300, 400].map(l => `/courses#level-${l}`));
  });

  it.each([['gst 121 & more', '/courses?q=gst%20121%20%26%20more'], ['  ', '/courses']])(
    'takes a search for %j to %s inside the app',
    (text, target) => {
      renderHome();
      const box = screen.getByRole('searchbox');
      fireEvent.change(box, { target: { value: text } });
      fireEvent.submit(box.closest('form'));
      expect(screen.getByTestId('at')).toHaveTextContent(target);
    },
  );

  it('gives a non-student their own panel, without levels or course codes', () => {
    renderHome();
    const panel = screen.getByRole('heading', { name: 'Not a UniUyo student?' }).closest('section');
    expect(within(panel).getByRole('link', { name: /Try a security exercise/ })).toHaveAttribute('href', '/cybersecurity');
    expect(panel.textContent).not.toMatch(/\b[1-4]00\s?L|SIWES|\b[A-Z]{3} \d{3}\b/);
  });

  it('signs a non-student up through the security entry, a student through the plain one', () => {
    renderHome();
    expect(screen.getByRole('link', { name: 'Create a free account' })).toHaveAttribute('href', '/signin');
    expect(screen.getByRole('link', { name: 'Create a free learner account' })).toHaveAttribute('href', '/signin?learn=cybersecurity');
  });

  it('hides the account links when sign-in is not configured', () => {
    mocks.auth = { user: null, profile: null, authEnabled: false, authLoading: false };
    renderHome();
    expect(screen.queryByRole('link', { name: /Create a free/ })).not.toBeInTheDocument();
    expect(screen.getByRole('searchbox')).toBeInTheDocument();
  });

  it.each([
    [{ learning_mode: 'independent' }, 'INDEPENDENT HOME'],
    [{ learning_mode: 'university', department: 'cybersecurity', level: 200 }, 'STUDENT DASHBOARD'],
  ])('sends a signed-in %j to their own home', (profile, text) => {
    mocks.auth = { user: { id: 'u' }, profile, authEnabled: true, authLoading: false };
    renderHome();
    expect(screen.getByText(text)).toBeInTheDocument();
  });
});
