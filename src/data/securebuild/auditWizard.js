// SecureBuild audit wizard — a guided self-audit a non-expert can finish in
// about 30 minutes, in eight steps. Read by the wizard page AND by the PDF
// builder (api/_lib/securebuild/pdf.js), so the fix plan on screen and on
// paper come from one function, `buildFixPlan()`.
//
// Stored keys — never rename, only add:
//   • item `key`s live in sb_checklist_answers (checklist 'wizard') and must
//     match ^[a-z0-9.-]{1,60}$ (a CHECK in migration 20261206000000);
//   • threat-model question `key`s live in sb_wizard_progress.threat_model.
//
// Answers are the builder's own and are never checked by SecureBuild; the
// page and the PDF both say so.

import { PAYMENT_ITEMS } from './paymentChecks.js';
import { IOT_ITEMS } from './iotChecks.js';
import { findingInfo } from './findings.js';

const ROOM = (id, label) => ({ path: `/tracks/security/${id}`, label });
const ROOMS = {
  storage: ROOM('sec-password-storage', 'Password Storage & Salting'),
  cracking: ROOM('sec-passwords', 'Password Cracking'),
  access: ROOM('sec-access-control', 'Broken Access Control & IDOR'),
  sqli: ROOM('sec-web-sqli', 'SQL Injection'),
  xss: ROOM('sec-web-xss', 'Cross-Site Scripting'),
  headers: ROOM('sec-http-headers', 'HTTP & Reading the Wire'),
  hashing: ROOM('sec-hashing', 'Hashing & Integrity'),
  firewall: ROOM('sec-firewall', 'Firewalls & Defense in Depth'),
  logs: ROOM('sec-log-analysis', 'Log Analysis'),
  ir: ROOM('sec-incident-response', 'Incident Response Basics'),
};

export const WIZARD_ANSWERS = [
  { value: 'yes', label: 'Yes' },
  { value: 'no', label: 'No' },
  { value: 'not_sure', label: 'Not sure' },
];
export const NA_LABEL = 'Does not apply';

// Free-text answers: each is capped, and the whole object must stay under the
// database's 8,000-byte CHECK, so the page measures bytes, not characters.
export const THREAT_ANSWER_MAX = 400;
export const THREAT_MODEL_MAX_BYTES = 7500;

export const THREAT_QUESTIONS = [
  { key: 'data', label: 'What data does it hold?', hint: 'Personal details, money, documents — anything a thief or a nosy ex-employee would want.', placeholder: 'Names, phone numbers, BVN, wallet balances, Paystack payments' },
  { key: 'users', label: 'Who uses it, and who has admin powers?', hint: 'Customers, merchants, staff, admins, other systems.', placeholder: 'Customers on the mobile app; two admins on the web dashboard' },
  { key: 'money', label: 'Does it take, hold or move money?', choice: [{ value: 'yes', label: 'Yes' }, { value: 'no', label: 'No' }] },
  { key: 'entry', label: 'Where can someone reach it from outside?', hint: 'Every door: website, app API, admin panel, webhooks, USSD, file uploads.', placeholder: 'Website, REST API for the app, /admin, Paystack webhook' },
  { key: 'spoofing', label: 'Could someone pretend to be another user, or be you? (Spoofing)', placeholder: 'Stolen OTP or password; a fake payment webhook' },
  { key: 'tampering', label: 'Could someone change data they should not? (Tampering)', placeholder: 'Edit the order amount in the browser before paying' },
  { key: 'repudiation', label: 'Could someone do something and deny it later? (Repudiation)', placeholder: 'An admin refunds a friend and there is no record of who did it' },
  { key: 'disclosure', label: 'Could private data leak? (Information disclosure)', placeholder: 'Change the ID in /api/orders/123 and see someone else\'s order' },
  { key: 'dos', label: 'Could someone knock it offline or run up your bill? (Denial of service)', placeholder: 'Spam the OTP endpoint so our SMS bill explodes' },
  { key: 'elevation', label: 'Could a normal user get admin powers? (Elevation of privilege)', placeholder: 'Send role: "admin" in the sign-up request' },
  { key: 'worst', label: 'What is the worst thing that could happen?', placeholder: 'Customers\' money stolen, data on Twitter, NDPC fine' },
];

const item = (key, severity, title, question, explain, fix, extra = {}) => ({ key, severity, title, question, explain, fix, ...extra });

