// Fill-in templates for the NDPA checklist: a privacy policy generator,
// consent wording, and breach notices (to the NDPC and to users).
// Plain text on purpose: it pastes into any CMS, email or document.
// Every template ends with the guidance-not-legal-advice line.

import { NDPA_DISCLAIMER } from './ndpaChecklist';

const clean = (v, fallback) => {
  // eslint-disable-next-line no-control-regex -- stripping control characters is the point
  const s = String(v ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, 300);
  return s || fallback;
};

export const DATA_KINDS = [
  { value: 'contact', label: 'Name, email and phone number' },
  { value: 'account', label: 'Account details and password (stored hashed)' },
  { value: 'payment', label: 'Payment records (card details are handled by our payment provider)' },
  { value: 'location', label: 'Location' },
  { value: 'device', label: 'Device and usage data (logs, analytics)' },
  { value: 'identity', label: 'Identity numbers (BVN, NIN)' },
  { value: 'health', label: 'Health information' },
];

export const PRIVACY_DEFAULTS = {
  company: '', product: '', email: '', address: '',
  kinds: ['contact', 'account', 'device'],
  purposes: 'to create and run your account, to provide the service you signed up for, to keep it secure, and to contact you about it',
  processors: 'our hosting provider, email provider and payment provider',
  location: '',
  retention: 'for as long as your account is open, and up to 2 years after it is closed unless the law requires us to keep it longer',
};

export function privacyPolicy(input, today = new Date()) {
  const v = { ...PRIVACY_DEFAULTS, ...input };
  const company = clean(v.company, '[Company name]');
  const product = clean(v.product, '[Product name]');
  const email = clean(v.email, '[privacy contact email]');
  const kinds = DATA_KINDS.filter((k) => (v.kinds ?? []).includes(k.value)).map((k) => `- ${k.label}`);
  const abroad = clean(v.location, '');
  const date = today.toISOString().slice(0, 10);

  return [
    `Privacy Policy — ${product}`,
    `Last updated: ${date}`,
    '',
    `1. Who we are`,
    `${product} is provided by ${company}${v.address ? `, ${clean(v.address, '')}` : ''}. We are responsible for the personal data described here. Contact us about anything in this policy at ${email}.`,
    '',
    `2. What we collect`,
    ...(kinds.length ? kinds : ['- [List the personal data you collect]']),
    '',
    `3. Why we use it, and on what lawful basis`,
    `We use your data ${clean(v.purposes, PRIVACY_DEFAULTS.purposes)}. We rely on our contract with you for what the service needs, on your consent for optional uses such as marketing (which you can withdraw at any time), and on legal obligations where the law requires us to keep records.`,
    '',
    `4. Who we share it with`,
    `We share data only with companies that help us run ${product}: ${clean(v.processors, PRIVACY_DEFAULTS.processors)}. They may use it only on our instructions. We do not sell your personal data.`,
    '',
    `5. Data stored outside Nigeria`,
    abroad
      ? `Some of your data is stored or processed in ${abroad}. We transfer it only with the safeguards the Nigeria Data Protection Act 2023 requires, such as contractual protections with our providers.`
      : `[Say whether any data is stored or processed outside Nigeria, where, and the safeguards in place. If none is, say so.]`,
    '',
    `6. How long we keep it`,
    `We keep your data ${clean(v.retention, PRIVACY_DEFAULTS.retention)}.`,
    '',
    `7. How we protect it`,
    `[Describe only what you actually do — for example: we use encryption in transit, restrict staff access, and run regular security checks.] No system is perfectly secure; if a breach affects you, we will tell you and the Nigeria Data Protection Commission as the law requires.`,
    '',
    `8. Your rights`,
    `You can ask us for a copy of your data, to correct it, to delete it, to restrict or object to how we use it, to receive it in a portable format, and to withdraw consent at any time. Email ${email}; we will reply within 30 days.`,
    '',
    `9. Complaints`,
    `If you are unhappy with how we handle your data, contact us first. You also have the right to complain to the Nigeria Data Protection Commission (NDPC).`,
    '',
    `10. Changes`,
    `We will update this page when our practices change and tell you about significant changes.`,
    '',
    `— ${NDPA_DISCLAIMER}`,
  ].join('\n');
}

export function consentText({ product } = {}) {
  const p = clean(product, '[Product name]');
  return [
    'Sign-up form (each box UNTICKED by default):',
    '',
    `[ ] I have read the ${p} Privacy Policy.   ← required, links to the policy`,
    `[ ] Send me product updates and offers by email or SMS. I can unsubscribe at any time.   ← optional`,
    '',
    'Save with each tick: the user id, the exact wording shown, the time, and the app version.',
    'Withdrawing must be as easy as agreeing: an "Unsubscribe" link in every message and a switch in settings.',
    '',
    `— ${NDPA_DISCLAIMER}`,
  ].join('\n');
}

export function breachNoticeToNdpc({ company, product, contact } = {}) {
  const c = clean(company, '[Company name]');
  return [
    'To: Nigeria Data Protection Commission (NDPC)',
    `Subject: Personal data breach notification — ${c}`,
    '',
    `Data controller: ${c} (${clean(product, '[Product]')})`,
    `Contact person: ${clean(contact, '[Name, role, phone, email]')}`,
    '',
    'When we became aware: [date and time]',
    'When the breach happened (if known): [date / period]',
    'What happened: [short description — e.g. a database was reachable without a password]',
    'Personal data involved: [kinds of data — e.g. names, phone numbers, BVNs]',
    'Approximate number of people affected: [number]',
    'Likely consequences for them: [e.g. phishing, fraud attempts, identity theft]',
    'What we have done: [contained how, keys rotated, access closed, logs preserved]',
    'What we will do next: [further steps, user notification, monitoring]',
    'Whether affected people have been told: [yes, when and how / not yet, and why]',
    '',
    'Send within 72 hours of becoming aware of the breach. If some facts are not known yet, send what you know and follow up.',
    '',
    `— ${NDPA_DISCLAIMER}`,
  ].join('\n');
}

export function breachNoticeToUsers({ company, product, contact } = {}) {
  const p = clean(product, '[Product name]');
  return [
    `Subject: Important: a security incident affecting your ${p} account`,
    '',
    `On [date] we discovered that [what happened, in one plain sentence].`,
    '',
    'What this means for you: [which of their data was involved, and which was not].',
    '',
    'What we have done: [contained it, secured the system, informed the Nigeria Data Protection Commission].',
    '',
    'What you should do:',
    '- Be careful with calls, SMS or emails claiming to be from us asking for codes, PINs or passwords. We will never ask for these.',
    '- [If passwords were involved:] Change your password, and anywhere else you used the same one.',
    '- [If financial data was involved:] Watch your bank statements and contact your bank about anything unusual.',
    '',
    `Questions: ${clean(contact, '[contact email / phone]')}. We are sorry this happened.`,
    '',
    `— ${clean(company, '[Company name]')}`,
  ].join('\n');
}
