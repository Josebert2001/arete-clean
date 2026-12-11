# SecureBuild

*Build it. Break it. Secure it.* A guided, passive security check for Nigerian builders,
inside Areté. This document covers Phase 1 (the MVP) and Phase 2 (payment checks and the guided audit).

## What a builder does

1. **Profile** (`/securebuild/start`) — five questions: how they found us, builder type,
   product category, main concern, prior audits. Stored in `sb_profiles`; feeds the
   research export.
2. **Project** (`/securebuild/projects`) — name, type, category, optional live URL and
   public GitHub repo.
3. **Prove ownership** — a DNS TXT record `arete-verify=<token>` on the host (or on
   `_arete-verify.<host>`), or a file at `https://<host>/.well-known/arete-verify.txt`
   containing the token. Changing the URL resets verification and issues a new token
   (database trigger). Ownership is re-checked before **every** URL scan.
4. **Run checks** — the verified live site, an uploaded `.zip` / `package-lock.json` /
   `composer.lock` / `requirements.txt` (≤ 20 MB), and/or the public repo. The builder
   must tick a consent box citing the Cybercrimes Act 2015. 5 scans per project per day.
5. **Results** — 0–100 score (critical −25, high −10, medium −4, low −1, floor 0), grade
   A ≥ 90 / B 75–89 / C 60–74 / D 40–59 / F < 40, a trend across scans, and findings with
   plain-English explanations, evidence (secrets masked), fixes per framework, OWASP
   reference and an Areté lesson. Builders mark findings fixed or accepted.
6. **PDF report** — one click; built on the server, stored privately, downloaded through a
   10-minute signed link.
7. **NDPA 2023 checklist** (`/projects/:id/ndpa`) — 15 weighted Yes / No / Not sure items,
   a readiness score, templates (privacy policy generator, consent wording, breach notices
   to the NDPC and to users) and a PDF. *Guidance, not legal advice.*
8. **Badge** — a grade A or B on a scan of the verified live site, with every check
   finishing, earns a badge valid for 90 days. It ends early when a later scan of the site
   scores lower or cannot finish a check, when ownership can no longer be proved, or when
   the project's address changes (the public view calls a badge current only while the
   project is still verified for the badge's host). Private until the owner makes it
   public; then embeddable as an SVG linking to `/securebuild/verify/:id`, which states
   what was and was not checked. Older badges that are still public are listed on the
   badge panel, each with its own "Make private" button.

9. **Payment checks** (`/projects/:id/payments`) — six Paystack / Flutterwave items: secret
   keys server-only, webhook signatures, server-side verification, amount and currency,
   idempotency, test/live separation. Each has a plain-English reason and wrong and right
   code for Node/Express, Laravel and Django (webhooks for both providers). The latest
   scan that looked at code pins its payment findings to the item they break. Score:
   "x of 6 in place".
10. **Guided audit** (`/projects/:id/audit`) — eight steps, about 30 minutes:
    1. Threat model — what data, who the users are, entry points, and the six STRIDE
       questions (free text, saved as the builder types).
    2. Sign-in and sessions — password hashing, rate limits, 2FA, JWTs, cookies, reset.
    3. Input and the OWASP Top 10 — access control/IDOR, SQL injection, validation, XSS,
       uploads, SSRF, CORS, debug mode.
    4. Data protection — HTTPS, encryption at rest, sensitive fields, tested backups,
       minimisation.
    5. Dependencies and secrets — shows the latest scan, then lockfiles, updates, `.env`
       hygiene and key rotation.
    6. Cloud and database — Supabase RLS, Firebase rules, MongoDB exposure, private
       buckets, admin panels, least privilege ("Does not apply" where it fits).
    7. Logging and incident readiness — events, no secrets in logs, alerts, a written plan
       including NDPC notification within 72 hours, retention.
    8. Fix plan — Fix now / Fix next / When you can, built by `buildFixPlan()` from the
       latest scan's open findings, the answers, and the payment answers. Download as
       text or PDF.

    The current step, completed steps and threat model live in `sb_wizard_progress`;
    answers in `sb_checklist_answers`. Leave at any point and the audit reopens on the
    same step.
