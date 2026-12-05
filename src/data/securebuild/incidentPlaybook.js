// "I got hacked" — the incident playbook at /securebuild/incident.
//
// Public, and prerendered, because the person who needs it is often not
// signed in, may not trust their own accounts, and is searching in a panic.
// Plain data so the page, the static preview and the text download all print
// the same words.
//
// Phase and step ids are stored (ticks in localStorage under
// INCIDENT_STORAGE_KEY) — add new ones, never rename.
//
// The two 72-hour duties come from the Nigeria Data Protection Act 2023
// (s.40) and the Cybercrimes (Prohibition, Prevention, etc.) (Amendment) Act
// 2024 (s.21). Guidance, not legal advice, and not yet reviewed by a lawyer.

export const INCIDENT_TITLE = 'I got hacked — what to do now | SecureBuild';
export const INCIDENT_DESCRIPTION = 'A step-by-step playbook for Nigerian startups and builders after a hack or data leak: stop the damage, rotate keys, keep the evidence, and notify the NDPC and your CERT within 72 hours.';

export const INCIDENT_STORAGE_KEY = 'securebuild-incident-v1';
export const DEADLINE_HOURS = 72;

export const PLAYBOOK_DISCLAIMER = 'This playbook is guidance, not legal advice. It was written from the Nigeria Data Protection Act 2023 and the Cybercrimes (Amendment) Act 2024 as published and has not been reviewed by a lawyer. For a serious breach, get advice from a Nigerian data protection lawyer or a licensed Data Protection Compliance Organisation (DPCO) as well.';

export const NGCERT = {
  name: 'Nigeria Computer Emergency Response Team (ngCERT)',
  form: 'https://cert.gov.ng/incident-report',
  email: 'incident@cert.gov.ng',
};

// The two deadline kinds a step can carry.
export const DEADLINES = {
  ndpc: { label: 'Notify the NDPC', law: 'NDPA 2023, s.40' },
  cert: { label: 'Report to your sector CERT or ngCERT', law: 'Cybercrimes (Amendment) Act 2024, s.21' },
};

const step = (id, title, body, extra = {}) => ({ id, title, body, ...extra });

export const RIGHT_NOW = [
  'Money still moving? Call your bank and pause transfers and payouts in your Paystack or Flutterwave dashboard first.',
  'Data still leaking? Put the app into maintenance mode or take that part offline.',
  'Then work through the steps below in order. Do not wipe anything yet.',
];

