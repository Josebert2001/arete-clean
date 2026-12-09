// The research opt-out on /securebuild/start: saved with the profile, never
// dropped silently while its migration (20261209010000) is missing.

import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

const mocks = vi.hoisted(() => ({ upserts: [], replies: [], row: null }));

vi.mock('../context/AuthContext', () => ({ useAuth: () => ({ user: { id: 'u1' } }) }));
vi.mock('../lib/supabase', () => {
  const table = {
    select: () => table,
    eq: () => table,
    maybeSingle: async () => ({ data: mocks.row, error: null }),
    upsert: async (row) => { mocks.upserts.push(row); return mocks.replies.shift() ?? { error: null }; },
  };
  return { supabase: { from: () => table }, authHeaders: async () => ({}) };
});

const { default: SecureBuildStart } = await import('../pages/securebuild/SecureBuildStart.jsx');
const { isMissingOptOutColumn } = await import('../components/securebuild/useSecureBuild.js');

const MISSING = { code: 'PGRST204', message: "Could not find the 'research_opt_out' column of 'sb_profiles' in the schema cache" };

async function fillAndSubmit({ optOut }) {
  render(<MemoryRouter><SecureBuildStart /></MemoryRouter>);
  for (const id of ['sb-platform_found-x', 'sb-builder_type-startup_founder', 'sb-product_category-fintech', 'sb-main_concern-free_tools', 'sb-prior_audit-never']) {
    fireEvent.click(await screen.findByLabelText((_, el) => el?.id === id));
  }
  if (optOut) fireEvent.click(screen.getByLabelText(/Leave my answers out of the research count/));
  fireEvent.click(screen.getByRole('button', { name: /Continue/ }));
}

beforeEach(() => { mocks.upserts = []; mocks.replies = []; mocks.row = null; });

describe('research opt-out', () => {
  it('recognises only the missing-column error for this column', () => {
    expect(isMissingOptOutColumn(MISSING)).toBe(true);
    expect(isMissingOptOutColumn({ code: 'PGRST205', message: 'sb_profiles does not exist' })).toBe(false);
    expect(isMissingOptOutColumn({ code: 'PGRST204', message: "Could not find the 'other' column" })).toBe(false);
  });

  it('saves the opt-out with the answers', async () => {
    await fillAndSubmit({ optOut: true });
    await waitFor(() => expect(mocks.upserts).toHaveLength(1));
    expect(mocks.upserts[0]).toMatchObject({ user_id: 'u1', research_opt_out: true, platform_found: 'x' });
  });

  it('saves without the column while the migration is missing, if the builder did not opt out', async () => {
    mocks.replies = [{ error: MISSING }, { error: null }];
    await fillAndSubmit({ optOut: false });
    await waitFor(() => expect(mocks.upserts).toHaveLength(2));
    expect(mocks.upserts[1]).not.toHaveProperty('research_opt_out');
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('refuses rather than silently dropping an opt-out the database cannot store yet', async () => {
    mocks.replies = [{ error: MISSING }];
    await fillAndSubmit({ optOut: true });
    expect(await screen.findByRole('alert')).toHaveTextContent(/not switched on yet/);
    expect(mocks.upserts).toHaveLength(1);
  });
});