11. **IoT device checks** (`/projects/:id/iot`, shown for projects of type *IoT device*) —
    eleven items drawn from ETSI EN 303 645 and the OWASP IoT Top 10: no default or shared
    passwords, no credentials in firmware, encrypted and verified transport, signed and
    authenticated updates, flash encryption and secure boot, debug ports closed, local
    interfaces locked, per-device identity, a written update plan, current components,
    and a factory reset that wipes data. The code-level items have wrong and right
    examples for Arduino (ESP32), ESP-IDF and MicroPython. Upload firmware **source** (not a
    `.bin` image) and the scan pins its IoT findings to the item they break. IoT answers
    join the guided audit's fix plan once any is given (weight 3 → high, 2 → medium,
    1 → low).
12. **Incident playbook** (`/securebuild/incident`, public, prerendered, no sign-in) — "I got
    hacked. What now?": a *Right now* box (money moving → bank and payment provider; data
    leaking → maintenance mode), then seven phases and 30 tickable steps: the first hour
    (write down when you became aware, do not wipe, contain, change passwords from a clean
    device, one lead and a timeline), rotating every key (in the right order, Paystack /
    Flutterwave / cloud / code access, looking for what the attacker left behind), keeping
    evidence, assessing what was affected, reporting, recovering and the review afterwards.
    A **72-hour clock** from "when did you become aware" shows the two deadlines: the NDPC
    notice (NDPA 2023 s.40) and the CERT report through the sector CERT/SOC or ngCERT
    (`cert.gov.ng/incident-report`, `incident@cert.gov.ng`; Cybercrimes (Amendment) Act 2024
    s.21). The NDPC and user breach-notice templates are on the page, and the whole
    checklist downloads as text. Progress stays in this browser (`securebuild-incident-v1`
    in localStorage): the page must work for someone who cannot trust their own accounts,
    and nothing about their incident is sent anywhere. *Guidance, not legal advice; not yet
    reviewed by a lawyer.*
13. **Security Advisor** (`/projects/:id/advisor`) — plain-language questions answered from
    SecureBuild's **own** guides only (the finding catalogue, payment, IoT and audit checks,
    the NDPA checklist and the incident playbook — about 150 sections), with the sections it
    used listed as numbered sources linking back to them. Retrieval is a BM25 ranker in
    memory (`api/_lib/securebuild/advisor.js`): no web search, no vector database, no new
    service. The answer comes from the shared model chain (`api/_lib/model.js`, light tier:
    Gemini flash-lite → Groq → OpenRouter, whichever keys are set). Questions and answers are
    not stored.
14. **Student review** (project page → *Student review*) — a builder asks an approved Areté
    student auditor for a written second opinion. They tick what the auditor may read
    (latest scan, payment/IoT answers, guided audit + threat model, NDPA answers) and
    consent; the project's name, address, repository, uploaded code, notes and the
    builder's identity are never shared. The auditor reads it in a workspace at
    `/securebuild/auditors/reviews/:id` and writes a summary and a review, which the builder
    sees on the project page under a disclaimer that it is one supervised learner's opinion,
    not a penetration test, audit opinion or certification. **The auditor never touches the
    product.**

    Students apply at `/securebuild/auditors`: at least 12 of the 18 Security rooms solved
    (counted from their `security-progress-v1` row, which is self-reported) plus an
    admin's approval on `/securebuild/admin`, and five commitments ticked. Up to 2 reviews at
    a time; a claim lapses back to the queue after 7 days. **An admin reads each auditor's
    first 2 reviews before the builder sees them** (migration `20261209000000`): they are
    held in columns the builder cannot read, and the admin publishes them or sends them back
    with a note, which reopens the claim for 7 days with the draft prefilled. From the third
    review on, submissions reach the builder at once. Until then a held review counts towards
    the two requests an auditor may hold. Everything an auditor does is a
    `SECURITY DEFINER` function in `20261208000000` (`sb_claim_review`, `sb_review_material`,
    `sb_submit_review`, …) — they have no read access to any builder table.

    **Money:** reviews launch **free** (`SECUREBUILD_REVIEW.priceKobo: null`, owner decision
    of 9 December 2026), so requests go straight to the queue and pilot reviews are unpaid.
    The planned price is ₦7,000 with 60% (₦4,200) to the auditor (`plannedPriceKobo` /
    `auditorShare`, decided 6 December 2026). To start charging, set `priceKobo` to
    `plannedPriceKobo` — the request form, the auditor page and the Terms all follow. With a price set but billing off, a request is refused (503 `not_configured`)
    rather than given away. The admin panel prefills each payout with the owed share
    (`auditorPayoutKobo()` in `reviewTerms.js`). The refund policy builders see — full refund
    before pickup, or if nothing is delivered in 21 days; rewrite or refund within 14 days for
    a review that is not as described — is `REVIEW_REFUND` in the same file, and the Terms
    of Service render it from there. See [securebuild-legal-review.md](securebuild-legal-review.md).
    With billing on (`PAYSTACK_SECRET_KEY` + service-role key), the request waits
    for payment through the same Paystack account as Premium (reference `sbrev_…`, settled
    only after Paystack's verify API confirms the amount, by the browser return trip or the
    webhook). A builder who opens a second checkout is still credited for the first if they
    pay it: the request is found through Paystack's own record of that payment, and a
    request paid twice is flagged to Sentry for a refund. Areté pays the auditor by bank transfer and records it on the admin panel;
    nothing in the app moves money out. A refund (including a paid request cancelled by an
    admin) is done in the Paystack dashboard.

