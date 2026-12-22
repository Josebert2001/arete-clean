import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import SchemaHealth from '../components/SchemaHealth';
import { SCHEMA_MANIFEST, flattenChecks } from '../data/schemaManifest';

const mocks = vi.hoisted(() => ({ answer: null, calls: [] }));

vi.mock('../lib/supabase', () => ({
  supabase: {
    rpc: async (name, args) => {
      mocks.calls.push({ name, args });
      return typeof mocks.answer === 'function' ? mocks.answer(args) : mocks.answer;
    },
  },
}));

const FLAT = flattenChecks();
const fileOf = (i) => SCHEMA_MANIFEST[FLAT[i].entry].file;
// Every check present except those belonging to the named migration files.
const allExcept = (...files) => ({ p_checks }) => ({
  data: p_checks.map((_, i) => ({ idx: i, present: !files.includes(fileOf(i)) })),
  error: null,
});
const CHECKED = SCHEMA_MANIFEST.filter((e) => e.checks.length > 0).length;

beforeEach(() => {
  mocks.calls.length = 0;
  mocks.answer = allExcept();
});

describe('SchemaHealth', () => {
  it('sends every check in the manifest to admin_schema_check', async () => {
    render(<SchemaHealth />);
    await waitFor(() => expect(mocks.calls).toHaveLength(1));
    expect(mocks.calls[0].name).toBe('admin_schema_check');
    expect(mocks.calls[0].args.p_checks).toEqual(FLAT.map((f) => f.check));
  });

  it('says so in one line when everything is applied', async () => {
    render(<SchemaHealth />);
    expect(await screen.findByText(`All ${CHECKED} checked migrations are applied.`)).toBeInTheDocument();
    expect(screen.queryByText(/Security/)).not.toBeInTheDocument();
  });

  it('lists a missing security migration first, with what is off while it is missing', async () => {
    mocks.answer = allExcept('20261203010000_class_notes.sql', '20260827000000_rate_limits.sql');
    render(<SchemaHealth />);
    expect(await screen.findByText(/2 of \d+ checked migrations are not fully applied, including 1 that turns a protection off/)).toBeInTheDocument();
    const items = within(screen.getByRole('region', { name: 'Database setup' })).getAllByRole('listitem');
    expect(items[0]).toHaveTextContent('20260827000000_rate_limits.sql');
    expect(items[0]).toHaveTextContent('Security');
    expect(items[0]).toHaveTextContent('one account can use up more of the shared AI');
    expect(items[1]).toHaveTextContent('20261203010000_class_notes.sql');
  });

  it('calls a migration with only some of its items partly applied', async () => {
    const target = FLAT.findIndex((f) => SCHEMA_MANIFEST[f.entry].file === '20260827000000_rate_limits.sql');
    mocks.answer = ({ p_checks }) => ({ data: p_checks.map((_, i) => ({ idx: i, present: i !== target })), error: null });
    render(<SchemaHealth />);
    expect(await screen.findByText(/Partly applied: 1 of 2 items are missing/)).toBeInTheDocument();
  });

  it('asks for its own migration when the function does not exist yet', async () => {
    mocks.answer = { data: null, error: { code: 'PGRST202', message: 'not found' } };
    render(<SchemaHealth />);
    expect(await screen.findByText('20261203030000_admin_schema_health.sql')).toBeInTheDocument();
  });

  it('never reads a short or empty answer as "everything is missing"', async () => {
    mocks.answer = { data: [], error: null };
    render(<SchemaHealth />);
    expect(await screen.findByText('Could not check the database setup. Please reload.')).toBeInTheDocument();
    expect(screen.queryByText(/not fully applied/)).not.toBeInTheDocument();
  });

  it('shows the full list on request, including entries that cannot be checked', async () => {
    render(<SchemaHealth />);
    fireEvent.click(await screen.findByRole('button', { name: `Show all ${SCHEMA_MANIFEST.length} migrations` }));
    expect(screen.getByText('20261103040000_retention_schedule.sql')).toBeInTheDocument();
    expect(screen.getAllByText('Not checkable').length).toBe(SCHEMA_MANIFEST.length - CHECKED);
  });

  it('checks again on request', async () => {
    render(<SchemaHealth />);
    await screen.findByText(/checked migrations are applied/);
    fireEvent.click(screen.getByRole('button', { name: 'Check again' }));
    await waitFor(() => expect(mocks.calls).toHaveLength(2));
  });
});
