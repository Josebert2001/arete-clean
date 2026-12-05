import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import Portfolio from '../pages/Portfolio';

const mocks = vi.hoisted(() => ({ load: vi.fn(), save: vi.fn() }));
vi.mock('../context/AuthContext', () => ({
  useAuth: () => ({ user: { id: 'learner-a' }, profile: { full_name: 'Ada Okon' }, authEnabled: true }),
}));
vi.mock('../components/useLearningSources', () => ({
  useLearningSources: () => ({ sources: { rooms: new Set(), labs: new Set(), ticks: new Set() }, toggleTick: () => {} }),
}));
vi.mock('../utils/portfolioApi', () => ({ loadOwnPortfolio: mocks.load, saveOwnPortfolio: mocks.save }));

const DRAFT_KEY = 'arete-portfolio-draft:learner-a';

function deferred() {
  let resolve;
  const promise = new Promise((r) => { resolve = r; });
  return { promise, resolve };
}

const serverRow = (name) => ({
  handle: 'ada-okon',
  published: false,
  hidden: false,
  content: { name, headline: '', location: '', about: '', pathway: null, links: [], projects: [], showProgress: true, achievements: {} },
});

const renderEditor = () => render(<MemoryRouter><Portfolio /></MemoryRouter>);
const nameField = () => document.getElementById('pf-name');
const type = (value) => fireEvent.change(nameField(), { target: { value } });

beforeEach(() => {
  localStorage.clear();
  mocks.load.mockReset();
  mocks.save.mockReset();
});

describe('portfolio editor: async results never overwrite newer edits', () => {
  it('shows the saved portfolio when nothing was edited and no draft is on the device', async () => {
    mocks.load.mockResolvedValue({ status: 'ready', row: serverRow('From account') });
    renderEditor();
    expect(await screen.findByDisplayValue('From account')).toBe(nameField());
  });

  it('keeps edits typed while the saved portfolio was still loading', async () => {
    const load = deferred();
    mocks.load.mockReturnValue(load.promise);
    renderEditor();
    type('Typed while loading');
    await act(async () => load.resolve({ status: 'ready', row: serverRow('From account') }));
    expect(nameField()).toHaveValue('Typed while loading');
    expect(screen.getByText(/not saved to your account yet/)).toBeInTheDocument();
    expect(JSON.parse(localStorage.getItem(DRAFT_KEY)).doc.name).toBe('Typed while loading');
  });

  it('keeps an unsaved draft from an earlier visit instead of replacing it with the saved copy', async () => {
    localStorage.setItem(DRAFT_KEY, JSON.stringify({ doc: { name: 'Draft from last visit' }, handle: 'ada-okon' }));
    mocks.load.mockResolvedValue({ status: 'ready', row: serverRow('From account') });
    renderEditor();
    await act(async () => {});
    expect(nameField()).toHaveValue('Draft from last visit');
    expect(screen.getByText(/not saved to your account yet/)).toBeInTheDocument();
  });

  it('keeps edits typed while a save was in flight, and the draft that holds them', async () => {
    mocks.load.mockResolvedValue({ status: 'ready', row: null });
    const save = deferred();
    mocks.save.mockReturnValue(save.promise);
    renderEditor();
    await act(async () => {});
    type('First version');
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    type('Second version');
    await act(async () => save.resolve({ status: 'saved', row: { published: false, hidden: false } }));
    expect(mocks.save.mock.calls[0][1].content.name).toBe('First version');
    expect(nameField()).toHaveValue('Second version');
    expect(screen.getByText(/Save again to keep them/)).toBeInTheDocument();
    expect(JSON.parse(localStorage.getItem(DRAFT_KEY)).doc.name).toBe('Second version');
  });

  it('clears the device draft once a save lands with no newer edits', async () => {
    mocks.load.mockResolvedValue({ status: 'ready', row: null });
    mocks.save.mockResolvedValue({ status: 'saved', row: { published: false, hidden: false } });
    renderEditor();
    await act(async () => {});
    type('Only version');
    expect(localStorage.getItem(DRAFT_KEY)).not.toBeNull();
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Save' })));
    expect(screen.getByText('Saved to your account.')).toBeInTheDocument();
    expect(localStorage.getItem(DRAFT_KEY)).toBeNull();
  });
});