## What the scanner checks (all passive)

| Check | Where | Notes |
|---|---|---|
| TLS | live site | expired / invalid / expiring within 21 days, TLS 1.0/1.1 still accepted |
| Security headers | live site | CSP, HSTS (missing or < 6 months), frame protection, nosniff, Referrer-Policy, Permissions-Policy, version disclosure, HTTP → HTTPS redirect |
| Cookies | live site | Secure, HttpOnly, SameSite — names only, never values |
| Exposed files | live site | `.env`, `.git/`, backups, `phpinfo.php`, `.DS_Store`, `server-status`, directory listings — reads at most 512 bytes to fingerprint, then discards |
| Dependencies | upload / repo | npm, Composer and pip lockfiles against OSV.dev |
| Secrets | upload / repo | Paystack, Flutterwave, AWS, GitHub, Slack, Google, private keys, Supabase service-role JWTs; masked before storage |
| Database exposure | upload / repo | connection strings with credentials, open Firebase rules |
| Payments | upload / repo | Paystack webhook without an HMAC-SHA512 check of `x-paystack-signature`, Flutterwave webhook without `verif-hash`, signature compared with `==`, no call to the provider's verify endpoint, a payment secret behind `VITE_` / `NEXT_PUBLIC_` / `REACT_APP_` / `EXPO_PUBLIC_`…, a secret key in client or mobile code, a test key in production config or a live key in example/dev files. Heuristic: evidence says what was not seen, since a backend in another repo is invisible |
| IoT firmware | upload / repo | Only when the code looks like firmware (`.ino`, `platformio.ini`, `sdkconfig`, ESP/Arduino headers, MicroPython `network`/`machine`). Wi-Fi, MQTT, OTA, hotspot and cloud credentials hard-coded in source or `sdkconfig` (masked, one finding per kind per file), default logins such as `admin`/`admin`, TLS verification switched off (`setInsecure`, `CERT_NONE`), plain MQTT on 1883 or HTTP to a public host, `ArduinoOTA` without a password, firmware fetched over HTTP, flash encryption / secure boot off in `sdkconfig`, and a secret printed to the serial log. Placeholders, examples, tests and library folders (`.pio`, `managed_components`) are skipped. Fuses and settings burned onto the chip are invisible to a source scan, and the evidence says so |

Nothing is attacked, brute-forced or changed. Found secrets are never stored: only file,
line, type and a masked preview.

## Security design

- **All scanning is server-side** (`api/securebuild/[action].js` → `api/_securebuild/*`).
  No keys reach the browser.
- **SSRF** (`api/_lib/securebuild/host.js`, `safeFetch.js`): only http/https on ports 80/443,
  no IP literals or internal names; every resolved address is checked against private,
  loopback, link-local, CGNAT, multicast, documentation and IPv6 transition ranges; the
  connection is pinned to the checked address (no DNS rebinding); redirects are followed by
  hand, re-validated each hop and must stay on the verified site; byte and time caps.
- **The auditor cannot tell whose product it is.** `sb_review_material()` returns the
  product's type and category, never its name, URL, repository, notes, uploads or owner, and
  (migration `20261211000000`) runs every evidence string and threat-model answer through
  `sb_reviewer_redact()`, which replaces the host, GitHub owner and repository, and product
  name with "[hidden]". `scan.offsite_redirect` evidence is dropped, since the address it
  names is not one we can list. It is a best effort over what the builder told us — a cookie
  named after a brand that is not the project name still shows — which the share option says.