export const PHASES = [
  {
    id: 'first-hour',
    title: 'The first hour: stop the damage, keep the evidence',
    steps: [
      step('write-down-time', 'Write down when you found out, and how',
        'Both 72-hour deadlines run from when you became aware, not from when the attack began. Enter that time at the top of this page. Note what you saw: an alert, a customer’s message, strange payments, a changed page.'),
      step('do-not-wipe', 'Do not wipe or rebuild anything yet',
        'Deleting the server, restoring a backup over it or “cleaning up” destroys the record of how they got in — and without that you cannot be sure the hole is closed. Take a database backup, a disk snapshot or a copy of the files first.'),
      step('contain', 'Cut off the attacker’s access',
        'Disable accounts that were taken over, block the attacker’s IP addresses at your host or firewall, and put the affected part into maintenance mode if it is still leaking data or money. Containing is not the same as deleting: switch things off, do not remove them.'),
      step('clean-device', 'Change admin passwords from a clean device',
        'If your own laptop or phone may be compromised, a new password typed on it goes straight to the attacker. From another device, change the passwords for your email first (it can reset everything else), then your domain registrar, hosting, GitHub, cloud and payment dashboards. Turn on two-factor sign-in and sign out every other session.'),
      step('one-lead', 'Pick one person to lead, and keep a timeline',
        'One person decides. Keep a shared document of time-stamped entries: what was seen, what was done, by whom. You will need it for the NDPC notice, the CERT report and your own review.'),
    ],
  },
  {
    id: 'rotate',
    title: 'Rotate every key the attacker could have seen',
    steps: [
      step('rotate-order', 'Close the way in before you rotate',
        'If the attacker can still read your server or repository, they will read the new keys too. Rotate once the entry point is closed — and again later if you are not sure it was.'),
      step('rotate-payments', 'Payment keys: Paystack and Flutterwave',
        'Generate new secret keys in the dashboard, put them in your server’s environment variables, redeploy, and confirm the old key no longer works. Check the webhook URL has not been changed, and look for transfer recipients, payout accounts or team members you do not recognise.'),
      step('rotate-cloud', 'Cloud, database and messaging keys',
        'Supabase service-role key and JWT secret, Firebase service accounts, AWS or Google Cloud access keys, database passwords, and email or SMS API keys (Termii, Twilio, Mailgun…). Delete any key you do not recognise.'),
      step('rotate-code', 'Code and deployment access',
        'GitHub tokens and deploy keys, CI secrets, Vercel or Netlify tokens, and SSH keys on your servers. Remove collaborators, OAuth apps and SSH keys you do not recognise. A secret ever committed to git is still in its history after the file is deleted — treat it as leaked.'),
      step('persistence', 'Look for what they left behind',
        'New admin users or changed roles, new API keys, scheduled jobs, unknown files on the server, changed DNS records, email forwarding rules and new webhook endpoints. Attackers leave a way back in.'),
    ],
  },
  {
    id: 'evidence',
    title: 'Keep the evidence',
    steps: [
      step('export-logs', 'Export logs before they disappear',
        'Hosting platforms often keep logs for only hours or days. Download your hosting, database, sign-in and payment-dashboard logs now, plus Cloudflare or firewall logs if you use them.'),
      step('screenshots', 'Take screenshots with the time showing',
        'Changed pages, ransom notes, suspicious transactions, and any message from the attacker.'),
      step('ransom', 'If there is a ransom demand, do not pay in a panic',
        'Paying does not guarantee your data back or deleted, and it marks you as someone who pays. Do not reply. Keep the message and include it in your reports.'),
      step('store-safely', 'Keep the copies where the attacker cannot reach them',
        'Offline, or in a separate account they never had access to. Note who handled each copy.'),
    ],
  },
  {
    id: 'assess',
    title: 'Work out what was affected',
    steps: [
      step('what-data', 'Which personal data was involved?',
        'Names, phone numbers, emails, BVNs or NINs, addresses, passwords (hashed or not?), card or bank details, health information. Was it encrypted? Was it copied, or only reachable?'),
      step('how-many', 'How many people, and who?',
        'A rough number now is enough; you can correct it later. Note whether children or sensitive data are involved.'),
      step('risk', 'Could it harm those people?',
        'If the data could lead to fraud, identity theft, scam calls, money loss or embarrassment, treat the breach as notifiable to the NDPC. If the risk to them is high, they must be told too. When unsure, treat it as notifiable.'),
      step('processor', 'Are you holding the data for another company?',
        'If you process data on behalf of a client (you built or run their system), tell that client straight away. As the data controller, they notify the NDPC — but they need your facts to do it.'),
    ],
  },
  {
    id: 'report',
    title: 'Tell the people who must know',
    steps: [
      step('ndpc', 'Notify the NDPC within 72 hours',
        'Under section 40 of the Nigeria Data Protection Act 2023, when a breach is likely to put people’s rights and freedoms at risk, the data controller must notify the Nigeria Data Protection Commission within 72 hours of becoming aware of it. Send what you know now and follow up with the rest. The notice template is below.',
        { deadline: 'ndpc' }),
      step('users', 'Tell the affected users',
        'Where the risk to them is high, tell them without undue delay, in plain language: what happened, which of their data, what you have done, and what they should do now. The notice template is below.'),
      step('cert', 'Report the cyber incident within 72 hours',
        'The Cybercrimes (Amendment) Act 2024 (section 21) requires cyber attacks on a computer system or network to be reported within 72 hours. Report through your sector’s CERT or Security Operations Centre where there is one; otherwise report to ngCERT.',
        { deadline: 'cert', contact: 'ngcert' }),
      step('money', 'If money was stolen',
        'Call your bank and your payment provider at once — a transfer reported quickly can sometimes still be held. Report the fraud to the Nigeria Police Force National Cybercrime Centre (NPF-NCCC).'),
      step('others', 'Others you may owe a notice',
        'Your sector regulator (for example the CBN for a licensed fintech), clients whose contracts require notice, your insurer, and any partner whose keys or data were exposed.'),
    ],
  },
  {
    id: 'recover',
    title: 'Recover and close the hole',
    steps: [
      step('fix-cause', 'Fix the way in before going back online',
        'Patch the vulnerable dependency, lock the open database, remove the leaked key from the code — whatever the evidence says. Going back online with the hole open invites a second attack.'),
      step('restore', 'Restore from a backup you know is clean',
        'Use a backup taken before the attack began, and check it does not contain the attacker’s users, files or changes.'),
      step('rescan', 'Run SecureBuild again',
        'Scan the live site and the code, and check that no leaked key is still in the repository.',
        { link: { href: '/securebuild/projects', label: 'Open your projects' } }),
      step('watch', 'Watch closely for the next two weeks',
        'Set alerts for admin sign-ins, new admin users, payouts and key changes. Attackers often try to come back.'),
    ],
  },
  {
    id: 'after',
    title: 'Afterwards',
    steps: [
      step('record', 'Keep a record of the breach',
        'What happened, its effects, what you did, and which notices you sent and when. The NDPC can ask to see it.'),
      step('review', 'Write a short review, without blame',
        'How they got in, what slowed you down, and the three changes that would have stopped it or caught it sooner.'),
      step('plan', 'Write the plan you wish you had had',
        'One page: who leads, how to rotate every key and sign everyone out, where the backups are, and who notifies the NDPC and users. The guided audit walks you through it.',
        { link: { href: '/securebuild/projects', label: 'Start the guided audit' } }),
    ],
  },
];

