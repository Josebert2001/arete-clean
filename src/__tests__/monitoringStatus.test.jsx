import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';

const mocks = vi.hoisted(() => ({ on: vi.fn(), send: vi.fn() }));
vi.mock('../lib/sentry', () => ({ monitoringEnabled: mocks.on, sendTestAlert: mocks.send }));
import MonitoringStatus from '../components/MonitoringStatus';

describe('MonitoringStatus', () => {
  beforeEach(() => vi.clearAllMocks());
  it('says plainly when alerts are off', () => {
    mocks.on.mockReturnValue(false);
    render(<MonitoringStatus />);
    expect(screen.getByText(/nobody is told/)).toBeInTheDocument();
    expect(screen.queryByRole('button')).toBeNull();
  });
  it.each([[true, /Sent\./], [false, /did not leave/]])('reports a test alert that returns %s', async (ok, text) => {
    mocks.on.mockReturnValue(true);
    mocks.send.mockResolvedValue(ok);
    render(<MonitoringStatus />);
    fireEvent.click(screen.getByRole('button', { name: 'Send a test alert' }));
    expect(await screen.findByText(text)).toBeInTheDocument();
  });
});
