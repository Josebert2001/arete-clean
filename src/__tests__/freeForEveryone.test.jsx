import { afterEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { render, screen } from '@testing-library/react';
import { renderToStaticMarkup } from 'react-dom/server';

const mocks = vi.hoisted(() => ({ status: vi.fn() }));
vi.mock('../context/AuthContext', () => ({ useAuth: () => ({ user: { id: 'u1' }, authLoading: false }) }));
vi.mock('../utils/billingApi', () => ({ getBillingStatus: mocks.status }));

import { PAYMENTS_ENABLED } from '../data/plans';
import { billingEnabled } from '../../api/_lib/plan.js';
import { PlanProvider, usePlan } from '../context/PlanContext';
import HomeLanding from '../components/HomeLanding';
import CybersecurityLanding from '../components/CybersecurityLanding';
import PrivacyPolicy from '../components/PrivacyPolicy';
import TermsOfService from '../components/TermsOfService';

// Decided 30 December 2026: Areté is totally free.
describe('Areté is free', () => {
  afterEach(() => vi.unstubAllEnvs());

  it('keeps billing off even with every payment key set', () => {
    vi.stubEnv('PAYSTACK_SECRET_KEY', 'sk_live_x');
    vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY', 'x');
    vi.stubEnv('VITE_SUPABASE_URL', 'https://example.supabase.co');
    expect(PAYMENTS_ENABLED).toBe(false);
    expect(billingEnabled()).toBe(false);
  });

  it('gates nothing in the browser and never asks the server about a plan', () => {
    const Probe = () => { const p = usePlan(); return <p>{`${p.status} ${p.gatesActive}`}</p>; };
    render(<PlanProvider><Probe /></PlanProvider>);
    expect(screen.getByText('ready false')).toBeInTheDocument();
    expect(mocks.status).not.toHaveBeenCalled();
  });

  it.each([
    ['home', <HomeLanding key="h" />],
    ['cybersecurity', <CybersecurityLanding key="c" />],
    ['privacy', <PrivacyPolicy key="p" />],
    ['terms', <TermsOfService key="t" LinkAs="a" />],
  ])('offers nothing for sale on the %s page', (_name, page) => {
    expect(renderToStaticMarkup(page)).not.toMatch(/Premium|Paystack|₦/);
  });

  it('sends the old pricing address home', () => {
    expect(readFileSync('src/App.jsx', 'utf8')).toContain('path="/premium" element={<Navigate to="/" replace />}');
  });
});