export const WIZARD_STEPS = [
  {
    n: 1,
    key: 'threat',
    title: 'Threat modelling',
    minutes: 5,
    intro: 'Before checking anything, write down what you are protecting and from whom. Short answers are fine — this is for you and your team. STRIDE is just six ways things go wrong; skip any that do not fit.',
    items: [],
  },
  {
    n: 2,
    key: 'auth',
    title: 'Sign-in and sessions',
    minutes: 5,
    intro: 'Most break-ins start with someone signing in as someone else. These checks are about passwords, OTPs, tokens and sessions.',
    items: [
      item('auth.password-hashing', 'critical', 'Passwords are hashed properly',
        'Are passwords stored with bcrypt, Argon2 or scrypt — never plain text, MD5 or SHA-1?',
        'If your database leaks, plain or fast-hashed passwords are cracked in minutes and tried on your users\' email and bank accounts. Slow, salted hashes make that impractical.',
        'Use your framework\'s built-in hasher: Laravel Hash::make, Django\'s default PBKDF2/Argon2, bcrypt or argon2 in Node. Supabase Auth and Firebase Auth already do this.',
        { allowNa: true, naHint: 'No passwords — sign-in is only OTP, magic link or Google', learn: ROOMS.storage }),
      item('auth.rate-limit', 'high', 'Sign-in, OTP and reset are rate-limited',
        'Are login, OTP and password-reset requests limited per account and per IP?',
        'Without a limit, an attacker can try thousands of passwords or OTP codes, and an SMS OTP endpoint can be spammed until your bill explodes.',
        'Add a limiter: express-rate-limit, Laravel\'s RateLimiter / throttle middleware, django-ratelimit. Lock or slow an account after repeated failures.',
        { learn: ROOMS.cracking }),
      item('auth.mfa', 'medium', 'Admins use two-factor sign-in',
        'Do admin and staff accounts — and your hosting, domain, email and payment dashboards — use two-factor authentication?',
        'One phished admin password can empty a wallet system. A second factor stops most account takeovers.',
        'Turn on 2FA in Paystack/Flutterwave, your host, your domain registrar, GitHub and email. Add TOTP for your own admin panel.'),
      item('auth.jwt', 'high', 'Tokens are checked properly',
        'If you use JWTs: is the signature always verified with a fixed algorithm, a strong secret, and a short expiry?',
        'A token that is decoded but not verified — or accepts "alg: none", or uses a secret like "secret" — lets anyone mint a token for any user.',
        'Use jwt.verify (not decode) with algorithms pinned; a long random secret from an environment variable; access tokens that expire in minutes to hours.',
        { allowNa: true, naHint: 'We do not use JWTs ourselves' }),
      item('auth.sessions', 'medium', 'Session cookies are locked down',
        'Are session cookies HttpOnly, Secure and SameSite, and does logging out end the session on the server?',
        'A cookie readable by JavaScript can be stolen by any XSS bug; one sent over plain HTTP can be read on café Wi-Fi.',
        'Set HttpOnly, Secure and SameSite=Lax (or Strict). Invalidate the session server-side on logout and password change.',
        { allowNa: true, naHint: 'No cookies — tokens only', learn: ROOMS.headers }),
      item('auth.reset', 'medium', 'Password reset cannot be abused',
        'Do reset links expire, work once, and avoid saying whether an email or phone number has an account?',
        'A reset link that never expires is a permanent key; "no account with that number" tells an attacker who your customers are.',
        'Expire reset tokens within an hour, delete them after use, and always answer "If an account exists, we have sent a link".',
        { allowNa: true, naHint: 'No passwords, so no reset' }),
    ],
  },
  {
    n: 3,
    key: 'input',
    title: 'Input and the OWASP Top 10',
    minutes: 6,
    intro: 'Everything a user sends — forms, URLs, uploads, API bodies — can be crafted by an attacker. These are the most common ways that goes wrong.',
    items: [
      item('input.access-control', 'critical', 'Every request checks who owns the data',
        'Does every API endpoint check that the signed-in user is allowed to see or change that specific record?',
        'The most common serious bug in Nigerian apps we see: change /api/orders/123 to /124 and read someone else\'s order, wallet or KYC documents. OWASP\'s number one risk.',
        'Scope every query by the user: WHERE id = ? AND user_id = ?. Use Laravel policies, Django object permissions, or Supabase RLS. Never trust an ID or a role sent from the client.',
        { learn: ROOMS.access }),
      item('input.sql', 'critical', 'Database queries are parameterised',
        'Are all database queries built with parameters or an ORM — never by gluing user input into a SQL string?',
        'SQL injection lets an attacker read or delete the whole database through one search box.',
        'Use placeholders (?, $1) or the ORM (Eloquent, Django ORM, Prisma, Sequelize). Search the code for string concatenation into query( / raw( / DB::select(.',
        { learn: ROOMS.sqli }),
      item('input.validation', 'high', 'The server validates input',
        'Does the server check the type, length and format of every input, even when the app already checks it?',
        'Browser and app checks are for convenience; anyone can call your API directly with whatever they like — negative amounts, huge strings, extra fields like role: "admin".',
        'Validate on the server: Laravel FormRequest, Django forms/serializers, zod or joi in Node. Accept only the fields you expect.'),
      item('input.xss', 'high', 'Output is escaped',
        'Is user-supplied text always escaped when shown — no dangerouslySetInnerHTML, v-html or {!! !!} with user input?',
        'Cross-site scripting runs an attacker\'s JavaScript in your users\' browsers, where it can steal sessions or fake a payment page.',
        'Let the framework escape (React, Blade {{ }}, Django templates do by default). If you must render HTML, sanitise it with DOMPurify or bleach. Add a Content-Security-Policy.',
        { learn: ROOMS.xss }),
      item('input.uploads', 'medium', 'Uploads are checked and stored safely',
        'Are uploaded files checked for type and size, renamed, and stored where they cannot be run as code?',
        'An upload form that accepts shell.php and serves it from your web folder hands over the server.',
        'Allow a short list of types, check the real file type, cap the size, give files random names, and store them in object storage or outside the web root.',
        { allowNa: true, naHint: 'No file uploads' }),
      item('input.ssrf', 'medium', 'The server will not fetch any URL it is given',
        'If your server fetches a URL a user supplies (previews, webhooks, imports), is it limited to hosts you allow?',
        'Server-side request forgery lets an attacker make your server call internal addresses — including cloud metadata that hands out credentials.',
        'Allow-list hosts, block private and link-local IP ranges after DNS resolution, and do not follow redirects blindly.',
        { allowNa: true, naHint: 'Our server never fetches user-supplied URLs' }),
      item('input.cors', 'medium', 'CORS only allows your own sites',
        'Does your API allow only your own front-end origins — not * together with credentials, and not "echo whatever origin asked"?',
        'A loose CORS policy lets any website a user visits call your API as that user.',
        'List your exact origins in the CORS config. Never reflect the request\'s Origin header back unchecked.',
        { allowNa: true, naHint: 'No browser calls our API from another domain' }),
      item('input.debug', 'low', 'Debug mode is off in production',
        'Is debug mode off in production, so errors show a plain message instead of a stack trace?',
        'Debug pages leak file paths, environment variables and sometimes database passwords.',
        'APP_DEBUG=false (Laravel), DEBUG = False (Django), NODE_ENV=production (Node). Log details to your server, not the response.'),
    ],
  },
  {
    n: 4,
    key: 'data',
    title: 'Data protection',
    minutes: 4,
    intro: 'Keep data safe on the wire, at rest, and recoverable when something goes wrong.',
    items: [
      item('data.https', 'high', 'HTTPS everywhere',
        'Is every page, API and admin panel served only over HTTPS, with HTTP redirected?',
        'Plain HTTP can be read and changed by anyone on the same network — campus Wi-Fi, a café, a compromised router.',
        'Use your host\'s free certificate (Vercel, Netlify, Cloudflare, Let\'s Encrypt), redirect HTTP to HTTPS and add an HSTS header. SecureBuild\'s live scan checks this.',
        { learn: ROOMS.headers }),
      item('data.at-rest', 'medium', 'Stored data is encrypted at rest',
        'Is your database and file storage encrypted at rest?',
        'If a disk, backup or snapshot leaks, encryption at rest keeps it unreadable.',
        'Managed services (Supabase, Firebase, Atlas, RDS, S3) do this by default — if you use one, the answer is usually Yes. On your own VPS, enable disk encryption and encrypt backups.'),
      item('data.sensitive', 'high', 'Sensitive fields get extra care',
        'Do you avoid storing full card numbers and CVVs, and encrypt or avoid storing BVN, NIN and similar identifiers?',
        'Card data you store puts you under PCI DSS; leaked BVNs and NINs enable identity fraud and NDPC action.',
        'Let Paystack/Flutterwave hold card data (store only their authorisation codes). Encrypt BVN/NIN columns, or store only what verification needs.',
        { allowNa: true, naHint: 'We hold no card numbers, BVN, NIN or similar', learn: ROOMS.hashing }),
      item('data.backups', 'high', 'Backups exist and a restore has been tested',
        'Do you have automatic backups, and have you restored one successfully in the last three months?',
        'Ransomware, a bad migration or a deleted project ends a business without backups. Untested backups often turn out not to work.',
        'Turn on your provider\'s daily backups (Supabase PITR, Atlas backups, RDS snapshots), keep a copy elsewhere, and practise one restore into a test project.'),
      item('data.minimise', 'low', 'You collect only what you need',
        'Do you collect only the personal data you actually use, and delete it when you no longer need it?',
        'Data you do not hold cannot leak. The NDPA also requires it (data minimisation and storage limitation).',
        'Remove unused form fields, set a retention period, and delete or anonymise old records on a schedule. See the NDPA checklist.'),
    ],
  },
  {
    n: 5,
    key: 'scan',
    title: 'Dependencies and secrets',
    minutes: 3,
    usesScan: true,
    intro: 'Your SecureBuild scan already checks your dependencies against known vulnerabilities and looks for leaked keys. These questions cover what a scan cannot see.',
    items: [
      item('deps.lockfile', 'medium', 'A lockfile is committed',
        'Is your lockfile (package-lock.json, yarn.lock, composer.lock, poetry.lock) committed, so every install gets the same versions?',
        'Without a lockfile, a deploy can silently pull a new — possibly compromised — version of a package.',
        'Commit the lockfile and install with npm ci / composer install / pip install -r requirements.txt with pinned versions.'),
      item('deps.updates', 'medium', 'Dependencies are kept up to date',
        'Do you update dependencies at least monthly, or have Dependabot or Renovate opening update PRs?',
        'Most real breaches use a vulnerability that already had a fix. Staying current closes those doors.',
        'Turn on Dependabot in GitHub (free), or set a monthly reminder to run npm audit / composer audit / pip-audit and re-scan here.'),
      item('secrets.gitignore', 'high', '.env files are never committed',
        'Is every .env file in .gitignore, and has none ever been committed to the repository\'s history?',
        'A key in git history is still there after you delete the file — anyone with the repo, now or later, can read it.',
        'Add .env* (except .env.example) to .gitignore. If one was ever committed, rotate every key in it — removing the file is not enough.'),
      item('secrets.rotation', 'high', 'Leaked or shared keys have been rotated',
        'Has every key that was ever committed, pasted into a chat, or known to someone who has left the team been replaced?',
        'Keys do not expire on their own. An ex-developer or an old WhatsApp message can still hold a working live key.',
        'Rotate in the provider\'s dashboard, update your hosting environment variables, and keep a list of where each key lives.'),
    ],
  },
  {
    n: 6,
    key: 'cloud',
    title: 'Cloud and database settings',
    minutes: 4,
    intro: 'Misconfigured cloud services leak more data than clever hacks. Answer for the services you use; mark the rest "Does not apply".',
    items: [
      item('cloud.supabase-rls', 'critical', 'Supabase: RLS is on for every table',
        'Is Row Level Security enabled, with policies, on every table the API exposes — and the service_role key only on your server?',
        'Supabase\'s anon key is public by design. Without RLS, anyone with it can read and write every row of an exposed table.',
        'Enable RLS on every table in the public schema and write a policy per action. Check Supabase\'s Security Advisor. Never ship service_role in an app or front-end.',
        { allowNa: true, naHint: 'We do not use Supabase', learn: ROOMS.access }),
      item('cloud.firebase-rules', 'critical', 'Firebase: rules are not open',
        'Are your Firestore, Realtime Database and Storage rules locked to signed-in users and their own data — not test mode or "if true"?',
        'Test-mode rules let anyone on the internet read and overwrite the whole database. Open Firebase databases are found by automated scanners within days.',
        'Replace allow read, write: if true with rules that check request.auth.uid. Use the Rules Playground to test, and check the Firebase console for warnings.',
        { allowNa: true, naHint: 'We do not use Firebase' }),
      item('cloud.mongodb', 'critical', 'MongoDB is not open to the internet',
        'Does your MongoDB require a username and password, with network access limited to your servers — not 0.0.0.0/0?',
        'Open MongoDB servers are wiped and held for ransom by bots, often within hours of going online.',
        'In Atlas, restrict the IP Access List to your server IPs; on your own server, enable authentication and bind to localhost or a private network.',
        { allowNa: true, naHint: 'We do not use MongoDB', learn: ROOMS.firewall }),
      item('cloud.buckets', 'high', 'Storage buckets are private',
        'Are your S3, Spaces, GCS or Supabase storage buckets private, with files shared through short-lived signed links?',
        'A public bucket of KYC documents or invoices is one of the most common data leaks.',
        'Turn on S3 Block Public Access (or the equivalent), make buckets private, and serve files through signed URLs that expire.',
        { allowNa: true, naHint: 'We store no files in cloud buckets' }),
      item('cloud.admin-panels', 'high', 'Database admin tools are not public',
        'Are phpMyAdmin, Adminer, Mongo Express and similar tools off the public internet, or behind a VPN or IP allow-list?',
        'These panels are scanned for constantly; a weak password on one is a full database.',
        'Remove them from production, or restrict them by IP or VPN and protect them with strong, unique passwords.',
        { allowNa: true, naHint: 'We use no such tools on a server' }),
      item('cloud.access', 'medium', 'Team access is least-privilege',
        'Does each team member have their own account with only the access they need, and are people removed when they leave?',
        'Shared logins mean you cannot tell who did what or cut off one person without changing everything.',
        'Give everyone their own account in your host, database, GitHub and payment dashboard; review access every quarter and on every departure.'),
    ],
  },
  {
    n: 7,
    key: 'logging',
    title: 'Logging and incident readiness',
    minutes: 3,
    intro: 'You cannot stop every attack. You can notice quickly, and know what to do in the first hour.',
    items: [
      item('log.events', 'medium', 'Important events are logged',
        'Do you log sign-ins, failed sign-ins, password changes, payments and admin actions, with who, what and when?',
        'Without logs you cannot tell what happened, who was affected, or what to report to the NDPC.',
        'Log these events to your server or a log service (with user ID, IP and time), not just to the console of a single machine.',
        { learn: ROOMS.logs }),
      item('log.no-secrets', 'high', 'Logs never hold secrets',
        'Are passwords, OTPs, tokens, full card numbers and API keys kept out of your logs?',
        'Logs are copied to many places and read by many people. A token in a log is a token anyone with log access can use.',
        'Filter sensitive fields before logging (redaction in your logger, Sentry\'s data scrubbing). Never log full request bodies of sign-in or payment routes.'),
      item('log.alerts', 'medium', 'Someone is alerted when things break',
        'Does someone get an alert for errors, downtime or unusual activity — not just find out from customers on Twitter?',
        'Many breaches are discovered months later. An alert on a spike in failed logins or 500 errors catches them early.',
        'Use free tiers: Sentry for errors, an uptime monitor (UptimeRobot, Better Stack), and Paystack/Flutterwave dashboard alerts.'),
      item('log.incident-plan', 'high', 'You have a written incident plan',
        'Do you have a written plan: who leads, how to revoke keys and sessions, and how to notify the NDPC within 72 hours of learning of a breach?',
        'The NDPA requires notifying the Nigeria Data Protection Commission within 72 hours of becoming aware of a breach that risks people\'s rights. Working that out during a breach is too late.',
        'Write one page: contacts, steps to rotate keys and log everyone out, where backups are, and who notifies the NDPC and affected users. SecureBuild’s incident playbook (/securebuild/incident) is a ready-made first draft, and has the breach-notice templates.',
        { learn: ROOMS.ir }),
      item('log.retention', 'low', 'Logs are kept long enough, and protected',
        'Are logs kept for at least about 90 days, with access limited to the people who need it?',
        'Breaches are often found weeks later; logs that rotate after a day leave nothing to investigate.',
        'Set a retention period in your log service or server log rotation, and restrict who can read logs.'),
    ],
  },
  {
    n: 8,
    key: 'plan',
    title: 'Summary and fix plan',
    minutes: 2,
    intro: 'Everything you answered, plus your latest scan, turned into an ordered list of what to fix first.',
    items: [],
  },
];

