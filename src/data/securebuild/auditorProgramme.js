// SecureBuild Student Auditor programme — the rules and words shared by the
// builder's request panel, the auditor pages, the admin panel and the server.
//
// What an auditor may do is deliberately narrow: read what the builder shared
// inside SecureBuild and write an opinion. Never visit, scan, test or sign in
// to the builder's product (Cybercrimes Act 2015, as amended). The numbers
// here must match migrations 20261208000000 and 20261209000000
// (securebuildAuditors.test.jsx reads the SQL to check).

import { SECUREBUILD_REVIEW } from '../plans.js';
import { findingInfo } from './findings.js';
import { PAYMENT_ITEMS } from './paymentChecks.js';
import { IOT_ITEMS } from './iotChecks.js';
import { WIZARD_ITEMS, THREAT_QUESTIONS } from './auditWizard.js';
import { NDPA_ITEMS } from './ndpaChecklist.js';

export const AUDITOR_MIN_ROOMS = 12;
export const CLAIM_DAYS = 7;
export const MAX_LIVE_CLAIMS = 2;
export const SUMMARY_MIN = 20;
export const SUMMARY_MAX = 600;
export const BODY_MIN = 200;
export const BODY_MAX = 8000;
export const MOTIVATION_MIN = 20;
export const MOTIVATION_MAX = 1000;
// An auditor's first reviews wait for an admin before the builder sees them.
export const HELD_FIRST_REVIEWS = 2;
export const RETURN_NOTE_MIN = 10;
export const RETURN_NOTE_MAX = 600;

// Every one must be ticked to apply (sb_apply_auditor takes p_agreed).
export const AUDITOR_COMMITMENTS = [
  'I will review only what the builder shared inside SecureBuild.',
  'I will never visit, scan, test, sign in to or try to access the builder’s product or systems, even if I work out what it is.',
  'I will keep everything I read confidential, and will not copy, screenshot or share it.',
  'I will say what I am unsure about, and never call a product “secure”, “certified” or “passed”.',
  'I understand my access ends if I break these rules, and that misuse may be reported.',
];

export const SHARE_OPTIONS = [
  { key: 'share_scan', label: 'My latest scan results', hint: 'Grade and findings. Evidence is already masked — no secrets.' },
  { key: 'share_checklists', label: 'My payment and IoT checklist answers', hint: 'Your Yes / No / Not sure answers, without your notes.' },
  { key: 'share_audit', label: 'My guided audit answers and threat model', hint: 'Including the threat-model notes you typed in step 1.' },
  { key: 'share_ndpa', label: 'My NDPA checklist answers', hint: 'Your answers, without your notes.' },
];

export const NEVER_SHARED = 'Never shared: your project’s name, website address, repository, uploaded code, your notes, and who you are.';

export const REVIEW_DISCLAIMER = 'A student review is one supervised learner’s opinion of the material you chose to share. It is not a penetration test, an audit opinion, a certification or a guarantee of security, and the reviewer has not looked at your live product.';

export const REVIEW_TEMPLATE = `What looks good
-

The three things I would fix first, and why
1.
2.
3.

Answers that worry me ("No" or "Not sure")
-

Questions for you
-

What I could not judge from what was shared
- `;

export const STATUS_LABEL = {
  awaiting_payment: 'Waiting for payment',
  open: 'Waiting for a student auditor',
  claimed: 'A student auditor is reviewing it',
  held: 'Review written — an Areté admin is checking it before you see it',
  submitted: 'Review ready',
  cancelled: 'Cancelled',
};

/** Free while no price is set; otherwise the amount and currency. */
export function reviewPrice() {
  const { priceKobo, currency } = SECUREBUILD_REVIEW;
  return Number.isInteger(priceKobo) && priceKobo > 0 ? { priceKobo, currency, free: false } : { priceKobo: null, currency, free: true };
}

export function cleanShares(input) {
  const out = {};
  for (const { key } of SHARE_OPTIONS) out[key] = input?.[key] === true;
  return out;
}

export const sharesSomething = (shares) => SHARE_OPTIONS.some(({ key }) => shares?.[key] === true);

const ANSWER_LABEL = { yes: 'Yes', no: 'No', not_sure: 'Not sure', na: 'Does not apply' };
const LISTS = {
  payments: { label: 'Payment checks', items: PAYMENT_ITEMS },
  iot: { label: 'IoT device checks', items: IOT_ITEMS },
  wizard: { label: 'Guided audit', items: WIZARD_ITEMS },
};
const titleOf = (items, key) => items.find((i) => i.key === key)?.title ?? key;

/**
 * Turns sb_review_material()'s JSON into labelled sections for the auditor's
 * workspace: titles come from the catalogues, so the database ships only keys.
 */
export function materialSections(material) {
  const m = material && typeof material === 'object' ? material : {};
  const sections = [];
  if (m.scan) {
    const findings = Array.isArray(m.scan.findings) ? m.scan.findings : [];
    sections.push({
      key: 'scan',
      title: `Latest scan · grade ${m.scan.grade ?? '—'} (${m.scan.score ?? '—'}/100)`,
      rows: findings.map((f) => ({
        label: findingInfo(f.finding_key).title,
        value: `${f.severity}${f.status && f.status !== 'open' ? ` · marked ${f.status}` : ''}`,
        detail: f.evidence_masked ?? '',
      })),
      empty: 'The scan found nothing.',
    });
  }
  const answers = Array.isArray(m.answers) ? m.answers : [];
  for (const [list, { label, items }] of Object.entries(LISTS)) {
    const rows = answers.filter((a) => a.checklist === list);
    if (rows.length) {
      sections.push({ key: list, title: label, rows: rows.map((a) => ({ label: titleOf(items, a.item_key), value: ANSWER_LABEL[a.answer] ?? a.answer, detail: '' })) });
    }
  }
  if (m.threat_model && typeof m.threat_model === 'object') {
    const rows = THREAT_QUESTIONS
      .filter((q) => typeof m.threat_model[q.key] === 'string' && m.threat_model[q.key].trim())
      .map((q) => ({ label: q.label, value: '', detail: m.threat_model[q.key] }));
    if (rows.length) sections.push({ key: 'threat', title: 'Threat model (the builder’s own words)', rows });
  }
  if (Array.isArray(m.ndpa) && m.ndpa.length) {
    sections.push({ key: 'ndpa', title: 'NDPA checklist', rows: m.ndpa.map((a) => ({ label: titleOf(NDPA_ITEMS, a.item_key), value: ANSWER_LABEL[a.answer] ?? a.answer, detail: '' })) });
  }
  return sections;
}

/** Text a database error into what a person can act on. */
export function auditorError(error) {
  if (!error) return '';
  if (['PGRST202', '42883', 'PGRST205', '42P01'].includes(error.code)) return 'The Student Auditor programme is not set up on the database yet.';
  // Our own RAISE messages are written for people; anything else is not.
  if (['22023', '42501', 'P0002'].includes(error.code) && error.message) return error.message;
  return 'Something went wrong. Please try again.';
}
