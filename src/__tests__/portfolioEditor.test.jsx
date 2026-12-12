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

  it('waits for the saved portfolio before offering the form, so an empty page cannot replace it', async () => {
    const load = deferred();
    mocks.load.mockReturnValue(load.promise);
    renderEditor();
    expect(nameField()).toBeNull();
    expect(screen.getByText('Loading your portfolio…')).toBeInTheDocument();
    await act(async () => load.resolve({ status: 'ready', row: serverRow('From account') }));
    expect(nameField()).toHaveValue('From account');
    expect(localStorage.getItem(DRAFT_KEY)).toBeNull();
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

  it('keeps the account link name when a device draft only holds the suggested one', async () => {
    localStorage.setItem(DRAFT_KEY, JSON.stringify({ doc: { name: 'Draft' }, handle: 'suggested-name' }));
    mocks.load.mockResolvedValue({ status: 'ready', row: serverRow('From account') });
    mocks.save.mockResolvedValue({ status: 'saved', row: { published: false, hidden: false } });
    renderEditor();
    await act(async () => {});
    expect(document.getElementById('pf-handle')).toHaveValue('ada-okon');
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Save' })));
    expect(mocks.save.mock.calls[0][1].handle).toBe('ada-okon');
    expect(mocks.save.mock.calls[0][1].content.name).toBe('Draft');
  });

  it('keeps a link name the learner chose on this device', async () => {
    localStorage.setItem(DRAFT_KEY, JSON.stringify({ doc: { name: 'Draft' }, handle: 'my-new-link', handleEdited: true }));
    mocks.load.mockResolvedValue({ status: 'ready', row: serverRow('From account') });
    renderEditor();
    await act(async () => {});
    expect(document.getElementById('pf-handle')).toHaveValue('my-new-link');
  });

  it('marks a link name typed here as chosen in the draft', async () => {
    mocks.load.mockResolvedValue({ status: 'ready', row: serverRow('From account') });
    renderEditor();
    await act(async () => {});
    fireEvent.change(document.getElementById('pf-handle'), { target: { value: 'ada-security' } });
    expect(JSON.parse(localStorage.getItem(DRAFT_KEY))).toMatchObject({ handle: 'ada-security', handleEdited: true });
  });

  it('can go back to the saved copy instead of the device draft', async () => {
    localStorage.setItem(DRAFT_KEY, JSON.stringify({ doc: { name: 'Draft from last visit' }, handle: 'ada-okon' }));
    mocks.load.mockResolvedValue({ status: 'ready', row: serverRow('From account') });
    renderEditor();
    await act(async () => {});
    fireEvent.click(screen.getByRole('button', { name: 'go back to the saved copy' }));
    expect(nameField()).toHaveValue('From account');
    expect(localStorage.getItem(DRAFT_KEY)).toBeNull();
    expect(screen.queryByText(/not saved to your account yet/)).toBeNull();
  });

  it('refuses to save to the account when the saved copy could not be loaded, and keeps the draft', async () => {
    mocks.load.mockResolvedValue({ status: 'error', message: 'Your saved portfolio could not be loaded. Try again in a moment.' });
    renderEditor();
    await act(async () => {});
    type('Typed after a failed load');
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Save' })));
    expect(mocks.save).not.toHaveBeenCalled();
    expect(screen.getByText(/saving now could replace it/)).toBeInTheDocument();
    expect(JSON.parse(localStorage.getItem(DRAFT_KEY)).doc.name).toBe('Typed after a failed load');
  });

  it('treats a load that throws as a failed load rather than waiting for ever', async () => {
    mocks.load.mockRejectedValue(new Error('network down'));
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    renderEditor();
    await act(async () => {});
    expect(nameField()).not.toBeNull();
    expect(screen.getByRole('alert')).toHaveTextContent('could not be loaded');
    errorSpy.mockRestore();
  });
});