export const WIZARD_ITEMS = WIZARD_STEPS.flatMap((s) => s.items.map((i) => ({ ...i, step: s.n })));
export const TOTAL_MINUTES = WIZARD_STEPS.reduce((s, x) => s + x.minutes, 0);
const SEV_RANK = { critical: 0, high: 1, medium: 2, low: 3, info: 4 };
const VALID = new Set(['yes', 'no', 'not_sure', 'na']);
const obj = (a) => (a && typeof a === 'object' && !Array.isArray(a) ? a : {});

export function wizardItem(key) {
  return WIZARD_ITEMS.find((i) => i.key === key) ?? null;
}

/** Answers counted for one step: { answered, total }. "Does not apply" counts as answered. */
export function stepProgress(step, answers) {
  const a = obj(answers);
  const items = step?.items ?? [];
  return { answered: items.filter((i) => VALID.has(a[i.key])).length, total: items.length };
}

/** Clamp a stored step number into 1..8, falling back to 1. */
export function clampStep(n) {
  const v = Number(n);
  return Number.isInteger(v) && v >= 1 && v <= WIZARD_STEPS.length ? v : 1;
}

/** Sorted, de-duplicated, valid step numbers. */
export function cleanCompleted(list) {
  return [...new Set((Array.isArray(list) ? list : []).map(Number).filter((n) => Number.isInteger(n) && n >= 1 && n <= WIZARD_STEPS.length))].sort((x, y) => x - y);
}