- **Research opt-out.** `sb_profiles.research_opt_out` (migration `20261209010000`) keeps a
  builder's answers out of `sb_admin_profile_export()` entirely. While the column is missing
  the profile saves without it — unless the builder ticked it, which is refused rather than
  dropped (`isMissingOptOutColumn()` in `useSecureBuild.js`).
- **Payment records outlive the account.** A `BEFORE DELETE` trigger on
  `sb_review_requests` copies a paid request's reference, Paystack id, amount, dates and
  payout into `sb_review_payment_records` — no user, project or review text — so deleting a
  project or account does not erase the accounts. Service role / SQL editor only.
- **Reports follow their project.** PDF reports live in the private `securebuild-reports`
  bucket at `<uid>/<projectId>/…`. Their `sb_reports` row goes when the project or the
  account is deleted, and the daily cron (`sweepSecureBuildReports` in
  `api/cron/sweep-materials.js`) removes any report older than an hour that has no row — so
  a deleted project's reports are gone within a day.
- **Certificates are always validated**, including in the TLS check: a certificate Node
  rejects (expired, self-signed, wrong name…) is reported by its error code, never by
  switching validation off. So the ownership file cannot be forged in transit; a site with
  a broken certificate verifies by DNS and gets "could not finish" on its header checks.
- **Builders cannot forge results.** `authenticated` can write only its profile, project
  details, NDPA answers, a finding's status and a badge's `public` flag (column-level
  grants). Verification, scans, findings, reports and badges are written by the server with
  the service role, scoped to the already-verified user.
- **Uploads** go to the private `securebuild-uploads` bucket under `<uid>/`, are deleted in a
  `finally` block after the scan, and swept by the daily cron after 1 hour if a scan died.
  Zip extraction caps entries, per-file and total size, and compression ratio.
- **Reports** live in the private `securebuild-reports` bucket with no student policy; the
  only way in is the short signed link.
- **Audit log** `sb_audit_events` records every verify, scan and report (no grants to
  students; never holds secrets).
- **Daily cap fails closed**: if the scan count cannot be read, no scan runs.
- **Advisor is defensive only.** A filter refuses requests to attack, get into or test
  someone else's system before any model is called; the system prompt forbids exploit
  code, payloads and phishing content, demands citations, and treats the question and the
  sources as data. Anything shaped like a real secret (Paystack/Flutterwave keys, AWS keys,
  GitHub tokens, service-role JWTs…) is replaced with `[secret removed]` before the
  question reaches a model, and the builder is told to rotate it. Questions are never
  logged. Limits: 8 per 10 minutes per IP, 20 per hour per builder. With no model key, or
  every provider failing, it still returns the three most relevant sections.
- **Student auditors see only what was shared.** `sb_review_material()` answers only to the
  auditor holding a live claim and returns the product's type and category — never its
  name, URL, repository, notes, uploads or owner. The builder's column grant on
  `sb_review_requests` excludes the auditor's id and the payout. The price is read on the
  server, never from the request; a review payment opens the request only when Paystack's
  verify API reports the full amount in naira for a reference Areté minted.

## Setup

