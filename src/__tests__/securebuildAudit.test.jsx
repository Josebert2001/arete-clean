import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import {
  WIZARD_STEPS, WIZARD_ITEMS, THREAT_QUESTIONS, TOTAL_MINUTES, THREAT_ANSWER_MAX, THREAT_MODEL_MAX_BYTES,
  buildFixPlan, fixPlanText, cleanThreatModel, threatModelBytes, clampStep, cleanCompleted, minutesLeft, stepProgress,
} from '../data/securebuild/auditWizard';
import { PAYMENT_ITEMS } from '../data/securebuild/paymentChecks';

const PROJECT = '11111111-1111-4111-8111-111111111111';
const db = vi.hoisted(() => ({ tables: {}, wizard: null, upserts: [], upsertError: null }));

vi.mock('../lib/supabase', () => {
  const builder = (table) => {
    const filters = {};
    const b = {
      select: () => b,
      eq: (col, val) => { filters[col] = val; return b; },
      order: () => b,
      limit: () => b,
      maybeSingle: async () => {
        if (table === 'sb_wizard_progress') return { data: db.wizard, error: null };
        return { data: db.tables[table]?.[0] ?? null, error: null };
      },
      upsert: async (row) => { db.upserts.push({ table, row }); return { error: db.upsertError }; },
      then: (resolve) => {
        const rows = (db.tables[table] ?? []).filter((r) => Object.entries(filters).every(([k, v]) => !(k in r) || r[k] === v));
        return Promise.resolve({ data: rows, error: null }).then(resolve);
      },
    };
    return b;
  };
  return { supabase: { from: builder }, authHeaders: async () => ({}) };
});
vi.mock('../context/AuthContext', () => ({ useAuth: () => ({ user: { id: 'u1' } }) }));

const { default: SecureBuildAudit } = await import('../pages/securebuild/SecureBuildAudit');

const renderPage = () => render(
  <MemoryRouter initialEntries={[`/securebuild/projects/${PROJECT}/audit`]}>
    <Routes><Route path="/securebuild/projects/:id/audit" element={<SecureBuildAudit />} /></Routes>
  </MemoryRouter>,
);

beforeEach(() => {
  window.scrollTo = vi.fn();
  Object.assign(db, {
    tables: {
      sb_projects: [{ id: PROJECT, name: 'KoboPay', type: 'web', category: 'fintech' }],
      sb_scans: [],
      sb_checklist_answers: [],
      sb_findings: [],
    },
    wizard: null,
    upserts: [],
    upsertError: null,
  });
});