/** Minutes left: the time of every step not yet marked done. */
export function minutesLeft(completed) {
  const done = new Set(cleanCompleted(completed));
  return WIZARD_STEPS.filter((s) => !done.has(s.n)).reduce((s, x) => s + x.minutes, 0);
}

/**
 * Keep only known threat-model keys, as trimmed strings within the per-answer
 * cap. Unknown keys and non-strings are dropped.
 */
export function cleanThreatModel(input) {
  const src = obj(input);
  const out = {};
  for (const q of THREAT_QUESTIONS) {
    const v = src[q.key];
    if (typeof v !== 'string') continue;
    const t = v.trim().slice(0, THREAT_ANSWER_MAX);
    if (q.choice && !q.choice.some((c) => c.value === t)) continue;
    if (t) out[q.key] = t;
  }
  return out;
}

/** UTF-8 size of the threat model as the database will measure it. */
export function threatModelBytes(model) {
  return new TextEncoder().encode(JSON.stringify(obj(model))).length;
}

const PAYMENT_SEVERITY = (weight) => (weight >= 3 ? 'high' : 'medium');
const WEIGHT_SEVERITY = (weight) => (weight >= 3 ? 'high' : weight === 2 ? 'medium' : 'low');

/**
 * The fix plan: one ordered list built from the latest scan's open findings,
 * the wizard answers and the payments checklist answers.
 *
 * Priority:
 *   now   — scan findings that are critical/high, then "No" to a critical/high question
 *   next  — medium scan findings and "No"s, and "Not sure" on a critical/high question
 *   later — low findings and "No"s, and every other "Not sure"
 * Within a priority: scan findings first, then "No", then "Not sure", each by severity.
 * Payments checklist items are included when the threat model says the
 * product moves money, or when any payments answer exists; IoT checklist
 * items when any IoT answer exists.
 *
 * @returns {{ entries: Array<{ id, priority, source, severity, answer?, title, why, fix, learn? }>,
 *             unanswered: number, counts: { now: number, next: number, later: number } }}
 */
