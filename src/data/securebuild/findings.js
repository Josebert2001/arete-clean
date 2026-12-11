// SecureBuild findings catalogue — one entry per kind of finding.
// Read by BOTH the scanner (api/_securebuild/scan.js stamps severity, title,
// OWASP reference and lesson link onto each sb_findings row) and the browser
// (FindingCard shows the explanation and the fixes). The row stores only the
// key, so improving a fix here improves every past report without a backfill.
//
// Writing rules: `explain` is plain English for a smart builder who is not a
// security person — what it is and what an attacker does with it. `steps` say
// what to do. `fixes` are short, copyable, and only for stacks where the fix is
// actually different; a check that does not apply to a stack simply has no
// entry for it. OWASP references use the 2021 list.

import { paymentFixes } from './paymentChecks.js';
import { iotFixes } from './iotChecks.js';

const OWASP = {
  A01: 'A01:2021 Broken Access Control',
  A02: 'A02:2021 Cryptographic Failures',
  A05: 'A05:2021 Security Misconfiguration',
  A06: 'A06:2021 Vulnerable and Outdated Components',
  A07: 'A07:2021 Identification and Authentication Failures',
  A08: 'A08:2021 Software and Data Integrity Failures',
};

// OWASP IoT Top 10 (2018) — the IoT findings cite this list, not the web one.
const IOT = {
  I1: 'OWASP IoT I1:2018 Weak, Guessable, or Hardcoded Passwords',
  I4: 'OWASP IoT I4:2018 Lack of Secure Update Mechanism',
  I7: 'OWASP IoT I7:2018 Insecure Data Transfer and Storage',
  I10: 'OWASP IoT I10:2018 Lack of Physical Hardening',
};

const ROOM = (id, label) => ({ path: `/tracks/security/${id}`, label });
const HEADERS_ROOM = ROOM('sec-http-headers', 'HTTP & Reading the Wire');
const ACCESS_ROOM = ROOM('sec-access-control', 'Broken Access Control & IDOR');
const IR_ROOM = ROOM('sec-incident-response', 'Incident Response Basics');
const NET_ROOM = ROOM('sec-networking', 'Ports, Protocols & Insecure Services');
const XSS_ROOM = ROOM('sec-web-xss', 'Cross-Site Scripting');
const HASH_ROOM = ROOM('sec-hashing', 'Hashing & Integrity');

const ROTATE_STEPS = [
  'Treat the key as stolen: anyone who has seen this code may have it.',
  'Create a new key in the provider\'s dashboard and revoke the old one.',
  'Put the new key in an environment variable on your server or hosting dashboard, never in the code.',
  'Remove the key from your Git history too (git filter-repo or BFG), because old commits stay readable.',
  'Check the provider\'s logs for activity you do not recognise since the key was exposed.',
];

const ENV_FIXES = [
  { label: 'Node / Express', lang: 'javascript', code: "// .env is in .gitignore; the key lives in your host's environment settings\nconst paystackKey = process.env.PAYSTACK_SECRET_KEY;\nif (!paystackKey) throw new Error('PAYSTACK_SECRET_KEY is not set');" },
  { label: 'React (Vite / CRA)', lang: 'text', code: '# Anything prefixed VITE_ or REACT_APP_ is copied into the JavaScript every\n# visitor downloads. Secret keys must NEVER have that prefix.\n# Call your own backend endpoint instead, and keep the secret there.' },
  { label: 'Django', lang: 'python', code: "import os\nPAYSTACK_SECRET_KEY = os.environ['PAYSTACK_SECRET_KEY']" },
  { label: 'Laravel', lang: 'php', code: "// .env (never committed) → config/services.php\n'paystack' => ['secret' => env('PAYSTACK_SECRET_KEY')],\n// use: config('services.paystack.secret')" },
  { label: 'Flutter', lang: 'text', code: '# A mobile app can be unpacked by anyone who installs it.\n# --dart-define and obfuscation do NOT hide a secret key.\n# Keep secret keys on your server; the app calls your server.' },
];

