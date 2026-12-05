import { describe, expect, it, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import FindingCard from '../components/securebuild/FindingCard';
import { ScoreTrend } from '../components/securebuild/ScanResults';
import { uploadExtension } from '../data/securebuild/upload';

vi.mock('../lib/supabase', () => ({ supabase: null }));

const finding = {
  id: 7, finding_key: 'headers.csp_missing', severity: 'medium', title: 'No Content-Security-Policy header',
  evidence_masked: 'No Content-Security-Policy header on the home page.', location: null, detail: {}, status: 'open',
};

describe('FindingCard', () => {
  it('leads with plain English and puts the fix behind a click', () => {
    const onStatus = vi.fn();
    render(<MemoryRouter><ul><FindingCard finding={finding} onStatus={onStatus} /></ul></MemoryRouter>);
    expect(screen.getByText('No Content-Security-Policy header')).toBeInTheDocument();
    expect(screen.queryByText('What we saw')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /No Content-Security-Policy header/ }));
    expect(screen.getByText('What we saw')).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Django' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('tab', { name: 'Laravel' }));
    expect(screen.getByText(/SecurityHeaders\.php/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Learn why this matters/ })).toHaveAttribute('href', '/tracks/security/sec-web-xss');

    fireEvent.change(screen.getByLabelText('Status'), { target: { value: 'fixed' } });
    expect(onStatus).toHaveBeenCalledWith(7, 'fixed');
  });

  it('survives a finding key it does not know', () => {
    render(<MemoryRouter><ul><FindingCard finding={{ ...finding, finding_key: 'future.check', severity: 'weird' }} /></ul></MemoryRouter>);
    expect(document.body.textContent).not.toMatch(/NaN|undefined/);
  });
});

describe('ScoreTrend', () => {
  it('shows nothing until there are two finished scans, then the change', () => {
    const { container, rerender } = render(<ScoreTrend scans={[{ id: 'a', status: 'done', score: 60 }]} />);
    expect(container).toBeEmptyDOMElement();
    rerender(<ScoreTrend scans={[
      { id: 'c', status: 'done', score: 88 },
      { id: 'b', status: 'failed', score: null },
      { id: 'a', status: 'done', score: 60 },
    ]} />);
    expect(screen.getByText(/60 → 88 \(\+28\)/)).toBeInTheDocument();
    expect(document.body.textContent).not.toMatch(/NaN/);
  });
});

describe('upload extensions', () => {
  it('maps dependency files onto the extensions storage accepts', () => {
    expect(uploadExtension('code.ZIP')).toBe('zip');
    expect(uploadExtension('composer.lock')).toBe('json');
    expect(uploadExtension('package-lock.json')).toBe('json');
    expect(uploadExtension('requirements.txt')).toBe('txt');
    expect(uploadExtension('app.exe')).toBeNull();
  });
});