export function buildFixPlan({ answers, paymentAnswers, iotAnswers, findings, threat } = {}) {
  const a = obj(answers);
  const pay = obj(paymentAnswers);
  const iot = obj(iotAnswers);
  const t = obj(threat);
  const entries = [];

  for (const f of Array.isArray(findings) ? findings : []) {
    if (!f || (f.status && f.status !== 'open')) continue;
    const info = findingInfo(f.finding_key);
    const severity = SEV_RANK[f.severity] !== undefined ? f.severity : info.severity;
    entries.push({
      id: `scan:${f.id ?? f.finding_key}`,
      source: 'scan',
      severity,
      title: f.title || info.title,
      why: f.evidence_masked || info.explain,
      fix: info.steps?.[0] ?? '',
      learn: info.learn ?? null,
    });
  }

  let unanswered = 0;
  const fromAnswer = (key, answer, severity, title, why, fix, learn, source) => {
    if (answer === 'no' || answer === 'not_sure') entries.push({ id: `${source}:${key}`, source, answer, severity, title, why, fix, learn: learn ?? null });
    else if (!VALID.has(answer)) unanswered += 1;
  };

  for (const i of WIZARD_ITEMS) fromAnswer(i.key, a[i.key], i.severity, i.title, i.explain, i.fix, i.learn, 'wizard');

  const includePayments = t.money === 'yes' || PAYMENT_ITEMS.some((p) => VALID.has(pay[p.key]));
  if (includePayments) {
    for (const p of PAYMENT_ITEMS) {
      fromAnswer(p.key, pay[p.key], PAYMENT_SEVERITY(p.weight), p.title, p.explain, 'Open Payment checks for wrong and right code for your stack.', null, 'payments');
    }
  }

  if (IOT_ITEMS.some((i) => VALID.has(iot[i.key]))) {
    for (const i of IOT_ITEMS) {
      fromAnswer(i.key, iot[i.key], WEIGHT_SEVERITY(i.weight), i.title, i.explain, 'Open IoT device checks for wrong and right firmware for your stack.', null, 'iot');
    }
  }

  const urgent = (s) => s === 'critical' || s === 'high';
  const priorityOf = (e) => {
    if (e.answer === 'not_sure') return urgent(e.severity) ? 'next' : 'later';
    if (urgent(e.severity)) return 'now';
    return e.severity === 'medium' ? 'next' : 'later';
  };
  const P_RANK = { now: 0, next: 1, later: 2 };
  const kind = (e) => (e.source === 'scan' ? 0 : e.answer === 'no' ? 1 : 2);
  for (const e of entries) e.priority = priorityOf(e);
  entries.sort((x, y) => P_RANK[x.priority] - P_RANK[y.priority]
    || kind(x) - kind(y)
    || (SEV_RANK[x.severity] ?? 9) - (SEV_RANK[y.severity] ?? 9));

  const counts = { now: 0, next: 0, later: 0 };
  for (const e of entries) counts[e.priority] += 1;
  return { entries, unanswered, counts };
}

