// SecureBuild onboarding: the five builder-profile questions.
// The `value`s are stored in sb_profiles and are enforced by CHECK constraints
// in 20261205000000_securebuild.sql — add a value there before adding it here.
// `csv` is what the research export writes (see csvExport.js); it is kept
// separate from the on-screen label so a wording change cannot silently change
// the categories security_gap_analysis_v2.py groups on.

export const PROFILE_QUESTIONS = [
  {
    key: 'platform_found',
    question: 'How did you find us?',
    options: [
      { value: 'x', label: 'X (Twitter)', csv: 'X' },
      { value: 'nairaland', label: 'Nairaland', csv: 'Nairaland' },
      { value: 'whatsapp_telegram', label: 'WhatsApp or Telegram group', csv: 'WhatsApp/Telegram' },
      { value: 'linkedin', label: 'LinkedIn', csv: 'LinkedIn' },
      { value: 'reddit', label: 'Reddit', csv: 'Reddit' },
      { value: 'stack_overflow', label: 'Stack Overflow', csv: 'Stack Overflow' },
      { value: 'hub_unipod', label: 'A tech hub or Unipod', csv: 'Hub/Unipod' },
      { value: 'other', label: 'Somewhere else', csv: 'Other' },
    ],
  },
  {
    key: 'builder_type',
    question: 'Which best describes you?',
    options: [
      { value: 'startup_founder', label: 'Startup founder', csv: 'Startup Founder' },
      { value: 'student_developer', label: 'Student developer', csv: 'Student Developer' },
      { value: 'freelance_developer', label: 'Freelance developer', csv: 'Freelance Developer' },
      { value: 'iot_maker', label: 'IoT or hardware maker', csv: 'IoT/Hardware Maker' },
      { value: 'sme_tech_team', label: 'Part of an SME tech team', csv: 'SME Tech Team' },
    ],
  },
  {
    key: 'product_category',
    question: 'What are you building?',
    options: [
      { value: 'fintech', label: 'Fintech', csv: 'Fintech' },
      { value: 'healthtech', label: 'Healthtech', csv: 'Healthtech' },
      { value: 'edtech', label: 'Edtech', csv: 'Edtech' },
      { value: 'ecommerce', label: 'E-commerce', csv: 'E-commerce' },
      { value: 'iot_device', label: 'An IoT device', csv: 'IoT Device' },
      { value: 'agritech', label: 'Agritech', csv: 'Agritech' },
      { value: 'other', label: 'Something else', csv: 'Other' },
    ],
  },
  {
    key: 'main_concern',
    question: 'What worries you most about security right now?',
    options: [
      { value: 'ndpa_compliance', label: 'Complying with the NDPA (Nigeria Data Protection Act)', csv: 'NDPA Compliance' },
      { value: 'pentest_cost', label: 'What a security test would cost', csv: 'Pentest Cost' },
      { value: 'payment_api_security', label: 'Securing Paystack or Flutterwave payments', csv: 'Payment API Security' },
      { value: 'how_to_audit', label: 'How to audit my own product', csv: 'How to Audit' },
      { value: 'protecting_user_data', label: 'Protecting my users\' data', csv: 'Protecting User Data' },
      { value: 'iot_firmware', label: 'IoT device and firmware security', csv: 'IoT Firmware' },
      { value: 'free_tools', label: 'Free security tools I can use', csv: 'Free Tools' },
      { value: 'got_hacked', label: 'I think I have been hacked', csv: 'Got Hacked' },
      { value: 'other', label: 'Something else', csv: 'Other' },
    ],
  },
  {
    key: 'prior_audit',
    question: 'Has your product ever had a security audit?',
    options: [
      { value: 'never', label: 'Never', csv: 'Never' },
      { value: 'once', label: 'Once', csv: 'Once' },
      { value: 'regularly', label: 'Regularly', csv: 'Regularly' },
    ],
  },
];

export const CONCERN_OTHER_MAX = 200;

const BY_KEY = Object.fromEntries(PROFILE_QUESTIONS.map((q) => [q.key, q]));

/** On-screen label for a stored value; unknown values read as "Other", never undefined. */
export function profileLabel(key, value) {
  const option = BY_KEY[key]?.options.find((o) => o.value === value);
  return option ? option.label : 'Other';
}

/** CSV category for a stored value; unknown values fall back to "Other". */
export function profileCsv(key, value) {
  const option = BY_KEY[key]?.options.find((o) => o.value === value);
  return option ? option.csv : 'Other';
}

/** Returns an error message, or '' when the answers can be saved. */
export function validateProfile(answers) {
  for (const q of PROFILE_QUESTIONS) {
    if (!q.options.some((o) => o.value === answers?.[q.key])) return `Please answer: ${q.question}`;
  }
  const other = answers.concern_other ?? '';
  if (answers.main_concern === 'other' && !String(other).trim()) return 'Tell us briefly what your concern is.';
  if (String(other).length > CONCERN_OTHER_MAX) return `Keep your concern under ${CONCERN_OTHER_MAX} characters.`;
  return '';
}

// Project choices (sb_projects CHECKs).
export const PROJECT_TYPES = [
  { value: 'web_app', label: 'Web app' },
  { value: 'mobile_app', label: 'Mobile app' },
  { value: 'api', label: 'API' },
  { value: 'iot_device', label: 'IoT device' },
];

export const PROJECT_CATEGORIES = BY_KEY.product_category.options.map(({ value, label }) => ({ value, label }));

/** Returns an error message, or '' when the project can be saved. */
export function validateProject(p) {
  const name = String(p?.name ?? '').trim();
  if (!name) return 'Give your project a name.';
  if (name.length > 80) return 'Keep the name under 80 characters.';
  if (String(p?.description ?? '').length > 500) return 'Keep the description under 500 characters.';
  if (!PROJECT_TYPES.some((t) => t.value === p?.type)) return 'Choose what kind of product it is.';
  if (!PROJECT_CATEGORIES.some((c) => c.value === p?.category)) return 'Choose a category.';
  const url = String(p?.url ?? '').trim();
  if (url) {
    if (url.length > 300 || !/^https?:\/\/[^\s/]+\.[^\s/]+/i.test(url)) return 'Use the full live address, e.g. https://example.com.';
  }
  const repo = String(p?.repo_url ?? '').trim();
  if (repo && !/^https:\/\/github\.com\/[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+\/?$/.test(repo)) {
    return 'Use a public GitHub address like https://github.com/you/your-repo.';
  }
  return '';
}
