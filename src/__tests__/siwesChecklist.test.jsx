import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import Siwes from '../pages/Siwes';
import {
  SIWES_PHASES, SIWES_STORAGE_KEY, allSiwesSteps, canSeeSiwes, parseLocalDate, phaseDueDate,
} from '../data/siwesChecklist';
import { trackMeta } from '../data/trackMeta';
import { courses } from '../data/courses';

const mocks = vi.hoisted(() => ({ profile: null }));

vi.mock('../context/AuthContext', () => ({
  useAuth: () => ({ user: null, profile: mocks.profile, authLoading: false }),
}));

describe('SIWES checklist data', () => {
  const steps = allSiwesSteps();

  it('gives every step a unique id (ids are stored progress ticks)', () => {
    const ids = steps.map(s => s.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(id).toMatch(/^[a-z0-9-]+$/);
  });

  it('gives every phase and step a title and explanation', () => {
    for (const phase of SIWES_PHASES) {
      expect(phase.title).toBeTruthy();
      expect(phase.when).toBeTruthy();
      expect(phase.steps.length).toBeGreaterThan(0);
    }
    for (const s of steps) {
      expect(s.title, s.id).toBeTruthy();
      expect(s.detail?.length, s.id).toBeGreaterThan(40);
    }
  });

  it('only links Security rooms that exist', () => {
    const roomIds = new Set(trackMeta.security.moduleIndex.map(m => m.id));
    for (const s of steps.filter(s => s.rooms)) {
      for (const id of s.rooms) expect(roomIds.has(id), `${s.id} → ${id}`).toBe(true);
    }
  });

  it('only links internal pages that exist', () => {
    const slugs = new Set(courses.map(c => c.slug));
    const known = new Set(['/careers', '/tracks/security', '/siwes/projects']);
    for (const s of steps) {
      for (const { to } of s.links || []) {
        const ok = known.has(to) || (to.startsWith('/courses/') && slugs.has(to.slice('/courses/'.length)));
        expect(ok, `${s.id} → ${to}`).toBe(true);
      }
      if (s.external) expect(s.external.href).toMatch(/^https:\/\//);
    }
  });

  it('keeps the legal and no-fee warnings', () => {
    const warned = steps.filter(s => s.warning).map(s => s.id);
    expect(warned).toEqual(expect.arrayContaining(['never-pay', 'rules-of-engagement']));
    const rules = steps.find(s => s.id === 'rules-of-engagement');
    expect(rules.detail).toMatch(/written permission/);
  });
});

describe('dates', () => {
  it('parses YYYY-MM-DD as a local date and rejects junk', () => {
    const d = parseLocalDate('2027-04-05');
    expect([d.getFullYear(), d.getMonth(), d.getDate()]).toEqual([2027, 3, 5]);
    expect(parseLocalDate('soon')).toBeNull();
    expect(parseLocalDate(null)).toBeNull();
  });

  it('counts a phase back from the confirmed start', () => {
    const due = phaseDueDate({ monthsBefore: 6 }, { start: '2027-04-05' });
    expect([due.getFullYear(), due.getMonth(), due.getDate()]).toEqual([2026, 9, 5]);
  });

  it('has no date before the window is confirmed, or for during/after phases', () => {
    expect(phaseDueDate({ monthsBefore: 6 }, null)).toBeNull();
    expect(phaseDueDate({ monthsBefore: null }, { start: '2027-04-05' })).toBeNull();
  });
});

describe('who can see it', () => {
  it('allows only Cybersecurity 300 Level, and tolerates a null level', () => {
    expect(canSeeSiwes({ department: 'cybersecurity', level: 300 })).toBe(true);
    expect(canSeeSiwes({ department: 'cybersecurity', level: '300' })).toBe(true);
    expect(canSeeSiwes({ department: 'cybersecurity', level: 200 })).toBe(false);
    expect(canSeeSiwes({ department: 'dataScience', level: 300 })).toBe(false);
    expect(canSeeSiwes({ department: 'general', level: null })).toBe(false);
    expect(canSeeSiwes(null)).toBe(false);
  });
});

describe('SIWES checklist page', () => {
  beforeEach(() => localStorage.clear());
  const renderPage = () => render(<MemoryRouter><Siwes /></MemoryRouter>);

  it('shows every step to a 300L Cybersecurity student, starting at step one', () => {
    mocks.profile = { department: 'cybersecurity', level: 300 };
    renderPage();
    expect(screen.getByRole('heading', { name: 'Get ready for SIWES' })).toBeTruthy();
    expect(screen.getAllByRole('checkbox')).toHaveLength(allSiwesSteps().length);
    expect(screen.getByText(`0 of ${allSiwesSteps().length} steps done`)).toBeTruthy();
    expect(screen.getByRole('link', { name: allSiwesSteps()[0].title })).toBeTruthy();
    expect(screen.getByText('The SIWES dates have not been released yet.')).toBeTruthy();
    expect(screen.getByText(/SIWES starts after your 300 Level first-semester exams/)).toBeTruthy();
  });

  it('ticks a step, saves it, and moves "Next" on', () => {
    mocks.profile = { department: 'cybersecurity', level: 300 };
    renderPage();
    const [first, second] = allSiwesSteps();
    fireEvent.click(screen.getByLabelText(first.title));
    expect(screen.getByText(`1 of ${allSiwesSteps().length} steps done`)).toBeTruthy();
    expect(screen.getByRole('link', { name: second.title })).toBeTruthy();
    expect(JSON.parse(localStorage.getItem(SIWES_STORAGE_KEY)).completedModules).toEqual([first.id]);
  });

  it('marks rooms already solved in the Security track', () => {
    localStorage.setItem(trackMeta.security.storageKey, JSON.stringify({ completedModules: ['sec-intro'], quizScores: {} }));
    mocks.profile = { department: 'cybersecurity', level: 300 };
    renderPage();
    expect(screen.getByText('1 of 6 rooms solved')).toBeTruthy();
  });

  it('shows a polite message to anyone else', () => {
    mocks.profile = { department: 'cybersecurity', level: 100 };
    renderPage();
    expect(screen.queryByRole('heading', { name: 'Get ready for SIWES' })).toBeNull();
    expect(screen.getByText(/300 Level Cybersecurity students/)).toBeTruthy();
  });
});