1. Apply `supabase/migrations/20261205000000_securebuild.sql` in the Supabase SQL editor.
   It creates the `sb_*` tables, RLS, the public badge view, the admin RPCs and both private
   buckets. Then apply `20261206000000_securebuild_audit.sql` (Phase 2: `sb_checklist_answers`,
   `sb_wizard_progress`, and the `wizard` report type). `/admin` → Database setup shows
   whether each has been applied. Until the second one is, the payment and audit pages
   show "SecureBuild is not set up yet"; Phase 1 keeps working. Then apply
   `20261207000000_securebuild_iot.sql` (Phase 3: allows the `iot` checklist in
   `sb_checklist_answers`). Until it is, IoT answers fail to save with a clear message;
   the scan's IoT findings still work. Then apply `20261208000000_securebuild_auditors.sql`
   (Phase 3: `sb_auditors`, `sb_review_requests` and the auditor/admin functions). Until it
   is, the Student review section and `/securebuild/auditors` say the programme is not set
   up. Then apply `20261209000000_securebuild_review_check.sql` (an admin checks each new
   auditor's first two reviews). Until it is, reviews go straight to the builder. Then apply
   `20261209010000_securebuild_launch_privacy.sql` (research opt-out; payment records kept
   when a project or account is deleted). Until it is, a builder who ticks the opt-out is
   asked to untick it rather than having it silently ignored. Then apply
   `20261211000000_securebuild_reviewer_redaction.sql` (the auditor sees scan evidence and
   threat-model notes with the site, repository and product name hidden). Until it is,
   evidence such as "http://<site>/ answered 200" reaches the auditor as written. Then apply
   `20261211010000_securebuild_badge_current.sql` (a badge stops being current once the
   project's verification lapses or its address changes). Until it is, the badge SVG and
   the verify page keep calling such a badge current until its 90 days run out.

   Every file is safe to run twice, but run them **in this order**: several later files
   rewrite a function an earlier one created, so re-running an older file on its own puts
   the older version back (`/admin` → Database setup then shows the later file as missing —
   re-run it). Re-running `20261208000000` after `20261209000000` stops with "cannot change
   return type of existing function" and changes nothing; that is expected.
2. Optional: run the two checks in `supabase/tests/` in the SQL editor. Each creates
   throwaway users inside a transaction and rolls back.
   - `securebuild_rls.sql` asserts user A cannot read or change user B's rows (including
     payment/audit answers and wizard progress) or forge verification, scans or badges.
   - `securebuild_auditors_rls.sql` walks a review end to end: the room gate, admin
     approval, the builder's hidden columns, one auditor per claim, the material carrying no
     name, URL, repository or secret, held first reviews, return and publish, the two-review
     limit, drafts never passing to another auditor, revocation, the research opt-out and
     the payment record surviving deletion. Apply every SecureBuild migration first.

   Both were run against a local Postgres 16 with every migration in this repository
   applied in order (11 December 2026) and passed.
3. Make sure these are set in Vercel (no new variables are introduced by SecureBuild):

| Variable | Why |
|---|---|
| `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` | client, RLS reads, public badge view |
| `SUPABASE_SERVICE_ROLE_KEY` | verify, scan, report write results; without it those answer 503 |
| `CRON_SECRET` | the daily sweep also clears stale SecureBuild uploads |
| `GEMINI_API_KEY` / `GROQ_API_KEY` / `OPENROUTER_API_KEY` | optional, already used by the tutor: the Security Advisor's answers. Without any, it lists matching sections only |
| `PAYSTACK_SECRET_KEY` | optional, already used by Premium: paid student reviews. Only matters once a review price is set in `plans.js` |

The GitHub repo check uses GitHub's API unauthenticated (60 requests/hour per server IP).

4. **Before launch, scan aretecyb.tech itself**: add it as a project, verify with the DNS
   record, run the checks, and fix anything high or critical.

## Admin

`/securebuild/admin` (admins only, enforced by `is_admin()` in the database): builder and
project counts, verified projects, finished scans, average score and improvement, answer
distributions, the most common findings, and a CSV export with exactly these columns:

```
Record_ID,Platform,Builder_Type,Product_Category,Query_Topic,Prior_Security_Audit
```

The export is pseudonymous — a record number and the five answers, never a name, email or
user id. Category strings come from the `csv` field in `src/data/securebuild/profileQuestions.js`.

## Testing

```bash
npm test -- securebuild     # SSRF, ownership verification, scanner, secrets masking, OSV,
                            # scan API, score/grade, NDPA, PDFs, badge, CSV, verify page,
                            # payment checks + page, audit wizard + fix plan, IoT checks,
                            # incident playbook, advisor, student auditor programme
```

Live scanning needs network access to the target and is not exercised by the unit tests;
check it on a preview deployment against a domain you own.

## Not legal advice

The NDPA checklist, templates and every legal notice are guidance written for builders and
have not been reviewed by a lawyer. Section references were checked against secondary
sources. Have a Nigerian data protection lawyer review `src/data/securebuild/ndpaChecklist.js`,
`ndpaTemplates.js`, the landing page's legal notice and the scan consent text before
relying on them commercially. The same goes for the incident playbook
(`incidentPlaybook.js`), the advisor's disclaimer, and the Student Auditor commitments,
consent text and review disclaimer (`auditorProgramme.js`).
