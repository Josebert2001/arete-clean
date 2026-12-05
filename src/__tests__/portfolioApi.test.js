import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ result: null }));
vi.mock('../lib/supabase', () => {
  const chain = { select: () => chain, eq: () => chain, maybeSingle: async () => mocks.result };
  return { supabase: { from: () => chain } };
});

const { loadPortfolioForExport } = await import('../utils/portfolioApi');

describe('loadPortfolioForExport', () => {
  beforeEach(() => vi.spyOn(console, 'error').mockImplementation(() => {}));

  it('is null when the table is not there yet, so the rest of the export still downloads', async () => {
    mocks.result = { data: null, error: { code: 'PGRST205', message: 'Could not find the table in the schema cache' } };
    await expect(loadPortfolioForExport('learner-a')).resolves.toBeNull();
  });

  it('is null for a learner with no portfolio', async () => {
    mocks.result = { data: null, error: null };
    await expect(loadPortfolioForExport('learner-a')).resolves.toBeNull();
  });

  it('throws on any other failure, so the export never silently leaves the portfolio out', async () => {
    mocks.result = { data: null, error: { code: '57014', message: 'canceling statement due to statement timeout' } };
    await expect(loadPortfolioForExport('learner-a')).rejects.toThrow(/portfolio/);
  });

  it('returns the saved row', async () => {
    mocks.result = { data: { handle: 'ada-okon', published: true, hidden: false, content: { name: 'Ada' }, updated_at: '2026-12-05T00:00:00Z' }, error: null };
    const row = await loadPortfolioForExport('learner-a');
    expect(row).toMatchObject({ handle: 'ada-okon', published: true });
    expect(row.content.name).toBe('Ada');
  });
});