export const ALL_STEP_IDS = PHASES.flatMap((p) => p.steps.map((s) => `${p.id}.${s.id}`));

// ── Saved state (this device only) ─────────────────────────────────────────

// Parses an <input type="datetime-local"> value ("2026-12-05T14:30") as local
// time. Anything else, or a time more than a day in the future, is no time.
export function parseAwareAt(value, now = new Date()) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?$/.test(value)) return null;
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return null;
  if (d.getTime() > now.getTime() + 24 * 3600 * 1000) return null;
  return d;
}

export function cleanIncidentState(raw) {
  const value = raw && typeof raw === 'object' ? raw : {};
  const awareAt = typeof value.awareAt === 'string' && parseAwareAt(value.awareAt, new Date(8.64e15)) ? value.awareAt : '';
  const ticks = {};
  if (value.ticks && typeof value.ticks === 'object') {
    for (const id of ALL_STEP_IDS) if (value.ticks[id] === true) ticks[id] = true;
  }
  return { awareAt, ticks };
}

export function deadlineFrom(awareAt) {
  return awareAt ? new Date(awareAt.getTime() + DEADLINE_HOURS * 3600 * 1000) : null;
}

// "41 hours left" / "3 hours overdue" — whole hours, rounded towards urgency.
export function timeLeft(deadline, now = new Date()) {
  if (!deadline) return null;
  const ms = deadline.getTime() - now.getTime();
  if (ms >= 0) {
    const h = Math.floor(ms / 3600000);
    return { overdue: false, hours: h, text: h >= 1 ? `${h} hour${h === 1 ? '' : 's'} left` : 'less than an hour left' };
  }
  const h = Math.ceil(-ms / 3600000);
  return { overdue: true, hours: h, text: `${h} hour${h === 1 ? '' : 's'} overdue` };
}

export function formatWhen(date) {
  return date.toLocaleString('en-NG', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
}

export function playbookProgress(ticks) {
  const done = ALL_STEP_IDS.filter((id) => ticks[id]).length;
  return { done, total: ALL_STEP_IDS.length };
}

// The plain-text checklist a builder downloads or prints.
export function playbookText({ awareAt = null, ticks = {}, now = new Date() } = {}) {
  const deadline = deadlineFrom(awareAt);
  const lines = [
    'INCIDENT PLAYBOOK — SecureBuild (Areté)',
    `Downloaded ${formatWhen(now)}`,
    '',
  ];
  if (deadline) {
    lines.push(`Became aware: ${formatWhen(awareAt)}`);
    lines.push(`NDPC notice and CERT report due by: ${formatWhen(deadline)} (${timeLeft(deadline, now).text})`);
  } else {
    lines.push('Became aware: [date and time] — both 72-hour deadlines run from this moment.');
  }
  lines.push('', 'RIGHT NOW', ...RIGHT_NOW.map((r) => `- ${r}`));
  PHASES.forEach((phase, i) => {
    lines.push('', `${i + 1}. ${phase.title.toUpperCase()}`);
    for (const s of phase.steps) {
      lines.push(`[${ticks[`${phase.id}.${s.id}`] ? 'x' : ' '}] ${s.title}`);
      lines.push(`    ${s.body}`);
      if (s.contact === 'ngcert') lines.push(`    ngCERT: ${NGCERT.form} · ${NGCERT.email}`);
    }
  });
  lines.push('', PLAYBOOK_DISCLAIMER);
  return lines.join('\n');
}
