import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import Navbar from '../components/Navbar';
import { SCHEMA_MANIFEST, flattenChecks } from '../data/schemaManifest';

const FLAT = flattenChecks();

const mocks = vi.hoisted(() => ({ plan: {}, user: null, profile: null, aideScope: null, classTutor: false, queue: null, role: null, rpcCalls: [] }));
vi.mock('../context/PlanContext', () => ({ usePlan: () => mocks.plan }));
vi.mock('../context/AuthContext', () => ({
  useAuth: () => ({ user: mocks.user, profile: mocks.profile, authEnabled: false }),
}));
vi.mock('../components/useLecturer', () => ({
  useLecturer: () => ({ isLecturer: mocks.role === 'admin', isClassTutor: mocks.classTutor, role: mocks.role, repScope: null, aideScope: mocks.aideScope }),
}));
vi.mock('../components/ThemeToggle', () => ({ default: () => null }));
vi.mock('../lib/supabase', () => ({
  supabase: {
    rpc: async (name, args) => {
      mocks.rpcCalls.push(name);
      if (typeof mocks.queue === 'function') return mocks.queue(args);
      return mocks.queue ?? { data: null, error: { code: 'PGRST202', message: 'not found' } };
    },
  },
}));

beforeEach(() => {
  mocks.plan = { status: 'ready', enabled: true, isPremium: false };
  mocks.user = { id: 'student' };
  mocks.profile = null;
  mocks.aideScope = null;
  mocks.classTutor = false;
  mocks.queue = null;
  mocks.role = null;
  mocks.rpcCalls.length = 0;
});

describe('Navbar Premium link', () => {
  it.each(['/career', '/career-quiz', '/career/practice/blue'])(
    'keeps Careers (under More) active for %s while preserving existing navigation',
    (pathname) => {
      render(
        <MemoryRouter initialEntries={[pathname]}>
          <Navbar />
        </MemoryRouter>,
      );
      // Not in the main row while career saving is off; More lights up instead.
      expect(screen.queryByRole('link', { name: 'Careers' })).not.toBeInTheDocument();
      expect(screen.getByRole('button', { name: /More/ })).toHaveClass('bg-ink', 'text-cream');
      fireEvent.click(screen.getByRole('button', { name: /More/ }));
      expect(screen.getByRole('link', { name: 'Careers' })).toHaveAttribute('href', '/careers');
      expect(screen.getByRole('link', { name: 'Careers' })).toHaveClass('bg-ink', 'text-cream');
      fireEvent.click(screen.getByRole('button', { name: /More/ }));
      expect(screen.getByRole('link', { name: 'Courses' })).toHaveAttribute('href', '/courses');
      expect(screen.getByRole('link', { name: 'Code Lab' })).toHaveAttribute('href', '/lab');
      fireEvent.click(screen.getByRole('button', { name: 'Toggle menu' }));
      // The phone menu lists it in its More section.
      expect(screen.getAllByRole('link', { name: 'Careers' })).toHaveLength(1);
      expect(screen.getAllByRole('link', { name: 'Premium' })).toHaveLength(2);
    },
  );
  it.each([true, false])('offers Premium in both menus (signed in: %s)', (signedIn) => {
    if (!signedIn) mocks.user = null;
    render(
      <MemoryRouter>
        <Navbar />
      </MemoryRouter>,
    );
    expect(screen.getByRole('link', { name: 'Premium' })).toHaveAttribute('href', '/premium');
    fireEvent.click(screen.getByRole('button', { name: 'Toggle menu' }));
    expect(screen.getAllByRole('link', { name: 'Premium' })).toHaveLength(2);
  });

  it.each([{ enabled: false }, { isPremium: true }, { status: 'loading' }, { status: 'error' }])(
    'hides the offer for %j',
    (state) => {
      Object.assign(mocks.plan, state);
      render(
        <MemoryRouter>
          <Navbar />
        </MemoryRouter>,
      );
      fireEvent.click(screen.getByRole('button', { name: 'Toggle menu' }));
      expect(screen.queryByRole('link', { name: 'Premium' })).not.toBeInTheDocument();
    },
  );
});

describe('Navbar academic aide count', () => {
  const AIDE = { department: 'cybersecurity', level: '200L', academic_session: '2026/2027', active: true };

  it('counts uploads to review and reported files on the link, and marks the closed More menu', async () => {
    mocks.aideScope = AIDE;
    mocks.queue = { data: [{ waiting: 2, reported: 1 }], error: null };
    render(<MemoryRouter><Navbar /></MemoryRouter>);
    await waitFor(() => expect(screen.getByRole('button', { name: /More.*something to review/ })).toBeInTheDocument());
    fireEvent.click(screen.getByRole('button', { name: /More/ }));
    expect(screen.getByRole('link', { name: /^Academic Aide\s*, 2 uploads to review, 1 reported file$/ })).toHaveAttribute('href', '/aide');
    // The number is shown, but read out as words rather than a bare "3".
    expect(screen.getByText('3')).toHaveAttribute('aria-hidden', 'true');
    expect(mocks.rpcCalls).toEqual(['class_notes_queue_summary']);
  });

  it('shows no count when there is nothing to do, or before the migration is applied', async () => {
    mocks.aideScope = AIDE;
    mocks.queue = { data: [{ waiting: 0, reported: 0 }], error: null };
    const view = render(<MemoryRouter><Navbar /></MemoryRouter>);
    await waitFor(() => expect(mocks.rpcCalls).toHaveLength(1));
    fireEvent.click(screen.getByRole('button', { name: /More/ }));
    expect(screen.getByRole('link', { name: 'Academic Aide' })).toBeInTheDocument();
    view.unmount();

    mocks.queue = null;
    render(<MemoryRouter><Navbar /></MemoryRouter>);
    await waitFor(() => expect(mocks.rpcCalls).toHaveLength(2));
    fireEvent.click(screen.getByRole('button', { name: /More/ }));
    expect(screen.getByRole('link', { name: 'Academic Aide' })).toBeInTheDocument();
    expect(screen.queryByText(/something to review/)).not.toBeInTheDocument();
  });

  it('never asks for anyone who is not an aide in term', async () => {
    mocks.aideScope = { ...AIDE, academic_session: '2025/2026', active: false };
    render(<MemoryRouter><Navbar /></MemoryRouter>);
    fireEvent.click(screen.getByRole('button', { name: /More/ }));
    expect(mocks.rpcCalls).toEqual([]);
  });
});

