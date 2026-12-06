// SecureBuild NDPA readiness checklist — the Nigeria Data Protection Act 2023,
// in plain English, for builders who are not lawyers.
//
// GUIDANCE, NOT LEGAL ADVICE. Section references are to the NDPA 2023 and were
// checked against secondary guides, not the gazetted text; have a Nigerian data
// protection lawyer review this file before relying on it commercially. The
// NDPC's General Application and Implementation Directive (GAID, 2025) adds
// detail on registration, DPOs and compliance audit returns.
//
// `key`s are stored in sb_ndpa_responses — add new ones, never rename.
// Answers are yes / no / not_sure. An item that does not apply to the product
// is answered Yes (each `explain` says so), which keeps the schema to three
// values and the score honest: nothing is skipped silently.

export const NDPA_DISCLAIMER = 'This checklist is guidance, not legal advice. It does not replace advice from a qualified Nigerian data protection lawyer or a licensed Data Protection Compliance Organisation (DPCO).';

export const NDPA_ITEMS = [
  {
    key: 'lawful-basis', weight: 3, ref: 'NDPA 2023, s.25',
    title: 'You know why you are allowed to use each kind of personal data',
    question: 'For every kind of personal data you collect, do you know which lawful basis you rely on?',
    explain: 'The NDPA lets you process personal data only on a lawful basis: consent, a contract with the person, a legal obligation, protecting someone\'s life, a public-interest task, or your legitimate interests (balanced against theirs). You need to know which one applies to each kind of data before you collect it.',
    example: 'A delivery app uses "contract" for the customer\'s address (it cannot deliver without it), and "consent" for marketing SMS.',
  },
  {
    key: 'consent', weight: 2, ref: 'NDPA 2023, s.26',
    title: 'Consent is clear, recorded and easy to withdraw',
    question: 'Where you rely on consent, is it a clear opt-in, recorded with a date, and as easy to withdraw as to give? (Answer Yes if you never rely on consent.)',
    explain: 'Consent must be freely given, specific, informed and unambiguous. Silence, pre-ticked boxes or "by using this app you agree" do not count. You must be able to show when and how someone agreed, and let them change their mind.',
    example: 'An unticked checkbox: "Send me offers by SMS", saved with the time it was ticked, and an "Unsubscribe" link in every message.',
    template: 'consent',
  },
  {
    key: 'privacy-policy', weight: 3, ref: 'NDPA 2023, s.27',
    title: 'A plain-language privacy policy, before sign-up',
    question: 'Can users read a privacy policy before they give you their data, written so a non-lawyer understands it?',
    explain: 'People must be told who you are and how to contact you, what you collect and why, the lawful basis, who you share it with, whether it leaves Nigeria, how long you keep it, their rights, and that they can complain to the Nigeria Data Protection Commission (NDPC).',
    example: 'A "Privacy" link on the sign-up screen and in the app menu, opening a one-page policy in plain English.',
    template: 'privacy',
  },
  {
    key: 'minimisation', weight: 2, ref: 'NDPA 2023, s.24',
    title: 'You collect only what you need',
    question: 'Is every field you collect actually needed for the purpose you told users about?',
    explain: 'Data you never collect can never leak. Collecting BVNs, NIN, date of birth or contacts "just in case" turns an ordinary breach into a serious one — and loan apps reading phone contacts is exactly what the NDPC has acted on.',
    example: 'A tutoring app asks for a first name and email, not a home address and NIN.',
  },
  {
    key: 'access-requests', weight: 2, ref: 'NDPA 2023, ss.34 and 38',
    title: 'People can get a copy of their data',
    question: 'If a user asks for a copy of the personal data you hold about them, can you give it to them?',
    explain: 'Users have a right to access their data and, in many cases, to receive it in a common, machine-readable format so they can take it elsewhere.',
    example: 'A "Download my data" button in settings, or a documented process an admin can follow within a set number of days.',
  },
  {
    key: 'correction-deletion', weight: 2, ref: 'NDPA 2023, ss.34–36',
    title: 'People can correct, delete or object',
    question: 'Can users have wrong data corrected, ask you to delete their data, and object to processing such as marketing?',
    explain: 'Users can ask you to fix inaccurate data, erase data you no longer have a reason to keep, and object to some processing. You need a way to receive these requests and act on them.',
    example: 'A "Delete my account" option that really deletes or anonymises the data, not just hides the profile.',
  },
  {
    key: 'retention', weight: 1, ref: 'NDPA 2023, s.24',
    title: 'You delete data when you no longer need it',
    question: 'Do you have a written retention period for each kind of data, and do you actually delete it when that ends?',
    explain: 'Personal data should be kept only as long as the purpose needs. Old data sitting in a database or backup is pure risk.',
    example: 'Inactive accounts are deleted after 2 years; server logs after 90 days; financial records kept as long as tax law requires.',
  },
  {
    key: 'security', weight: 3, ref: 'NDPA 2023, s.39',
    title: 'Appropriate security measures are in place',
    question: 'Have you put appropriate technical and organisational security in place — encryption, access control, backups, and regular testing?',
    explain: 'The NDPA requires security that fits the risk: encryption in transit and at rest, limiting who can access data, backups you have tested, and checking your defences regularly. SecureBuild\'s scan covers part of the "regular testing" — fix what it finds.',
    example: 'HTTPS everywhere, passwords hashed with bcrypt or argon2, admin access with 2-step verification, a database that is not open to the internet.',
  },
  {
    key: 'breach-plan', weight: 3, ref: 'NDPA 2023, s.40',
    title: 'You could report a breach to the NDPC within 72 hours',
    question: 'If you discovered a data breach tomorrow, do you know who decides, what to collect, and how to notify the NDPC within 72 hours?',
    explain: 'A breach likely to put people\'s rights at risk must be reported to the NDPC within 72 hours of becoming aware of it. If the risk to people is high, you must tell them too, without delay. The notice needs a contact person, the likely consequences, and what you are doing about it.',
    example: 'A one-page plan: who is in charge, how to contain it, the NDPC notice template below, and a user-notice template.',
    template: 'breach',
  },
  {
    key: 'processors', weight: 2, ref: 'NDPA 2023, s.29',
    title: 'Written agreements with the companies that handle your data',
    question: 'Do you have written terms with every service that processes personal data for you — hosting, email, SMS, payments, analytics?',
    explain: 'When another company processes personal data on your behalf, you remain responsible. You need written terms that bind them to protect it, and you should know who they are.',
    example: 'A list of your processors (e.g. your cloud host, email provider, SMS gateway, Paystack) and their data processing agreements, saved in one folder.',
  },
  {
    key: 'cross-border', weight: 2, ref: 'NDPA 2023, ss.41–43',
    title: 'Data that leaves Nigeria has a lawful basis and safeguards',
    question: 'If personal data is stored or processed outside Nigeria (most cloud hosting is), have you recorded the basis and safeguards for that transfer? (Answer Yes if all data stays in Nigeria.)',
    explain: 'Personal data may leave Nigeria only where the destination gives adequate protection or appropriate safeguards are in place (such as contract clauses), or another basis the Act allows applies. Cross-border transfer was one of the issues in the NDPC\'s MultiChoice decision.',
    example: 'A note recording that your database is hosted in the EU, that your provider\'s data processing agreement includes standard contractual clauses, and that your privacy policy says so.',
  },
  {
    key: 'sensitive-data', weight: 2, ref: 'NDPA 2023, s.30',
    title: 'Sensitive data has extra protection',
    question: 'If you handle sensitive data — health, biometrics, genetic data, religious or political beliefs, sexual life, ethnic origin — do you have an explicit lawful condition and stronger protection? (Answer Yes if you do not.)',
    explain: 'Sensitive personal data needs a stronger justification (usually explicit consent or a specific legal ground) and tighter security, because harm from a leak is greater.',
    example: 'A health app encrypts records at rest, restricts staff access by role, and asks explicit consent for each use.',
  },
  {
    key: 'children', weight: 1, ref: 'NDPA 2023, s.31',
    title: 'Children\'s data needs a parent or guardian\'s consent',
    question: 'If children (under 18) may use your product, do you get a parent\'s or guardian\'s consent and check age appropriately? (Answer Yes if your product is not for children.)',
    explain: 'Section 31 says that where you rely on consent and the person is a child, you need the consent of a parent or legal guardian, and appropriate ways to verify age. Treat anyone under 18 as a child: 18 is the age in Nigeria\'s Child Rights Act 2003, and older guidance that used 13 is not a safe basis without a lawyer\'s advice.',
    example: 'An edtech app for secondary schools collects a parent\'s consent before creating a student account.',
  },
  {
    key: 'dpia', weight: 1, ref: 'NDPA 2023, s.28',
    title: 'High-risk processing is assessed first',
    question: 'Before starting processing likely to be high-risk (large-scale, sensitive, tracking, automated decisions), do you do a data privacy impact assessment?',
    explain: 'A data privacy impact assessment (DPIA) describes the processing, weighs its necessity and risks to people, and records how you reduce those risks. It is required where processing is likely to result in high risk.',
    example: 'A credit-scoring feature that uses phone data gets a written DPIA before launch.',
  },
  {
    key: 'major-importance', weight: 2, ref: 'NDPA 2023, ss.32 and 44; GAID 2025',
    title: 'You know whether you are "of major importance"',
    question: 'Have you checked whether you are a data controller or processor "of major importance" — and, if you are, registered with the NDPC, appointed a Data Protection Officer and filed compliance audit returns?',
    explain: 'Organisations the NDPC classes as "of major importance" (based mainly on how many people\'s data they process and the sector — banks, insurers, telcos and similar are typically included) must register with the NDPC, designate a Data Protection Officer, and file annual compliance audit returns through a licensed DPCO. The thresholds are set by the NDPC; check its current guidance.',
    example: 'A fintech processing data of tens of thousands of customers checks the NDPC thresholds, registers, appoints a DPO and engages a DPCO for its annual audit.',
  },
];

