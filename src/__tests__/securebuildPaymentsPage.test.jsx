import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { PAYMENT_ITEMS, paymentScore, paymentGaps, FINDING_ITEM } from '../data/securebuild/paymentChecks';
import { FINDINGS } from '../data/securebuild/findings';

const PROJECT = '11111111-1111-4111-8111-111111111111';

// A fake Supabase: every query records its table and filters, and resolves
// from `db` once awaited. upsert resolves from `db.upsertError`.
const db = vi.hoisted(() => ({ tables: {}, filters: [], upserts: [], upsertError: null }));

vi.mock('../lib/supabase', () => {
  const builder = (table) => {
    const filters = {};
    const b = {
      select: () => b,
      eq: (col, val) => { filters[col] = val; return b; },
      order: () => b,
      limit: () => b,
      maybeSingle: async () => ({ data: db.tables[table]?.[0] ?? null, error: null }),
      upsert: async (row) => { db.upserts.push({ table, row }); return { error: db.upsertError }; },
      then: (resolve) => {
        db.filters.push({ table, filters });
        const rows = (db.tables[table] ?? []).filter((r) => Object.entries(filters).every(([k, v]) => !(k in r) || r[k] === v));
        return Promise.resolve({ data: rows, error: null }).then(resolve);
      },
    };
    return b;
  };
  return { supabase: { from: builder }, authHeaders: async () => ({}) };
});

vi.mock('../context/AuthContext', () => ({ useAuth: () => ({ user: { id: 'u1' } }) }));

const { default: SecureBuildPayments } = await import('../pages/securebuild/SecureBuildPayments');

const renderPage = () => render(
  <MemoryRouter initialEntries={[`/securebuild/projects/${PROJECT}/payments`]}>
    <Routes><Route path="/securebuild/projects/:id/payments" element={<SecureBuildPayments />} /></Routes>
  </MemoryRouter>,
);

beforeEach(() => {
  Object.assign(db, {
    tables: {
      sb_projects: [{ id: PROJECT, name: 'KoboPay', type: 'web', category: 'fintech' }],
      sb_scans: [],
      sb_checklist_answers: [],
      sb_findings: [],
    },
    filters: [],
    upserts: [],
    upsertError: null,
  });
});

describe('payment checklist scoring', () => {
  it('counts only Yes as in place, weighted, with no NaN on odd input', () => {
    expect(paymentScore({})).toEqual({ inPlace: 0, answered: 0, total: 6, score: 0 });
    expect(paymentScore(null).score).toBe(0);
    const all = Object.fromEntries(PAYMENT_ITEMS.map((i) => [i.key, 'yes']));
    expect(paymentScore(all)).toEqual({ inPlace: 6, answered: 6, total: 6, score: 100 });
    const some = { 'secret-server-only': 'yes', idempotency: 'not_sure', 'webhook-signature': 'bogus' };
    const s = paymentScore(some);
    expect(s.inPlace).toBe(1);
    expect(s.answered).toBe(2);
    expect(Number.isFinite(s.score)).toBe(true);
  });

  it('orders gaps: No, then Not sure, then unanswered, heaviest first', () => {
    const gaps = paymentGaps({ 'test-live-separation': 'no', idempotency: 'not_sure', 'secret-server-only': 'yes' });
    expect(gaps[0].key).toBe('test-live-separation');
    expect(gaps[1].key).toBe('idempotency');
    expect(gaps.map((g) => g.key)).not.toContain('secret-server-only');
    expect(gaps).toHaveLength(5);
  });

  it('pins every payment finding to a checklist item that exists', () => {
    const paymentFindings = Object.keys(FINDINGS).filter((k) => k.startsWith('payments.'));
    expect(Object.keys(FINDING_ITEM).sort()).toEqual(paymentFindings.sort());
    for (const item of Object.values(FINDING_ITEM)) expect(PAYMENT_ITEMS.map((i) => i.key)).toContain(item);
  });
});

