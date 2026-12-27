import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import SecondStepGate, { SecondStepDevices } from '../components/SecondStep';

const mfa = vi.hoisted(() => ({
  getSecondStep: vi.fn(), startSecondStepDevice: vi.fn(), verifySecondStep: vi.fn(), removeSecondStepDevice: vi.fn(),
}));
vi.mock('../lib/supabase', () => mfa);

const phone = { id: 'f1', friendly_name: 'Phone' };
const backup = { id: 'f2', friendly_name: 'Backup' };
const wrongCode = Object.assign(new Error('Invalid TOTP code entered'), { code: 'mfa_verification_failed' });
const gate = () => render(<SecondStepGate><p>Console</p></SecondStepGate>);
const typeCode = (code) => fireEvent.change(screen.getByRole('textbox'), { target: { value: code } });

beforeEach(() => {
  vi.resetAllMocks();
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

describe('SecondStepGate', () => {
  it('shows the console to a session that passed the step', async () => {
    mfa.getSecondStep.mockResolvedValue({ passed: true, devices: [phone] });
    gate();
    expect(await screen.findByText('Console')).toBeInTheDocument();
  });

  it('asks an admin with a device for a code, and opens after a right one', async () => {
    mfa.getSecondStep.mockResolvedValueOnce({ passed: false, devices: [phone] })
      .mockResolvedValue({ passed: true, devices: [phone] });
    gate();
    await screen.findByLabelText('Six-digit code');
    expect(screen.queryByText('Console')).toBeNull();
    typeCode('123 456');
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    expect(await screen.findByText('Console')).toBeInTheDocument();
    expect(mfa.verifySecondStep).toHaveBeenCalledWith('f1', '123456');
  });

  it('accepts a code from the backup device', async () => {
    mfa.getSecondStep.mockResolvedValueOnce({ passed: false, devices: [phone, backup] })
      .mockResolvedValue({ passed: true, devices: [phone, backup] });
    mfa.verifySecondStep.mockRejectedValueOnce(wrongCode).mockResolvedValue();
    gate();
    await screen.findByLabelText('Six-digit code');
    typeCode('123456');
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    expect(await screen.findByText('Console')).toBeInTheDocument();
    expect(mfa.verifySecondStep).toHaveBeenLastCalledWith('f2', '123456');
  });

  it('stays closed and explains a wrong code', async () => {
    mfa.getSecondStep.mockResolvedValue({ passed: false, devices: [phone] });
    mfa.verifySecondStep.mockRejectedValue(wrongCode);
    gate();
    await screen.findByLabelText('Six-digit code');
    typeCode('000000');
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('That code is not right');
    expect(screen.queryByText('Console')).toBeNull();
  });

  it('walks an admin with no device through setup', async () => {
    mfa.getSecondStep.mockResolvedValueOnce({ passed: false, devices: [] })
      .mockResolvedValue({ passed: true, devices: [phone] });
    mfa.startSecondStepDevice.mockResolvedValue({ id: 'new', qrCode: 'data:image/svg+xml;utf-8,<svg/>', secret: 'ABCD' });
    gate();
    fireEvent.click(await screen.findByRole('button', { name: 'Show the code to scan' }));
    expect(await screen.findByText('ABCD')).toBeInTheDocument();
    typeCode('654321');
    fireEvent.click(screen.getByRole('button', { name: 'Finish setup' }));
    expect(await screen.findByText('Console')).toBeInTheDocument();
    expect(mfa.verifySecondStep).toHaveBeenCalledWith('new', '654321');
  });

  it('says where to turn authenticator apps on when the project has them off', async () => {
    mfa.getSecondStep.mockResolvedValue({ passed: false, devices: [] });
    mfa.startSecondStepDevice.mockRejectedValue(Object.assign(new Error('off'), { code: 'mfa_totp_enroll_not_enabled' }));
    gate();
    fireEvent.click(await screen.findByRole('button', { name: 'Show the code to scan' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Multi-Factor');
  });

  it('stays closed when the check fails, and can be retried', async () => {
    mfa.getSecondStep.mockRejectedValueOnce(new Error('offline')).mockResolvedValue({ passed: true, devices: [phone] });
    gate();
    const retry = await screen.findByRole('button', { name: 'Try again' });
    expect(screen.queryByText('Console')).toBeNull();
    fireEvent.click(retry);
    expect(await screen.findByText('Console')).toBeInTheDocument();
  });
});

describe('SecondStepDevices', () => {
  it('warns about a single device and never offers to remove it', async () => {
    mfa.getSecondStep.mockResolvedValue({ passed: true, devices: [phone] });
    render(<SecondStepDevices />);
    expect(await screen.findByText(/You have one device/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Remove' })).toBeNull();
  });

  it('removes one of two devices after a confirmation', async () => {
    mfa.getSecondStep.mockResolvedValue({ passed: true, devices: [phone, backup] });
    render(<SecondStepDevices />);
    fireEvent.click((await screen.findAllByRole('button', { name: 'Remove' }))[1]);
    expect(mfa.removeSecondStepDevice).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Confirm remove' }));
    await waitFor(() => expect(mfa.removeSecondStepDevice).toHaveBeenCalledWith('f2'));
  });
});