describe('audit wizard content', () => {
  it('has the eight steps of the brief, in order, in about 30 minutes', () => {
    expect(WIZARD_STEPS.map((s) => s.key)).toEqual(['threat', 'auth', 'input', 'data', 'scan', 'cloud', 'logging', 'plan']);
    expect(WIZARD_STEPS.map((s) => s.n)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    expect(TOTAL_MINUTES).toBeGreaterThanOrEqual(25);
    expect(TOTAL_MINUTES).toBeLessThanOrEqual(35);
  });

  it('has unique, storable keys and complete items', () => {
    const keys = WIZARD_ITEMS.map((i) => i.key);
    expect(new Set(keys).size).toBe(keys.length);
    for (const i of WIZARD_ITEMS) {
      expect(i.key).toMatch(/^[a-z0-9.-]{1,60}$/);
      expect(['critical', 'high', 'medium', 'low']).toContain(i.severity);
      for (const f of ['title', 'question', 'explain', 'fix']) expect(i[f]?.length, `${i.key}.${f}`).toBeGreaterThan(10);
      if (i.allowNa) expect(i.naHint, i.key).toBeTruthy();
      if (i.learn) expect(i.learn.path).toMatch(/^\/tracks\/security\/sec-/);
    }
    // Keys must not collide with the payments checklist's (different checklist, but one plan).
    for (const p of PAYMENT_ITEMS) expect(keys).not.toContain(p.key);
  });

  it('covers what the brief asks for in each step', () => {
    const text = (n) => WIZARD_STEPS[n - 1].items.map((i) => `${i.title} ${i.question}`).join(' ');
    expect(THREAT_QUESTIONS.map((q) => q.key)).toEqual(expect.arrayContaining(['data', 'users', 'spoofing', 'tampering', 'repudiation', 'disclosure', 'dos', 'elevation']));
    expect(text(2)).toMatch(/hash/i);
    expect(text(2)).toMatch(/two-factor/i);
    expect(text(2)).toMatch(/rate-limit/i);
    expect(text(2)).toMatch(/JWT/);
    expect(text(4)).toMatch(/HTTPS/);
    expect(text(4)).toMatch(/encrypted at rest/);
    expect(text(4)).toMatch(/backups/i);
    expect(text(6)).toMatch(/Supabase/);
    expect(text(6)).toMatch(/Firebase/);
    expect(text(6)).toMatch(/MongoDB/);
    expect(text(6)).toMatch(/S3/);
    expect(text(7)).toMatch(/NDPC within 72 hours/);
  });
});

describe('progress helpers', () => {
  it('clamps steps and cleans completed lists without NaN', () => {
    expect(clampStep(5)).toBe(5);
    for (const bad of [0, 9, -1, 2.5, 'x', null, undefined, NaN]) expect(clampStep(bad)).toBe(1);
    expect(cleanCompleted([3, 1, 3, 9, 'x', 2.5, 0, '2'])).toEqual([1, 2, 3]);
    expect(cleanCompleted(null)).toEqual([]);
    expect(minutesLeft([])).toBe(TOTAL_MINUTES);
    expect(minutesLeft([1, 2, 3, 4, 5, 6, 7, 8])).toBe(0);
    expect(stepProgress(WIZARD_STEPS[1], { 'auth.mfa': 'na', 'auth.jwt': 'bogus' }).answered).toBe(1);
    expect(stepProgress(undefined, undefined)).toEqual({ answered: 0, total: 0 });
  });

  it('keeps the threat model to known keys, capped, and under the database limit', () => {
    const big = Object.fromEntries(THREAT_QUESTIONS.map((q) => [q.key, '₦'.repeat(1000)]));
    const clean = cleanThreatModel({ ...big, money: 'maybe', hacker: 'x', data: 42 });
    expect(Object.keys(clean)).not.toContain('hacker');
    expect(Object.keys(clean)).not.toContain('money');
    expect(Object.keys(clean)).not.toContain('data');
    for (const v of Object.values(clean)) expect(v.length).toBeLessThanOrEqual(THREAT_ANSWER_MAX);
    // 10 answers of 400 three-byte characters is far over the limit; the form refuses it.
    expect(threatModelBytes(clean)).toBeGreaterThan(THREAT_MODEL_MAX_BYTES);
    // Plain-English answers at the cap fit.
    const ascii = Object.fromEntries(THREAT_QUESTIONS.filter((q) => !q.choice).map((q) => [q.key, 'a'.repeat(THREAT_ANSWER_MAX)]));
    expect(threatModelBytes(cleanThreatModel(ascii))).toBeLessThanOrEqual(THREAT_MODEL_MAX_BYTES);
    expect(cleanThreatModel(['x'])).toEqual({});
  });
});

describe('buildFixPlan', () => {
  const finding = (id, severity, status = 'open') => ({ id, finding_key: 'headers.csp_missing', severity, title: `Finding ${id}`, status });

  it('puts critical/high scan findings first, then No by severity, then Not sure', () => {
    const plan = buildFixPlan({
      answers: { 'auth.mfa': 'no', 'auth.password-hashing': 'no', 'input.sql': 'not_sure', 'input.debug': 'no', 'data.https': 'yes' },
      findings: [finding(1, 'medium'), finding(2, 'high'), finding(3, 'critical'), finding(4, 'high', 'fixed')],
    });
    const ids = plan.entries.map((e) => e.id);
    expect(ids.slice(0, 3)).toEqual(['scan:3', 'scan:2', 'wizard:auth.password-hashing']);
    expect(plan.entries.find((e) => e.id === 'wizard:input.sql').priority).toBe('next');
    expect(plan.entries.find((e) => e.id === 'wizard:auth.mfa').priority).toBe('next');
    expect(plan.entries.find((e) => e.id === 'wizard:input.debug').priority).toBe('later');
    expect(ids).not.toContain('scan:4');
    expect(ids).not.toContain('wizard:data.https');
    const nextIds = plan.entries.filter((e) => e.priority === 'next').map((e) => e.id);
    expect(nextIds.indexOf('scan:1')).toBeLessThan(nextIds.indexOf('wizard:auth.mfa'));
    expect(nextIds.indexOf('wizard:auth.mfa')).toBeLessThan(nextIds.indexOf('wizard:input.sql'));
    expect(plan.counts.now + plan.counts.next + plan.counts.later).toBe(plan.entries.length);
  });

  it('includes payment answers when the product moves money, or when any were given', () => {
    expect(buildFixPlan({ paymentAnswers: {}, threat: {} }).entries.some((e) => e.source === 'payments')).toBe(false);
    const viaThreat = buildFixPlan({ paymentAnswers: { 'webhook-signature': 'no' }, threat: { money: 'yes' } });
    expect(viaThreat.entries.find((e) => e.id === 'payments:webhook-signature')).toMatchObject({ priority: 'now', severity: 'high' });
    const viaAnswer = buildFixPlan({ paymentAnswers: { 'test-live-separation': 'no' } });
    expect(viaAnswer.entries.find((e) => e.id === 'payments:test-live-separation').priority).toBe('next');
  });

  it('counts unanswered questions, ignores N/A, and survives junk', () => {
    const plan = buildFixPlan({ answers: { 'auth.jwt': 'na' } });
    expect(plan.entries).toEqual([]);
    expect(plan.unanswered).toBe(WIZARD_ITEMS.length - 1);
    const junk = buildFixPlan({ answers: 'x', findings: [null, { finding_key: 'future.check', severity: 'weird' }] });
    expect(junk.entries[0]).toMatchObject({ source: 'scan', severity: 'info', priority: 'later' });
    expect(buildFixPlan()).toMatchObject({ entries: [], counts: { now: 0, next: 0, later: 0 } });
  });

  it('writes a text plan that names the priorities and the disclaimer', () => {
    const plan = buildFixPlan({ answers: { 'auth.password-hashing': 'no' } });
    const text = fixPlanText({ projectName: 'KoboPay', plan, date: new Date('2026-12-05T00:00:00Z') });
    expect(text).toMatch(/^SecureBuild audit fix plan — KoboPay\nGenerated 2026-12-05/);
    expect(text).toMatch(/FIX NOW \(1\)/);
    expect(text).toMatch(/not a penetration test/);
    expect(text).not.toMatch(/undefined|NaN|null/);
  });
});

describe('/securebuild/projects/:id/audit', () => {
  it('starts a new audit at step 1, with the threat model', async () => {
    renderPage();
    expect(await screen.findByRole('heading', { name: 'Threat modelling' })).toBeInTheDocument();
    expect(screen.getByText('Step 1 of 8 · about 5 min')).toBeInTheDocument();
    expect(screen.getByLabelText('What data does it hold?')).toBeInTheDocument();
  });

  it('resumes where the builder left off', async () => {
    db.wizard = { current_step: 3, completed_steps: [1, 2], threat_model: {} };
    renderPage();
    expect(await screen.findByRole('heading', { name: 'Input and the OWASP Top 10' })).toBeInTheDocument();
    expect(screen.getByText('2 of 8 steps done')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Threat modelling.*\(done\)/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Input and the OWASP Top 10/ })).toHaveAttribute('aria-current', 'step');
  });

  it('saves the threat model when a field loses focus', async () => {
    renderPage();
    const field = await screen.findByLabelText('What data does it hold?');
    fireEvent.change(field, { target: { value: '  Phone numbers and BVN  ' } });
    fireEvent.blur(field);
    await waitFor(() => expect(db.upserts).toHaveLength(1));
    expect(db.upserts[0]).toMatchObject({ table: 'sb_wizard_progress', row: { project_id: PROJECT, threat_model: { data: 'Phone numbers and BVN' } } });
  });

  it('marks a step done, moves on, and saves both', async () => {
    renderPage();
    await screen.findByRole('heading', { name: 'Threat modelling' });
    fireEvent.click(screen.getByRole('button', { name: /Mark step done and continue/ }));
    expect(await screen.findByRole('heading', { name: 'Sign-in and sessions' })).toBeInTheDocument();
    expect(db.upserts.at(-1).row).toMatchObject({ current_step: 2, completed_steps: [1] });
  });

  it('saves an answer to the wizard checklist, and offers "Does not apply" only where it fits', async () => {
    db.wizard = { current_step: 2, completed_steps: [1], threat_model: {} };
    renderPage();
    await screen.findByRole('heading', { name: 'Sign-in and sessions' });
    const hashing = screen.getByRole('group', { name: /bcrypt, Argon2 or scrypt/ });
    expect(hashing.querySelector('input[value="na"]')).not.toBeNull();
    const limit = screen.getByRole('group', { name: /login, OTP and password-reset requests limited/ });
    expect(limit.querySelector('input[value="na"]')).toBeNull();
    fireEvent.click(limit.querySelector('input[value="no"]'));
    await waitFor(() => expect(db.upserts.some((u) => u.table === 'sb_checklist_answers')).toBe(true));
    expect(db.upserts.find((u) => u.table === 'sb_checklist_answers').row).toMatchObject({ checklist: 'wizard', item_key: 'auth.rate-limit', answer: 'no' });
  });

  it('keeps the builder on the same step when saving progress fails', async () => {
    db.upsertError = { message: 'permission denied' };
    renderPage();
    await screen.findByRole('heading', { name: 'Threat modelling' });
    fireEvent.click(screen.getByRole('button', { name: /Mark step done and continue/ }));
    expect(await screen.findByRole('alert')).toHaveTextContent('permission denied');
    expect(screen.getByRole('heading', { name: 'Threat modelling' })).toBeInTheDocument();
  });

  it('step 5 points to the scanner when there is no scan', async () => {
    db.wizard = { current_step: 5, completed_steps: [], threat_model: {} };
    renderPage();
    expect(await screen.findByText(/You have not run a check yet/)).toBeInTheDocument();
  });

  it('step 8 shows the fix plan from answers, payments and the latest scan', async () => {
    db.wizard = { current_step: 8, completed_steps: [1, 2, 3, 4, 5, 6, 7], threat_model: { money: 'yes' } };
    db.tables.sb_checklist_answers = [
      { checklist: 'wizard', item_key: 'cloud.supabase-rls', answer: 'no', note: null },
      { checklist: 'payments', item_key: 'webhook-signature', answer: 'no', note: null },
    ];
    db.tables.sb_scans = [{ id: 'scan-1', status: 'done', sources: ['url'], score: 70, grade: 'C' }];
    db.tables.sb_findings = [{ id: 5, scan_id: 'scan-1', check_type: 'site', finding_key: 'headers.csp_missing', severity: 'medium', title: 'No Content-Security-Policy header', status: 'open' }];
    renderPage();
    expect(await screen.findByRole('heading', { name: /Fix now \(2\)/ })).toBeInTheDocument();
    expect(screen.getByText('Supabase: RLS is on for every table')).toBeInTheDocument();
    expect(screen.getByText('Every webhook is checked before you trust it')).toBeInTheDocument();
    expect(await screen.findByText('No Content-Security-Policy header')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Download as text/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Download PDF/ })).toBeInTheDocument();
    expect(document.body.textContent).not.toMatch(/NaN|undefined/);
  });
});