export const PRIORITY_LABEL = { now: 'Fix now', next: 'Fix next', later: 'When you can' };
const SOURCE_LABEL = { scan: 'Scan finding', wizard: 'Your answer', payments: 'Payment checks', iot: 'IoT device checks' };
const ANSWER_WORD = { no: 'No', not_sure: 'Not sure' };

export function entrySourceLabel(e) {
  return e.source === 'scan' ? SOURCE_LABEL.scan : `${SOURCE_LABEL[e.source]}: ${ANSWER_WORD[e.answer] ?? ''}`.trim();
}

export const WIZARD_DISCLAIMER = 'This plan combines SecureBuild\'s automated, passive scan with your own answers, which SecureBuild has not checked. It is not a penetration test, a certification or a guarantee of security.';

/** The plan as plain text, for the download button. */
export function fixPlanText({ projectName, plan, date = new Date() }) {
  const lines = [
    `SecureBuild audit fix plan — ${projectName || 'project'}`,
    `Generated ${date.toISOString().slice(0, 10)}`,
    '',
  ];
  for (const p of ['now', 'next', 'later']) {
    const group = plan.entries.filter((e) => e.priority === p);
    if (!group.length) continue;
    lines.push(`${PRIORITY_LABEL[p].toUpperCase()} (${group.length})`, '');
    group.forEach((e, i) => {
      lines.push(`${i + 1}. [${e.severity}] ${e.title} — ${entrySourceLabel(e)}`);
      if (e.fix) lines.push(`   Fix: ${e.fix}`);
    });
    lines.push('');
  }
  if (!plan.entries.length) lines.push('Nothing to fix from your answers and latest scan. Re-run the audit after every major release.', '');
  if (plan.unanswered) lines.push(`${plan.unanswered} question${plan.unanswered === 1 ? '' : 's'} not answered yet.`, '');
  lines.push(WIZARD_DISCLAIMER);
  return `${lines.join('\n')}\n`;
}