export const NDPA_ANSWERS = [
  { value: 'yes', label: 'Yes' },
  { value: 'no', label: 'No' },
  { value: 'not_sure', label: 'Not sure' },
];

/**
 * Readiness score: the share of the checklist's weight answered Yes.
 * "No", "Not sure" and unanswered items all score nothing — "not sure" is a
 * gap until it is checked. Unknown keys and answers are ignored.
 * @param {Record<string, string>} answers  item key → 'yes' | 'no' | 'not_sure'
 */
export function ndpaScore(answers) {
  const a = answers && typeof answers === 'object' ? answers : {};
  const total = NDPA_ITEMS.reduce((s, i) => s + i.weight, 0);
  const got = NDPA_ITEMS.reduce((s, i) => s + (a[i.key] === 'yes' ? i.weight : 0), 0);
  return Math.round((100 * got) / total);
}

export function ndpaLevel(score) {
  const s = Number.isFinite(score) ? score : 0;
  if (s >= 85) return { label: 'Well prepared', tone: 'moss' };
  if (s >= 60) return { label: 'Getting there', tone: 'ember' };
  if (s >= 30) return { label: 'Early stages', tone: 'rust' };
  return { label: 'Just starting', tone: 'rust' };
}

export function ndpaProgress(answers) {
  const a = answers && typeof answers === 'object' ? answers : {};
  const answered = NDPA_ITEMS.filter((i) => ['yes', 'no', 'not_sure'].includes(a[i.key])).length;
  return { answered, total: NDPA_ITEMS.length };
}

// Among items of equal weight, the ones a breach turns into a legal problem
// fastest: knowing why you hold the data, protecting it, and being able to
// report within 72 hours.
const FIRST_AMONG_EQUALS = ['breach-plan', 'security', 'lawful-basis'];
// A known gap ("No") before a doubt ("Not sure") before a question not yet answered.
const ANSWER_ORDER = { no: 0, not_sure: 1 };

/**
 * The gaps, most important first: items not answered Yes, by weight, then
 * by how certain the gap is, then breach readiness before the rest.
 */
export function ndpaGaps(answers) {
  const a = answers && typeof answers === 'object' ? answers : {};
  const rank = (i) => {
    const p = FIRST_AMONG_EQUALS.indexOf(i.key);
    return p === -1 ? FIRST_AMONG_EQUALS.length : p;
  };
  return NDPA_ITEMS.filter((i) => a[i.key] !== 'yes').sort((x, y) => (
    y.weight - x.weight
    || (ANSWER_ORDER[a[x.key]] ?? 2) - (ANSWER_ORDER[a[y.key]] ?? 2)
    || rank(x) - rank(y)
  ));
}