export const FINDINGS = {
  // ─── HTTPS and TLS ───────────────────────────────────────────────────────
  'tls.no_https': {
    title: 'The site does not answer over HTTPS',
    severity: 'critical', category: 'HTTPS & TLS', owasp: OWASP.A02, learn: NET_ROOM,
    explain: 'Without HTTPS, everything between your users and your server — passwords, card details, session cookies — travels in plain text. Anyone on the same Wi-Fi or network path can read or change it.',
    steps: ['Turn on HTTPS at your host (Vercel, Netlify, Render and Cloudflare do it free).', 'On your own server, get a free certificate from Let\'s Encrypt with certbot.', 'Then redirect all http:// traffic to https://.'],
    fixes: [{ label: 'Nginx + certbot', lang: 'bash', code: 'sudo apt install certbot python3-certbot-nginx\nsudo certbot --nginx -d example.com -d www.example.com' }],
  },
  'tls.cert_invalid': {
    title: 'The HTTPS certificate is not trusted',
    severity: 'high', category: 'HTTPS & TLS', owasp: OWASP.A02, learn: NET_ROOM,
    explain: 'Browsers show a full-page warning for an untrusted certificate. Users learn to click through warnings, which is exactly what an attacker impersonating your site needs.',
    steps: ['Check the certificate covers this exact name (including www.).', 'Make sure the full chain (intermediate certificates) is installed, not just your certificate.', 'Replace self-signed certificates with a free Let\'s Encrypt one.'],
    fixes: [],
  },
  'tls.cert_expired': {
    title: 'The HTTPS certificate has expired',
    severity: 'high', category: 'HTTPS & TLS', owasp: OWASP.A02, learn: NET_ROOM,
    explain: 'An expired certificate makes browsers block your site with a security warning, and trains users to ignore warnings.',
    steps: ['Renew the certificate now.', 'Turn on automatic renewal (certbot installs a timer; managed hosts renew for you).'],
    fixes: [{ label: 'certbot', lang: 'bash', code: 'sudo certbot renew\nsudo systemctl list-timers | grep certbot   # confirm auto-renewal is scheduled' }],
  },
  'tls.cert_expiring': {
    title: 'The HTTPS certificate expires soon',
    severity: 'low', category: 'HTTPS & TLS', owasp: OWASP.A02, learn: NET_ROOM,
    explain: 'Your certificate expires within 21 days. If renewal is not automatic, your site will start showing security warnings.',
    steps: ['Confirm automatic renewal is set up, or renew now.'],
    fixes: [],
  },
  'tls.legacy_protocol': {
    title: 'The server still accepts old TLS versions (1.0/1.1)',
    severity: 'medium', category: 'HTTPS & TLS', owasp: OWASP.A02, learn: NET_ROOM,
    explain: 'TLS 1.0 and 1.1 have known weaknesses and are retired by every major browser. Accepting them lets a downgrade attack weaken the connection.',
    steps: ['Allow only TLS 1.2 and 1.3 in your web server or load balancer settings.'],
    fixes: [
      { label: 'Nginx', lang: 'nginx', code: 'ssl_protocols TLSv1.2 TLSv1.3;' },
      { label: 'Apache', lang: 'apache', code: 'SSLProtocol -all +TLSv1.2 +TLSv1.3' },
    ],
  },
  'tls.no_redirect': {
    title: 'http:// does not redirect to https://',
    severity: 'medium', category: 'HTTPS & TLS', owasp: OWASP.A02, learn: HEADERS_ROOM,
    explain: 'Someone who types your address without https:// lands on the unencrypted version, where a network attacker can intercept them before they ever reach the secure site.',
    steps: ['Send a permanent (301) redirect from every http:// URL to its https:// version.', 'Then add the HSTS header so browsers skip http:// entirely next time.'],
    fixes: [
      { label: 'Nginx', lang: 'nginx', code: 'server {\n  listen 80;\n  server_name example.com www.example.com;\n  return 301 https://$host$request_uri;\n}' },
      { label: 'Express', lang: 'javascript', code: "app.set('trust proxy', 1);\napp.use((req, res, next) => req.secure ? next() : res.redirect(301, `https://${req.headers.host}${req.url}`));" },
      { label: 'Django', lang: 'python', code: 'SECURE_SSL_REDIRECT = True\nSECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")' },
      { label: 'Laravel', lang: 'php', code: "// app/Providers/AppServiceProvider.php → boot()\nif (app()->environment('production')) { \\URL::forceScheme('https'); }\n// and redirect http at the web server (see Nginx)" },
    ],
  },

  // ─── Security headers ────────────────────────────────────────────────────
  'headers.csp_missing': {
    title: 'No Content-Security-Policy header',
    severity: 'medium', category: 'Security headers', owasp: OWASP.A05, learn: XSS_ROOM,
    explain: 'A Content-Security-Policy tells the browser which scripts may run on your pages. Without one, a single cross-site scripting bug lets an attacker run any script — steal sessions, change payment details, read what users type.',
    steps: ['Start with a strict policy in report-only mode, watch what breaks, then enforce it.', 'Avoid \'unsafe-inline\' for scripts; move inline scripts into files.'],
    fixes: [
      { label: 'Express (helmet)', lang: 'javascript', code: "import helmet from 'helmet';\napp.use(helmet.contentSecurityPolicy({\n  directives: { defaultSrc: [\"'self'\"], scriptSrc: [\"'self'\"], objectSrc: [\"'none'\"], frameAncestors: [\"'none'\"] },\n}));" },
      { label: 'React on Vercel', lang: 'json', code: '// vercel.json\n{ "headers": [{ "source": "/(.*)", "headers": [\n  { "key": "Content-Security-Policy", "value": "default-src \'self\'; script-src \'self\'; object-src \'none\'; frame-ancestors \'none\'" }\n] }] }' },
      { label: 'React on Netlify', lang: 'text', code: "# public/_headers\n/*\n  Content-Security-Policy: default-src 'self'; script-src 'self'; object-src 'none'; frame-ancestors 'none'" },
      { label: 'Django', lang: 'python', code: "# Django 6+: built-in CSP middleware\nMIDDLEWARE += ['django.middleware.csp.ContentSecurityPolicyMiddleware']\nfrom django.utils.csp import CSP\nSECURE_CSP = {'default-src': [CSP.SELF], 'script-src': [CSP.SELF], 'object-src': [CSP.NONE]}\n# Older Django: the django-csp package" },
      { label: 'Laravel', lang: 'php', code: "// app/Http/Middleware/SecurityHeaders.php → handle()\n$response = $next($request);\n$response->headers->set('Content-Security-Policy', \"default-src 'self'; script-src 'self'; object-src 'none'\");\nreturn $response;" },
    ],
  },
  'headers.hsts_missing': {
    title: 'No Strict-Transport-Security (HSTS) header',
    severity: 'medium', category: 'Security headers', owasp: OWASP.A05, learn: HEADERS_ROOM,
    explain: 'HSTS tells browsers to always use HTTPS for your site. Without it, a user\'s first request can go over plain http://, where it can be intercepted and redirected to a fake site.',
    steps: ['Add the header on HTTPS responses only, once your whole site works over HTTPS.', 'Start with a shorter max-age, then raise it to a year.'],
    fixes: [
      { label: 'Express (helmet)', lang: 'javascript', code: 'app.use(helmet.hsts({ maxAge: 63072000, includeSubDomains: true }));' },
      { label: 'Nginx', lang: 'nginx', code: 'add_header Strict-Transport-Security "max-age=63072000; includeSubDomains" always;' },
      { label: 'Django', lang: 'python', code: 'SECURE_HSTS_SECONDS = 63072000\nSECURE_HSTS_INCLUDE_SUBDOMAINS = True' },
      { label: 'Laravel', lang: 'php', code: "$response->headers->set('Strict-Transport-Security', 'max-age=63072000; includeSubDomains');" },
    ],
  },
  'headers.hsts_short': {
    title: 'HSTS max-age is shorter than six months',
    severity: 'low', category: 'Security headers', owasp: OWASP.A05, learn: HEADERS_ROOM,
    explain: 'A short HSTS lifetime means browsers forget to insist on HTTPS quickly, reopening the first-visit interception window.',
    steps: ['Raise max-age to at least 15768000 (six months); a year or two is common.'],
    fixes: [{ label: 'Header', lang: 'text', code: 'Strict-Transport-Security: max-age=63072000; includeSubDomains' }],
  },
  'headers.frame_missing': {
    title: 'Pages can be embedded in other sites (clickjacking)',
    severity: 'medium', category: 'Security headers', owasp: OWASP.A05, learn: HEADERS_ROOM,
    explain: 'Without X-Frame-Options or a CSP frame-ancestors rule, an attacker can load your site invisibly inside theirs and trick users into clicking buttons — "Transfer", "Delete", "Approve" — they cannot see.',
    steps: ['Send X-Frame-Options: DENY, or CSP frame-ancestors \'none\' (or \'self\' if you frame your own pages).'],
    fixes: [
      { label: 'Express (helmet)', lang: 'javascript', code: "app.use(helmet.frameguard({ action: 'deny' }));" },
      { label: 'Django', lang: 'python', code: "X_FRAME_OPTIONS = 'DENY'  # with XFrameOptionsMiddleware enabled" },
      { label: 'Laravel', lang: 'php', code: "$response->headers->set('X-Frame-Options', 'DENY');" },
      { label: 'Nginx', lang: 'nginx', code: 'add_header X-Frame-Options "DENY" always;' },
    ],
  },
  'headers.nosniff_missing': {
    title: 'No X-Content-Type-Options: nosniff header',
    severity: 'low', category: 'Security headers', owasp: OWASP.A05, learn: HEADERS_ROOM,
    explain: 'Without nosniff, a browser may guess a file\'s type and run an uploaded "image" or text file as a script.',
    steps: ['Send X-Content-Type-Options: nosniff on every response.'],
    fixes: [
      { label: 'Express (helmet)', lang: 'javascript', code: 'app.use(helmet.noSniff());' },
      { label: 'Django', lang: 'python', code: 'SECURE_CONTENT_TYPE_NOSNIFF = True' },
      { label: 'Nginx', lang: 'nginx', code: 'add_header X-Content-Type-Options "nosniff" always;' },
    ],
  },
  'headers.referrer_missing': {
    title: 'No Referrer-Policy header',
    severity: 'low', category: 'Security headers', owasp: OWASP.A05, learn: HEADERS_ROOM,
    explain: 'Without a referrer policy, full URLs from your site — which can include reset tokens, search terms or IDs — may be sent to every third-party site your pages link to or load from.',
    steps: ['Send Referrer-Policy: strict-origin-when-cross-origin (or no-referrer).'],
    fixes: [
      { label: 'Express (helmet)', lang: 'javascript', code: "app.use(helmet.referrerPolicy({ policy: 'strict-origin-when-cross-origin' }));" },
      { label: 'Django', lang: 'python', code: "SECURE_REFERRER_POLICY = 'strict-origin-when-cross-origin'" },
      { label: 'Nginx', lang: 'nginx', code: 'add_header Referrer-Policy "strict-origin-when-cross-origin" always;' },
    ],
  },
  'headers.permissions_missing': {
    title: 'No Permissions-Policy header',
    severity: 'info', category: 'Security headers', owasp: OWASP.A05, learn: HEADERS_ROOM,
    explain: 'A Permissions-Policy switches off browser features you do not use (camera, microphone, location), so injected or third-party code cannot use them either. Good practice, not urgent.',
    steps: ['List the features your site needs and switch off the rest.'],
    fixes: [{ label: 'Header', lang: 'text', code: 'Permissions-Policy: camera=(), microphone=(), geolocation=()' }],
  },
  'headers.version_disclosure': {
    title: 'The server announces its software version',
    severity: 'low', category: 'Security headers', owasp: OWASP.A05, learn: HEADERS_ROOM,
    explain: 'Headers like "Server: nginx/1.18.0" or "X-Powered-By: PHP/7.4" tell attackers exactly which known vulnerabilities to try. Hiding them is not a fix on its own, but it costs nothing.',
    steps: ['Remove X-Powered-By and version numbers from Server.', 'More importantly, keep that software updated.'],
    fixes: [
      { label: 'Express', lang: 'javascript', code: "app.disable('x-powered-by');" },
      { label: 'Nginx', lang: 'nginx', code: 'server_tokens off;' },
      { label: 'PHP / Laravel', lang: 'ini', code: '; php.ini\nexpose_php = Off' },
    ],
  },

  // ─── Cookies ─────────────────────────────────────────────────────────────
  'cookies.no_secure': {
    title: 'A cookie is sent without the Secure flag',
    severity: 'medium', category: 'Cookies', owasp: OWASP.A05, learn: HEADERS_ROOM,
    explain: 'Without Secure, the browser also sends this cookie over plain http://, where anyone on the network can copy it. If it is a session cookie, that is a stolen login.',
    steps: ['Set Secure on every cookie your HTTPS site sets.'],
    fixes: [
      { label: 'Express', lang: 'javascript', code: "res.cookie('session', value, { secure: true, httpOnly: true, sameSite: 'lax' });" },
      { label: 'Django', lang: 'python', code: 'SESSION_COOKIE_SECURE = True\nCSRF_COOKIE_SECURE = True' },
      { label: 'Laravel', lang: 'php', code: "// config/session.php\n'secure' => env('SESSION_SECURE_COOKIE', true)," },
    ],
  },
  'cookies.no_httponly': {
    title: 'A cookie is readable by JavaScript (no HttpOnly)',
    severity: 'medium', category: 'Cookies', owasp: OWASP.A05, learn: XSS_ROOM,
    explain: 'Without HttpOnly, any script on the page — including one injected through an XSS bug or a compromised third-party library — can read this cookie and send it to an attacker. Session cookies should always be HttpOnly.',
    steps: ['Set HttpOnly on session and authentication cookies.', 'Only leave it off a cookie your own JavaScript genuinely needs to read (and keep nothing secret in it).'],
    fixes: [
      { label: 'Express', lang: 'javascript', code: "res.cookie('session', value, { httpOnly: true, secure: true });" },
      { label: 'Django', lang: 'python', code: 'SESSION_COOKIE_HTTPONLY = True  # the default; do not turn it off' },
      { label: 'Laravel', lang: 'php', code: "// config/session.php\n'http_only' => true," },
    ],
  },
  'cookies.no_samesite': {
    title: 'A cookie has no SameSite attribute',
    severity: 'low', category: 'Cookies', owasp: OWASP.A01, learn: ACCESS_ROOM,
    explain: 'SameSite limits when the browser sends your cookie on requests started by other sites, which blocks most cross-site request forgery. Modern browsers default to Lax, but older Android browsers do not.',
    steps: ['Set SameSite=Lax on session cookies (Strict if you can; None only for genuine cross-site use, and then with Secure).'],
    fixes: [
      { label: 'Express', lang: 'javascript', code: "res.cookie('session', value, { sameSite: 'lax', secure: true, httpOnly: true });" },
      { label: 'Django', lang: 'python', code: "SESSION_COOKIE_SAMESITE = 'Lax'" },
      { label: 'Laravel', lang: 'php', code: "// config/session.php\n'same_site' => 'lax'," },
    ],
  },

  // ─── Exposed files ───────────────────────────────────────────────────────
  'exposed.env': {
    title: 'Your .env file is publicly downloadable',
    severity: 'critical', category: 'Exposed files', owasp: OWASP.A05, learn: ACCESS_ROOM,
    explain: 'A .env file usually holds every secret your app has — database passwords, payment keys, email credentials. Bots scan the whole internet for /.env around the clock. SecureBuild did not store its contents, but you should assume someone else already has.',
    steps: ['Block the file at the web server now, or move it outside the public folder.', 'Then rotate EVERY secret it contained — database password, API keys, payment keys.', 'Check provider and database logs for unfamiliar access.'],
    fixes: [
      { label: 'Nginx', lang: 'nginx', code: 'location ~ /\\.(?!well-known) { deny all; }' },
      { label: 'Apache', lang: 'apache', code: '<FilesMatch "^\\.">\n  Require all denied\n</FilesMatch>' },
      { label: 'Laravel', lang: 'text', code: '# Point the web server\'s document root at /public, never at the project root.' },
    ],
  },
  'exposed.git': {
    title: 'Your .git folder is publicly readable',
    severity: 'critical', category: 'Exposed files', owasp: OWASP.A05, learn: ACCESS_ROOM,
    explain: 'With /.git exposed, free tools can rebuild your entire source code and history — including any password or key ever committed, even ones you later deleted.',
    steps: ['Block access to /.git at the web server.', 'Deploy built files instead of a Git checkout where you can.', 'Rotate any secret that was ever committed to the repository.'],
    fixes: [{ label: 'Nginx', lang: 'nginx', code: 'location ~ /\\.git { deny all; return 404; }' }],
  },
  'exposed.backup_archive': {
    title: 'A backup archive is publicly downloadable',
    severity: 'high', category: 'Exposed files', owasp: OWASP.A05, learn: ACCESS_ROOM,
    explain: 'Backup archives left in the web root often contain the full source code, configuration files and sometimes database exports.',
    steps: ['Delete backups from the public web folder.', 'Store backups in private storage (a private bucket or a separate server).', 'Review what the archive contained and rotate any secrets in it.'],
    fixes: [],
  },
  'exposed.sql_dump': {
    title: 'A database dump is publicly downloadable',
    severity: 'critical', category: 'Exposed files', owasp: OWASP.A05, learn: ACCESS_ROOM,
    explain: 'A database export in the web root can hand over every user record in one download — exactly how many reported Nigerian data leaks happened. This is likely a reportable breach under the NDPA.',
    steps: ['Remove the file immediately.', 'Check access logs for who downloaded it.', 'Start your incident process: under the NDPA a breach likely to harm people must be reported to the NDPC within 72 hours of becoming aware of it.'],
    fixes: [],
  },
  'exposed.phpinfo': {
    title: 'A phpinfo() page is public',
    severity: 'medium', category: 'Exposed files', owasp: OWASP.A05, learn: ACCESS_ROOM,
    explain: 'phpinfo() prints server paths, loaded modules, versions and sometimes environment variables — a map for an attacker.',
    steps: ['Delete the file from the server.'],
    fixes: [],
  },
  'exposed.ds_store': {
    title: 'A .DS_Store file is public',
    severity: 'low', category: 'Exposed files', owasp: OWASP.A05, learn: ACCESS_ROOM,
    explain: 'macOS .DS_Store files list the names of files in a folder, which can reveal hidden pages or backups.',
    steps: ['Delete .DS_Store files from the server and add them to .gitignore.'],
    fixes: [{ label: '.gitignore', lang: 'text', code: '.DS_Store' }],
  },
  'exposed.directory_listing': {
    title: 'Directory listing is switched on',
    severity: 'medium', category: 'Exposed files', owasp: OWASP.A05, learn: ACCESS_ROOM,
    explain: 'When a folder has no index page, the server lists every file in it — uploads, backups, scripts — for anyone to browse.',
    steps: ['Turn off automatic indexes in the web server.'],
    fixes: [
      { label: 'Nginx', lang: 'nginx', code: 'autoindex off;' },
      { label: 'Apache', lang: 'apache', code: 'Options -Indexes' },
    ],
  },
  'exposed.server_status': {
    title: 'A server status page is public',
    severity: 'medium', category: 'Exposed files', owasp: OWASP.A05, learn: ACCESS_ROOM,
    explain: 'Status pages show live requests (including URLs with tokens), client addresses and server internals.',
    steps: ['Restrict the status page to localhost or remove it.'],
    fixes: [{ label: 'Apache', lang: 'apache', code: '<Location "/server-status">\n  Require local\n</Location>' }],
  },

  // ─── Dependencies ────────────────────────────────────────────────────────
  'deps.vulnerable': {
    title: 'A dependency has known vulnerabilities',
    severity: 'high', category: 'Dependencies', owasp: OWASP.A06, learn: null,
    explain: 'This package version has publicly listed vulnerabilities. Attackers use the same public lists, and automated tools try known exploits against every site they find.',
    steps: ['Upgrade to the fixed version shown (or later).', 'Run your tests, then redeploy.', 'Turn on Dependabot or `npm audit` in CI so the next one is caught early.'],
    fixes: [
      { label: 'npm', lang: 'bash', code: 'npm install <package>@<fixed-version>\nnpm audit' },
      { label: 'pip', lang: 'bash', code: 'pip install "<package>>=<fixed-version>"\npip freeze > requirements.txt' },
      { label: 'Composer', lang: 'bash', code: 'composer require <vendor/package>:^<fixed-version>\ncomposer audit' },
    ],
  },
  'deps.unpinned': {
    title: 'Some dependencies could not be checked exactly',
    severity: 'info', category: 'Dependencies', owasp: OWASP.A06, learn: null,
    explain: 'Without an exact version (a lockfile, or name==version), there is no way to know which version you actually run. Upload package-lock.json, composer.lock, or a requirements.txt with pinned versions for a precise check.',
    steps: ['Commit your lockfile and upload it here.'],
    fixes: [],
  },

  // ─── Secrets in code ─────────────────────────────────────────────────────
  'secrets.paystack_live': {
    title: 'A live Paystack secret key is in the code',
    severity: 'critical', category: 'Secrets in code', owasp: OWASP.A07, learn: IR_ROOM,
    explain: 'A live sk_live_ key controls your Paystack account: it can initiate transfers, issue refunds and read every customer\'s transaction history. If it is in a mobile app or frontend bundle, every user can extract it.',
    steps: ROTATE_STEPS, fixes: ENV_FIXES,
  },
  'secrets.paystack_test': {
    title: 'A Paystack test secret key is in the code',
    severity: 'medium', category: 'Secrets in code', owasp: OWASP.A07, learn: IR_ROOM,
    explain: 'Test keys cannot move real money, but keeping them in code builds the habit that leaks the live key next. Move it to an environment variable.',
    steps: ['Move the key to an environment variable.', 'Regenerate it if the repository is public.'], fixes: ENV_FIXES,
  },
  'secrets.flutterwave_live': {
    title: 'A live Flutterwave secret key is in the code',
    severity: 'critical', category: 'Secrets in code', owasp: OWASP.A07, learn: IR_ROOM,
    explain: 'A live Flutterwave secret key (FLWSECK-…) gives full control of your merchant account, including payouts.',
    steps: ROTATE_STEPS, fixes: ENV_FIXES,
  },
  'secrets.flutterwave_test': {
    title: 'A Flutterwave test secret key is in the code',
    severity: 'medium', category: 'Secrets in code', owasp: OWASP.A07, learn: IR_ROOM,
    explain: 'Test keys cannot move real money, but they belong in environment variables like live ones.',
    steps: ['Move the key to an environment variable.'], fixes: ENV_FIXES,
  },
  'secrets.aws_key': {
    title: 'An AWS access key is in the code',
    severity: 'critical', category: 'Secrets in code', owasp: OWASP.A07, learn: IR_ROOM,
    explain: 'Leaked AWS keys are found by bots within minutes and used to read your storage or run crypto-miners billed to your card.',
    steps: ROTATE_STEPS, fixes: ENV_FIXES,
  },
  'secrets.private_key': {
    title: 'A private key is in the code',
    severity: 'critical', category: 'Secrets in code', owasp: OWASP.A02, learn: IR_ROOM,
    explain: 'A private key (TLS, SSH, signing) lets anyone who has it impersonate your server, log into your machines, or sign things as you.',
    steps: ['Generate a new key pair and replace the old one everywhere it is trusted.', 'Remove the key from the repository and its history.', 'Load keys from a secret store or environment at runtime.'],
    fixes: [],
  },
  'secrets.supabase_service_role': {
    title: 'A Supabase service-role key is in the code',
    severity: 'critical', category: 'Secrets in code', owasp: OWASP.A01, learn: ACCESS_ROOM,
    explain: 'The service-role key bypasses every Row-Level Security rule — it can read and change every row in your database. It must only ever exist on a server. (The anon key is meant to be public; this one is not.)',
    steps: ['Rotate the JWT secret / service key in the Supabase dashboard.', 'Use the anon key in the app, and keep the service key in server-side environment variables only.'],
    fixes: ENV_FIXES,
  },
  'secrets.github_token': {
    title: 'A GitHub token is in the code',
    severity: 'critical', category: 'Secrets in code', owasp: OWASP.A07, learn: IR_ROOM,
    explain: 'A GitHub token can read — and often push to — your repositories, which lets an attacker plant code in your next deploy.',
    steps: ROTATE_STEPS, fixes: ENV_FIXES,
  },
  'secrets.slack_token': {
    title: 'A Slack token is in the code',
    severity: 'high', category: 'Secrets in code', owasp: OWASP.A07, learn: IR_ROOM,
    explain: 'A Slack token can read your team\'s messages and post as your app — a common route into phishing your own staff.',
    steps: ROTATE_STEPS, fixes: ENV_FIXES,
  },
  'secrets.google_api_key': {
    title: 'A Google API key is in the code',
    severity: 'low', category: 'Secrets in code', owasp: OWASP.A05, learn: IR_ROOM,
    explain: 'Some Google keys (Firebase, Maps) are meant to ship in apps, but an unrestricted key can be used by anyone, on your bill.',
    steps: ['In Google Cloud Console, restrict the key to your app (HTTP referrer, Android package or iOS bundle) and to only the APIs it needs.', 'If it is a server key, rotate it and move it to an environment variable.'],
    fixes: [],
  },

  // ─── Database exposure hints ─────────────────────────────────────────────
  'db.connection_string': {
    title: 'A database connection string with a password is in the code',
    severity: 'high', category: 'Database exposure', owasp: OWASP.A07, learn: ACCESS_ROOM,
    explain: 'A MongoDB, Postgres, MySQL or Redis URL with the password in it lets anyone with the code connect straight to your database — the same basic mistake behind large reported Nigerian data exposures.',
    steps: ['Change the database password.', 'Move the URL to an environment variable.', 'Make sure the database only accepts connections from your servers (IP allowlist / private network), never 0.0.0.0/0.'],
    fixes: ENV_FIXES,
  },
  'db.firebase_open_rules': {
    title: 'Firebase rules allow anyone to read and write',
    severity: 'high', category: 'Database exposure', owasp: OWASP.A01, learn: ACCESS_ROOM,
    explain: 'Rules like "allow read, write: if true" (or ".read": true) let anyone on the internet download or wipe your whole database with no login.',
    steps: ['Require sign-in, and limit each user to their own documents.', 'Test rules with the Firebase emulator before deploying.'],
    fixes: [
      { label: 'Firestore rules', lang: 'text', code: "rules_version = '2';\nservice cloud.firestore {\n  match /databases/{db}/documents {\n    match /users/{uid}/{doc=**} {\n      allow read, write: if request.auth != null && request.auth.uid == uid;\n    }\n  }\n}" },
    ],
  },

  // ── IoT firmware source — fixes come from iotChecks.js ──────────────────
  'iot.hardcoded_credentials': {
    title: 'A password or token is written into the firmware source',
    severity: 'high', category: 'IoT firmware', owasp: IOT.I1, learn: IR_ROOM,
    explain: 'A Wi-Fi password, MQTT login or cloud token in the source ends up in git, in every firmware image and in every device. Anyone with the code — or one unit and a USB cable to dump its flash — can use your broker or cloud account as you.',
    steps: [
      'Change the password or token now: treat the old one as known.',
      'Provision credentials at setup (Wi-Fi provisioning, a factory step) and store them in NVS or a file on the device that is not in git.',
      'Give each device its own MQTT/cloud credential so one leaked unit can be revoked alone.',
    ],
    fixes: iotFixes('iot-no-hardcoded-secrets'),
  },
  'iot.default_credentials': {
    title: 'The device uses a default login',
    severity: 'critical', category: 'IoT firmware', owasp: IOT.I1, learn: IR_ROOM,
    explain: 'A login like admin/admin is the same on every unit and the first thing botnets try. Mirai took over hundreds of thousands of devices with a short list of these.',
    steps: [
      'Generate a unique password per device at manufacture (print it on the label), or make the owner set one at first use.',
      'Refuse to run the control page until a non-default password is set.',
    ],
    fixes: iotFixes('iot-no-default-passwords'),
  },
  'iot.tls_not_verified': {
    title: 'TLS certificate checks are turned off',
    severity: 'high', category: 'IoT firmware', owasp: IOT.I7, learn: NET_ROOM,
    explain: 'setInsecure(), skipping the name check or CERT_NONE encrypts the connection but accepts any server. Anyone on the network path can pose as your broker or API and send the device commands or fake data.',
    steps: ['Load your server\'s CA certificate (setCACert) or the ESP-IDF certificate bundle, and remove setInsecure / skip flags.'],
    fixes: iotFixes('iot-encrypted-transport'),
  },
  'iot.plaintext_mqtt': {
    title: 'MQTT runs without TLS',
    severity: 'medium', category: 'IoT firmware', owasp: IOT.I7, learn: NET_ROOM,
    explain: 'On port 1883, the MQTT login and every message travel in plain text. Anyone on the same Wi-Fi or along the route can read them, and replay or change commands.',
    steps: ['Move the broker to MQTTS on port 8883 and verify its certificate on the device.', 'Turn off the plain listener on the broker once devices have moved.'],
    fixes: iotFixes('iot-encrypted-transport'),
  },
  'iot.plaintext_http': {
    title: 'The device sends data over plain HTTP',
    severity: 'medium', category: 'IoT firmware', owasp: IOT.I7, learn: NET_ROOM,
    explain: 'Readings, tokens and commands sent over http:// to the internet can be read and changed in transit.',
    steps: ['Use https:// with certificate verification for every request that leaves the local network.'],
    fixes: iotFixes('iot-encrypted-transport'),
  },
  'iot.ota_no_password': {
    title: 'Network firmware updates (ArduinoOTA) have no password',
    severity: 'high', category: 'IoT firmware', owasp: IOT.I4, learn: HASH_ROOM,
    explain: 'ArduinoOTA without a password lets anyone on the same network upload their own firmware to the device.',
    steps: ['Remove ArduinoOTA from production builds, or protect it with a per-device password (setPasswordHash) loaded from NVS.', 'Ship updates over HTTPS with signed images instead.'],
    fixes: iotFixes('iot-secure-updates'),
  },
  'iot.ota_insecure_transport': {
    title: 'Firmware updates are downloaded over plain HTTP',
    severity: 'high', category: 'IoT firmware', owasp: IOT.I4, learn: HASH_ROOM,
    explain: 'An update fetched over http:// can be swapped in transit, putting someone else\'s code on every device that updates.',
    steps: ['Serve updates over HTTPS and verify the certificate.', 'Sign images and enable secure boot (or signed-app verification) so a wrong image is refused.'],
    fixes: iotFixes('iot-secure-updates'),
  },
  'iot.no_flash_encryption': {
    title: 'Flash encryption is not enabled (ESP-IDF)',
    severity: 'medium', category: 'IoT firmware', owasp: IOT.I10, learn: IR_ROOM,
    explain: 'Without flash encryption, anyone holding a device can read its whole flash — Wi-Fi passwords, tokens and your firmware — with a USB-serial adapter.',
    steps: ['Enable flash encryption (and NVS encryption) for production builds, following Espressif\'s security guide.', 'Test the release process on spare boards first: release mode burns eFuses and cannot be undone.'],
    fixes: iotFixes('iot-flash-protection'),
  },
  'iot.no_secure_boot': {
    title: 'Secure boot is not enabled (ESP-IDF)',
    severity: 'low', category: 'IoT firmware', owasp: IOT.I10, learn: HASH_ROOM,
    explain: 'Without secure boot the chip runs any firmware flashed to it, so a modified image can be installed on a device someone has in hand.',
    steps: ['Enable Secure Boot v2 for production builds and keep the signing key offline.'],
    fixes: iotFixes('iot-flash-protection'),
  },
  'iot.secret_logged': {
    title: 'A password or token is printed to the serial console',
    severity: 'low', category: 'IoT firmware', owasp: IOT.I10, learn: IR_ROOM,
    explain: 'Serial logs are readable by anyone with a USB cable, and get pasted into forums and support chats.',
    steps: ['Never print secrets; print that a step happened instead.', 'Compile debug output out of release builds.'],
    fixes: iotFixes('iot-debug-closed'),
  },

  // ─── Scan notes (never deduct) ───────────────────────────────────────────
  // ── Payments (Paystack / Flutterwave) — fixes come from paymentChecks.js ──
  'payments.webhook_unsigned': {
    title: 'Paystack webhook does not check its signature',
    severity: 'high', category: 'Payments', owasp: OWASP.A08, learn: HASH_ROOM,
    explain: 'Your webhook acts on "charge.success" without proving the request came from Paystack. Anyone who finds the URL can post a fake success and be credited for free. Paystack signs each webhook: x-paystack-signature is the HMAC-SHA512 of the raw body, keyed with your secret key.',
    steps: [
      'Read the raw request body (before any JSON parser changes it).',
      'Compute HMAC-SHA512 of it with your Paystack secret key, as hex.',
      'Compare with the x-paystack-signature header using a constant-time comparison; answer 401 if it differs.',
      'Even then, verify the transaction with Paystack before giving value.',
    ],
    fixes: paymentFixes('webhook-signature').filter((f) => f.label.includes('Paystack')),
  },
  'payments.flutterwave_unsigned': {
    title: 'Flutterwave webhook does not check verif-hash',
    severity: 'high', category: 'Payments', owasp: OWASP.A08, learn: HASH_ROOM,
    explain: 'Your webhook acts on Flutterwave\'s "charge.completed" without checking the verif-hash header against the secret hash you set in the Flutterwave dashboard. Anyone can send a fake event to the URL.',
    steps: [
      'Set a long random secret hash in the Flutterwave dashboard (Settings → Webhooks) and in your server\'s environment.',
      'Reject any webhook whose verif-hash header does not equal it (constant-time comparison).',
      'Verify the transaction by id with Flutterwave before giving value.',
    ],
    fixes: paymentFixes('webhook-signature').filter((f) => f.label.includes('Flutterwave')),
  },
  'payments.unsafe_signature_compare': {
    title: 'Webhook signature compared with == instead of a constant-time check',
    severity: 'low', category: 'Payments', owasp: OWASP.A02, learn: HASH_ROOM,
    explain: 'An ordinary string comparison stops at the first different character, so its timing leaks how much of a guess was right. Over a network this is hard to exploit, but the fix is one function call.',
    steps: ['Use crypto.timingSafeEqual (Node), hash_equals (PHP) or hmac.compare_digest (Python).'],
    fixes: paymentFixes('webhook-signature').filter((f) => f.label.includes('Paystack')),
  },
  'payments.no_server_verify': {
    title: 'No server-side payment verification found',
    severity: 'high', category: 'Payments', owasp: OWASP.A08, learn: ACCESS_ROOM,
    explain: 'We saw payment code but no call to the provider\'s verify endpoint. If you mark orders paid from the redirect or the popup\'s onSuccess, anyone can call that endpoint with a made-up reference and get the product free. Your server must ask Paystack or Flutterwave directly before giving value.',
    steps: [
      'On the webhook and on the redirect, call the verify endpoint from your server with your secret key.',
      'Give value only when the status is success and the amount and currency match your order.',
      'Settle each reference once (see the payment checklist).',
    ],
    fixes: paymentFixes('verify-server-side'),
  },
  'payments.secret_env_public': {
    title: 'A payment secret is in a public environment variable',
    severity: 'high', category: 'Payments', owasp: OWASP.A05, learn: IR_ROOM,
    explain: 'Variables prefixed VITE_, NEXT_PUBLIC_, REACT_APP_, EXPO_PUBLIC_ and similar are copied into the JavaScript every visitor downloads. A secret key stored in one is public, whatever the file it came from.',
    steps: [
      'Rename the variable without the public prefix and use it only in server code.',
      'If the app was ever built and deployed with it, treat the key as leaked: roll it in the dashboard.',
      'Give the browser only the public key (pk_…, FLWPUBK-…).',
    ],
    fixes: [...paymentFixes('secret-server-only'), ...ENV_FIXES.filter((f) => /React|Flutter/.test(f.label))],
  },
  'payments.secret_in_client': {
    title: 'A payment secret key is in client or mobile code',
    severity: 'high', category: 'Payments', owasp: OWASP.A05, learn: IR_ROOM,
    explain: 'This file ships to users\' browsers or phones, so the secret key in it is readable by anyone who loads the page or unpacks the app. With it they can refund, transfer or read your transactions. Only the public key belongs in client code.',
    steps: [
      'Move every call that needs the secret key to your server.',
      'Roll the key in the dashboard: it has already shipped.',
      'Rebuild and release the app so old versions stop working with the old key.',
    ],
    fixes: [...paymentFixes('secret-server-only'), ...ENV_FIXES.filter((f) => /React|Flutter/.test(f.label))],
  },
  'payments.key_environment_mismatch': {
    title: 'Test and live payment keys are mixed up',
    severity: 'medium', category: 'Payments', owasp: OWASP.A05, learn: IR_ROOM,
    explain: 'A test key in production configuration makes payments look successful while no money moves; a live key in development or example files is one more place it can leak from.',
    steps: [
      'Keep test keys in development and staging settings only, live keys in production settings only.',
      'Make the app refuse to start when the key does not match the environment.',
    ],
    fixes: paymentFixes('test-live-separation'),
  },
  'scan.check_failed': {
    title: 'A check could not finish',
    severity: 'info', category: 'Scan notes', owasp: null, learn: null,
    explain: 'One check timed out or could not reach your site, so its results are missing from this scan. It did not lower your score. Try again later.',
    steps: [], fixes: [],
  },
  'scan.offsite_redirect': {
    title: 'The site redirects to an address that is not verified',
    severity: 'info', category: 'Scan notes', owasp: null, learn: null,
    explain: 'SecureBuild only checks the host you verified (and its www. twin). Your site redirects somewhere else, so that destination was not checked. Add it as its own project to check it.',
    steps: [], fixes: [],
  },
};

export const SEVERITY_ORDER = ['critical', 'high', 'medium', 'low', 'info'];
export const SEVERITY_LABEL = { critical: 'Critical', high: 'High', medium: 'Medium', low: 'Low', info: 'Info' };

/** Catalogue entry for a stored key, with a safe fallback for unknown keys. */
export function findingInfo(key) {
  return FINDINGS[key] ?? {
    title: 'Finding', severity: 'info', category: 'Other', owasp: null, learn: null,
    explain: 'This finding came from a newer version of SecureBuild.', steps: [], fixes: [],
  };
}
