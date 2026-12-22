import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import CapacityPanel from '../components/CapacityPanel';
import { FREE_PLAN_BYTES } from '../data/capacity';

const mocks = vi.hoisted(() => ({ rpc: vi.fn() }));
vi.mock('../lib/supabase', () => ({ supabase: { rpc: mocks.rpc } }));
afterEach(cleanup);

describe('Room left panel', () => {
  it('warns only about the limit that is close', async () => {
    mocks.rpc.mockResolvedValue({ data: { database_bytes: FREE_PLAN_BYTES.database * 0.9, storage_bytes: 0, ai_today: 12, ai_busiest_7d: 40 }, error: null });
    render(<CapacityPanel />);
    expect(await screen.findByText('450 MB of 500 MB')).toBeInTheDocument();
    expect(screen.getAllByText(/of the free plan/)).toHaveLength(1);
    expect(screen.getByText('12')).toBeInTheDocument();
  });
  it('names the file to run when the migration is missing', async () => {
    mocks.rpc.mockResolvedValue({ data: null, error: { code: 'PGRST202' } });
    render(<CapacityPanel />);
    expect(await screen.findByText('20261222050000_shared_usage_limits.sql')).toBeInTheDocument();
  });
});