describe('Navbar layout', () => {
  it.each([
    [{ department: 'cybersecurity', level: '200L', academic_session: '2026/2027', active: true }, true],
    [{ department: 'cybersecurity', level: '200L', academic_session: '2025/2026', active: false }, false],
    [null, false],
  ])('lists Academic Aide under More only during an aide\'s term (%j)', (scope, shown) => {
    mocks.aideScope = scope;
    render(<MemoryRouter><Navbar /></MemoryRouter>);
    fireEvent.click(screen.getByRole('button', { name: /More/ }));
    const link = screen.queryByRole('link', { name: 'Academic Aide' });
    if (shown) expect(link).toHaveAttribute('href', '/aide');
    else expect(link).not.toBeInTheDocument();
  });

  it.each([[true], [false]])('gives an approved class tutor Run a Class beside Classroom (tutor: %s)', (tutor) => {
    mocks.classTutor = tutor;
    render(<MemoryRouter><Navbar /></MemoryRouter>);
    fireEvent.click(screen.getByRole('button', { name: /More/ }));
    expect(screen.getByRole('link', { name: 'Classroom' })).toHaveAttribute('href', '/classroom');
    const run = screen.queryByRole('link', { name: 'Run a Class' });
    if (tutor) expect(run).toHaveAttribute('href', '/classroom/teach');
    else expect(run).not.toBeInTheDocument();
  });

  it('keeps occasional links out of the main row, under More', () => {
    render(<MemoryRouter><Navbar /></MemoryRouter>);
    expect(screen.getByRole('link', { name: 'Courses' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Check In' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /More/ }));
    for (const name of ['Check In', 'My Attendance', 'Study Planner', 'Campus Places']) {
      expect(screen.getByRole('link', { name })).toBeInTheDocument();
    }
  });

  it('shows the Cybersecurity landing link only to signed-out visitors', () => {
    render(<MemoryRouter><Navbar /></MemoryRouter>);
    expect(screen.queryByRole('link', { name: 'Cybersecurity' })).not.toBeInTheDocument();
  });

  it('keeps a signed-out visitor\'s lone extra link under More, so their longer row fits', () => {
    mocks.user = null;
    render(<MemoryRouter><Navbar /></MemoryRouter>);
    expect(screen.getByRole('link', { name: 'Cybersecurity' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Campus Places' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /More/ }));
    expect(screen.getByRole('link', { name: 'Campus Places' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Check In' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Study Planner' })).not.toBeInTheDocument();
  });

  it('gives an independent learner no university links', () => {
    mocks.profile = { learning_mode: 'independent', department: 'general', level: null };
    render(<MemoryRouter><Navbar /></MemoryRouter>);
    expect(screen.queryByRole('link', { name: 'Courses' })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Code Lab' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /More/ }));
    for (const name of ['Check In', 'My Attendance', 'Campus Places']) {
      expect(screen.queryByRole('link', { name })).not.toBeInTheDocument();
    }
  });
});

describe('Navbar missing protections count', () => {
  const open = () => fireEvent.click(screen.getByRole('button', { name: /More/ }));
  const show = () => render(<MemoryRouter><Navbar /></MemoryRouter>);
  // The database has everything except the named migrations.
  const without = (...files) => ({ p_checks }) => ({
    data: p_checks.map((_, idx) => ({ idx, present: !files.includes(SCHEMA_MANIFEST[FLAT[idx].entry].file) })),
    error: null,
  });

  it('tells an admin on any page how many protections are off, leaving out plain features', async () => {
    mocks.role = 'admin';
    mocks.queue = without('20260827000000_rate_limits.sql', '20260825000000_feedback.sql');
    show();
    expect(await screen.findByRole('button', { name: /something to review/ })).toBeInTheDocument();
    open();
    expect(screen.getByRole('link', { name: /Admin.*1 protection off/ })).toHaveAttribute('href', '/admin');
  });

  it('counts a database without the check itself', async () => {
    mocks.role = 'admin';
    show();
    await screen.findByRole('button', { name: /something to review/ });
    open();
    expect(screen.getByRole('link', { name: /Admin.*database check not set up/ })).toBeInTheDocument();
  });

  it.each([['everything is applied', without()], ['the check fails', () => ({ data: null, error: { code: '500' } })]])(
    'shows no count when %s', async (_, answer) => {
      mocks.role = 'admin';
      mocks.queue = answer;
      show();
      await waitFor(() => expect(mocks.rpcCalls).toContain('admin_schema_check'));
      open();
      expect(screen.getByRole('link', { name: 'Admin' })).toBeInTheDocument();
    });

  it('never asks for a student', async () => {
    show();
    await Promise.resolve();
    expect(mocks.rpcCalls).not.toContain('admin_schema_check');
  });
});