describe('/securebuild/projects/:id/payments', () => {
  it('lists the six checks and saves an answer to the payments checklist', async () => {
    renderPage();
    expect(await screen.findByRole('heading', { name: 'Payment checks' })).toBeInTheDocument();
    expect(screen.getAllByRole('listitem').length).toBeGreaterThanOrEqual(6);
    expect(screen.getByText(/0/, { selector: 'p.font-display' })).toBeInTheDocument();

    const group = screen.getByRole('group', { name: PAYMENT_ITEMS[0].question });
    fireEvent.click(group.querySelector('input[value="yes"]'));
    await waitFor(() => expect(db.upserts).toHaveLength(1));
    expect(db.upserts[0]).toMatchObject({
      table: 'sb_checklist_answers',
      row: { project_id: PROJECT, checklist: 'payments', item_key: 'secret-server-only', answer: 'yes' },
    });
    expect(await screen.findByText(/of 6 in place/)).toBeInTheDocument();
    expect(screen.getByText('1', { selector: 'p.font-display' })).toBeInTheDocument();
  });

  it('reads only the payments checklist, never the wizard answers', async () => {
    db.tables.sb_checklist_answers = [
      { checklist: 'payments', item_key: 'idempotency', answer: 'yes', note: null },
      { checklist: 'wizard', item_key: 'auth.mfa', answer: 'no', note: null },
    ];
    renderPage();
    await screen.findByRole('heading', { name: 'Payment checks' });
    const q = db.filters.find((f) => f.table === 'sb_checklist_answers');
    expect(q.filters).toEqual({ project_id: PROJECT, checklist: 'payments' });
    expect(screen.getByText(/1 of 6 answered/)).toBeInTheDocument();
  });

  it('rolls an answer back when the save fails', async () => {
    db.upsertError = { message: 'permission denied' };
    renderPage();
    await screen.findByRole('heading', { name: 'Payment checks' });
    const group = screen.getByRole('group', { name: PAYMENT_ITEMS[1].question });
    fireEvent.click(group.querySelector('input[value="no"]'));
    expect(await screen.findByRole('alert')).toHaveTextContent('permission denied');
    expect(group.querySelector('input[value="no"]')).not.toBeChecked();
  });

  it('shows WRONG and RIGHT code per stack, labelled in words', async () => {
    renderPage();
    await screen.findByRole('heading', { name: 'Payment checks' });
    fireEvent.click(screen.getAllByRole('button', { name: /Why this matters/ })[1]);
    expect(screen.getByText(/Wrong — do not ship this/)).toBeInTheDocument();
    expect(screen.getByText(/Right — do this instead/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('tab', { name: 'Python / Django (Flutterwave)' }));
    expect(screen.getByRole('tab', { name: 'Python / Django (Flutterwave)' })).toHaveAttribute('aria-selected', 'true');
    expect(document.body.textContent).toMatch(/verif-hash|HTTP_VERIF_HASH/i);
  });

  it('pins the latest code scan’s findings to the check they break', async () => {
    db.tables.sb_scans = [
      { id: 'scan-url', status: 'done', sources: ['url'] },
      { id: 'scan-code', status: 'done', sources: ['upload'] },
    ];
    db.tables.sb_findings = [{
      id: 9, scan_id: 'scan-code', check_type: 'payments', finding_key: 'payments.webhook_unsigned', severity: 'high',
      evidence_masked: 'server/pay.js:4 handles "charge.success", and no file we scanned checks the x-paystack-signature header.',
      location: 'server/pay.js:4', detail: {}, status: 'open',
    }];
    renderPage();
    expect(await screen.findByText(/Your latest code scan found a problem here/)).toBeInTheDocument();
    expect(screen.getByText(/flagged 1 of these checks/)).toBeInTheDocument();
    const q = db.filters.find((f) => f.table === 'sb_findings');
    expect(q.filters).toEqual({ scan_id: 'scan-code', check_type: 'payments' });
  });

  it('says a scan of the live site alone cannot see payment code', async () => {
    db.tables.sb_scans = [{ id: 'scan-url', status: 'done', sources: ['url'] }];
    renderPage();
    expect(await screen.findByText(/Upload your code or connect a GitHub repo/)).toBeInTheDocument();
    expect(document.body.textContent).not.toMatch(/NaN|undefined/);
  });
});
