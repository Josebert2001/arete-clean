import { describe, expect, it, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import {
  NDPA_ITEMS, NDPA_DISCLAIMER, ndpaScore, ndpaLevel, ndpaProgress, ndpaGaps,
} from '../data/securebuild/ndpaChecklist';
import {
  privacyPolicy, consentText, breachNoticeToNdpc, breachNoticeToUsers,
} from '../data/securebuild/ndpaTemplates';
import NdpaItem from '../components/securebuild/NdpaItem';
import NdpaTemplates from '../components/securebuild/NdpaTemplates';

const allYes = Object.fromEntries(NDPA_ITEMS.map((i) => [i.key, 'yes']));

describe('NDPA checklist data', () => {
  it('has unique keys that fit the database CHECK, and every item is complete', () => {
    const keys = NDPA_ITEMS.map((i) => i.key);
    expect(new Set(keys).size).toBe(keys.length);
    for (const item of NDPA_ITEMS) {
      expect(item.key).toMatch(/^[a-z0-9-]{1,40}$/);
      expect(item.weight).toBeGreaterThan(0);
      for (const field of ['title', 'question', 'explain', 'example', 'ref']) expect(item[field]?.length).toBeGreaterThan(10);
      if (item.template) expect(['privacy', 'consent', 'breach']).toContain(item.template);
    }
  });

  it('covers the topics the brief asks for', () => {
    const keys = NDPA_ITEMS.map((i) => i.key);
    for (const k of ['lawful-basis', 'consent', 'privacy-policy', 'minimisation', 'access-requests', 'correction-deletion',
      'cross-border', 'security', 'breach-plan', 'major-importance', 'retention', 'processors']) {
      expect(keys).toContain(k);
    }
  });

  it('states the 72-hour breach rule on the breach item', () => {
    const breach = NDPA_ITEMS.find((i) => i.key === 'breach-plan');
    expect(breach.ref).toMatch(/s\.40/);
    expect(breach.explain).toMatch(/72 hours/);
  });

  it('says it is guidance, not legal advice', () => {
    expect(NDPA_DISCLAIMER).toMatch(/guidance, not legal advice/);
  });
});

describe('ndpaScore', () => {
  it('is 0 with no answers and 100 with all Yes', () => {
    expect(ndpaScore({})).toBe(0);
    expect(ndpaScore(allYes)).toBe(100);
  });

  it('gives no credit for No or Not sure', () => {
    const notSure = Object.fromEntries(NDPA_ITEMS.map((i) => [i.key, 'not_sure']));
    const no = Object.fromEntries(NDPA_ITEMS.map((i) => [i.key, 'no']));
    expect(ndpaScore(notSure)).toBe(0);
    expect(ndpaScore(no)).toBe(0);
  });

  it('weights items, so the breach plan counts more than retention', () => {
    expect(ndpaScore({ 'breach-plan': 'yes' })).toBeGreaterThan(ndpaScore({ retention: 'yes' }));
    const total = NDPA_ITEMS.reduce((s, i) => s + i.weight, 0);
    expect(ndpaScore({ 'breach-plan': 'yes' })).toBe(Math.round((100 * 3) / total));
  });

  it('never returns NaN, whatever it is given', () => {
    for (const input of [undefined, null, 'yes', 42, [], { 'breach-plan': 'YES' }, { unknown: 'yes' }, { 'breach-plan': null }]) {
      const s = ndpaScore(input);
      expect(Number.isFinite(s)).toBe(true);
      expect(s).toBeGreaterThanOrEqual(0);
      expect(s).toBeLessThanOrEqual(100);
    }
  });
});

describe('ndpaLevel, ndpaProgress, ndpaGaps', () => {
  it('labels the score and survives NaN', () => {
    expect(ndpaLevel(100).label).toBe('Well prepared');
    expect(ndpaLevel(70).label).toBe('Getting there');
    expect(ndpaLevel(40).label).toBe('Early stages');
    expect(ndpaLevel(0).label).toBe('Just starting');
    expect(ndpaLevel(NaN).label).toBe('Just starting');
  });

  it('counts only valid answers as answered', () => {
    expect(ndpaProgress({ consent: 'yes', security: 'not_sure', retention: 'maybe', bogus: 'yes' }))
      .toEqual({ answered: 2, total: NDPA_ITEMS.length });
    expect(ndpaProgress(null).answered).toBe(0);
  });

  it('lists the heaviest gaps first and none when all are Yes', () => {
    const gaps = ndpaGaps({});
    expect(gaps).toHaveLength(NDPA_ITEMS.length);
    for (let i = 1; i < gaps.length; i++) expect(gaps[i - 1].weight).toBeGreaterThanOrEqual(gaps[i].weight);
    expect(ndpaGaps(allYes)).toEqual([]);
  });

  it('starts with breach readiness, and puts a known gap before a doubt or a blank', () => {
    expect(ndpaGaps({}).slice(0, 3).map((g) => g.key)).toEqual(['breach-plan', 'security', 'lawful-basis']);
    expect(ndpaGaps({ 'privacy-policy': 'no', 'security': 'not_sure' }).slice(0, 3).map((g) => g.key))
      .toEqual(['privacy-policy', 'security', 'breach-plan']);
  });
});

describe('NDPA templates', () => {
  it('fills a privacy policy from the inputs, and placeholders where blank', () => {
    const text = privacyPolicy({ company: 'Kobo Labs Ltd', product: 'KoboPay', email: 'privacy@kobo.test', kinds: ['contact', 'identity'], location: 'the EU' }, new Date('2026-12-05T00:00:00Z'));
    expect(text).toMatch(/Privacy Policy — KoboPay/);
    expect(text).toMatch(/Last updated: 2026-12-05/);
    expect(text).toMatch(/Kobo Labs Ltd/);
    expect(text).toMatch(/Identity numbers \(BVN, NIN\)/);
    expect(text).not.toMatch(/Health information/);
    expect(text).toMatch(/stored or processed in the EU/);
    expect(text).toMatch(/Nigeria Data Protection Commission/);
    expect(text).toMatch(/guidance, not legal advice/);

    const blank = privacyPolicy({});
    expect(blank).toMatch(/\[Company name\]/);
    expect(blank).toMatch(/\[Say whether any data is stored or processed outside Nigeria/);
    expect(blank).not.toMatch(/undefined|null|NaN/);
  });

  it('strips control characters from inputs', () => {
    expect(privacyPolicy({ product: 'Bad\u0000\nName' })).toMatch(/Privacy Policy — Bad {2}Name/);
  });

  it('consent wording is unticked opt-in, and breach notices carry the 72-hour rule and a contact', () => {
    expect(consentText({ product: 'KoboPay' })).toMatch(/UNTICKED/);
    const ndpc = breachNoticeToNdpc({ company: 'Kobo Labs Ltd', contact: 'Ada, DPO, ada@kobo.test' });
    expect(ndpc).toMatch(/72 hours/);
    expect(ndpc).toMatch(/Ada, DPO/);
    expect(breachNoticeToUsers({})).toMatch(/\[Product name\]/);
    for (const t of [consentText(), breachNoticeToNdpc(), breachNoticeToUsers()]) expect(t).not.toMatch(/undefined|NaN/);
  });
});

describe('NdpaItem', () => {
  const item = NDPA_ITEMS.find((i) => i.key === 'breach-plan');

  it('saves the chosen answer and puts the explanation behind a click', async () => {
    const onAnswer = vi.fn().mockResolvedValue('');
    const onTemplate = vi.fn();
    render(<ol><NdpaItem item={item} index={8} response={undefined} onAnswer={onAnswer} onTemplate={onTemplate} /></ol>);
    expect(screen.queryByText(/Example:/)).not.toBeInTheDocument();

    fireEvent.click(screen.getByLabelText('Not sure'));
    await waitFor(() => expect(onAnswer).toHaveBeenCalledWith('breach-plan', 'not_sure', ''));

    fireEvent.click(screen.getByRole('button', { name: /Why this matters/ }));
    expect(screen.getByText(/Example:/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Open the template/ }));
    expect(onTemplate).toHaveBeenCalledWith('breach');
  });

  it('shows the save error', async () => {
    const onAnswer = vi.fn().mockResolvedValue('permission denied');
    render(<ol><NdpaItem item={item} index={0} response={{ answer: 'no', note: '' }} onAnswer={onAnswer} onTemplate={() => {}} /></ol>);
    expect(screen.getByLabelText('No')).toBeChecked();
    fireEvent.click(screen.getByLabelText('Yes'));
    expect(await screen.findByRole('alert')).toHaveTextContent('permission denied');
  });
});

describe('NdpaTemplates', () => {
  it('generates text from the form and switches template', () => {
    render(<NdpaTemplates productName="KoboPay" />);
    const output = screen.getByLabelText(/Privacy policy — edit it/);
    expect(output.value).toMatch(/Privacy Policy — KoboPay/);
    fireEvent.change(screen.getByLabelText('Company or business name'), { target: { value: 'Kobo Labs Ltd' } });
    expect(output.value).toMatch(/provided by Kobo Labs Ltd/);
    fireEvent.click(screen.getByLabelText('Health information'));
    expect(output.value).toMatch(/Health information/);

    fireEvent.click(screen.getByRole('tab', { name: 'Breach notice to NDPC' }));
    expect(screen.getByLabelText(/Breach notice to NDPC — edit it/).value).toMatch(/72 hours/);
  });
});
