# Areté — Student-built Academic Companion for University of Uyo

> ἀρετή (ar-eh-TAY) · Greek · "excellence achieved through practice"

A student-built academic aid for University of Uyo students across supported departments. It includes course catalogues, four interactive tracks (Java, Python, C, and a Security/CTF track), an AI tutor, a code explainer, synced progress, and a study-plan calendar export.

Independent of the University of Uyo and its departments; this is not an official university service. Live at **https://www.aretecyb.tech**.

---

## What's inside

### Cybersecurity for independent learners

`/cybersecurity` is a public entry page with a phishing sample that needs no account,
the existing 18-room security track overview, and a team pilot inquiry. Learners can
choose independent learning at signup without a university department, registration
number, or year level. Independent welcome and home screens lead into security practice.

Before deploying this flow, apply `supabase/migrations/20261108010000_independent_learners.sql`.
See [the rollout guide](docs/cybersecurity-entry-rollout.md) for database and auth redirect checks.

### SecureBuild — security checks for Nigerian builders

`/securebuild` ("Build it. Break it. Secure it.") is a guided, passive security check for
products built by startups, students, freelancers, IoT makers and SME teams. A builder
answers five profile questions, adds a project, **proves they own the domain** (DNS TXT
`arete-verify=<token>` or `/.well-known/arete-verify.txt`), and runs checks: TLS, security
headers, cookies, exposed files, known-vulnerable dependencies (OSV.dev), secrets in code
and database exposure hints. Every finding explains the problem in plain English, with
fixes for React, Node/Express, Django, Laravel and Flutter, an OWASP reference and an
Areté lesson. The project gets a 0–100 score and A–F grade, a PDF report, an NDPA 2023
readiness checklist with templates, and — for grade B or better on the verified live
site — a public badge valid for 90 days.

Phase 2 adds **payment checks** for Paystack and Flutterwave (a six-item checklist with
wrong and right code for Node/Express, Laravel and Django, plus static checks for
unsigned webhooks, missing server-side verification and leaked or misplaced keys) and a
**guided audit**: eight steps in about 30 minutes — threat model (STRIDE), sign-in and
sessions, input and the OWASP Top 10, data protection, dependencies and secrets, cloud
and database settings, logging and incident readiness — ending in a prioritised fix plan
(on screen, as text, or as a PDF) that merges the answers with the latest scan. Progress
is saved, so a builder can stop and resume.

Phase 3 adds **IoT device checks** for hardware makers: an eleven-item checklist (ETSI EN
303 645 / OWASP IoT Top 10) with wrong and right code for Arduino (ESP32), ESP-IDF and
MicroPython, and a firmware-source scan for hard-coded Wi-Fi/MQTT/OTA credentials,
default logins, disabled TLS verification, plaintext MQTT and HTTP, unprotected OTA, and
flash encryption or secure boot left off in `sdkconfig`. It also adds a public **incident
playbook** at `/securebuild/incident` — "I got hacked. What now?" — with the first hour,
key rotation, evidence, a 72-hour clock for the NDPC notice and the CERT/ngCERT report,
the breach-notice templates and a downloadable checklist, and a **Security Advisor**
(`/securebuild/projects/:id/advisor`) that answers questions from SecureBuild's own guides
with numbered sources — defensive only, pasted secrets removed before any model sees them,
and nothing stored. It uses the existing AI keys; with none set it lists the matching
sections. Finally, a **Student Auditor programme** (`/securebuild/auditors`): Areté
students who have solved 12 of the 18 Security rooms and been approved by an admin review
what a builder chose to share — scan findings and checklist answers, never the product's
name, address or code — and write a plain-English second opinion. Reviews **launch free**
(a pilot; auditors are unpaid). The planned price is **₦7,000** with **60% (₦4,200)** to the
auditor: to start charging, set `priceKobo` to `plannedPriceKobo` in `src/data/plans.js`
and set `PAYSTACK_SECRET_KEY` (with a price set and billing off, requests are refused
rather than given away). Builders can keep their "about you" answers out of the research
count. The refund policy, price and pay are stated in
the Terms of Service from `src/data/securebuild/reviewTerms.js`. An admin reads each
auditor's first two reviews before the builder sees them. Full guide:
[docs/securebuild.md](docs/securebuild.md); legal review and open questions for a lawyer:
[docs/securebuild-legal-review.md](docs/securebuild-legal-review.md).

```mermaid
flowchart LR
  B[Builder's browser] -->|own rows via RLS: profile, projects, NDPA,<br/>payment + audit answers, wizard progress| DB[(Supabase: sb_* tables)]
  B -->|upload .zip / lockfile| UP[(securebuild-uploads, private)]
  B -->|POST verify / scan / report / advisor| R["api/securebuild/[action].js"]
  R --> ADV[advisor: BM25 over SecureBuild guides] --> AI[model chain: Gemini / Groq / OpenRouter]
  R --> REV[reviews: request, pay, verify] -->|sbrev_ checkout + verify| PS[Paystack]
  PS -->|charge.success webhook| R
  A[Student auditor's browser] -->|claim / read shared material / submit:<br/>SECURITY DEFINER functions only| DB
  R --> V[verify: DNS TXT or well-known file]
  R --> S[scan]
  S -->|SSRF-safe fetch, pinned IP| SITE[Builder's verified website]
  S -->|read then delete| UP
  S --> OSV[OSV.dev]
  S --> GH[GitHub public repo]
  S --> PAY[payment checks: webhooks, verify, keys]
  S --> IOT[IoT firmware checks: credentials, TLS, OTA, sdkconfig]
  S -->|service role: scans, findings, badges| DB
  R --> P[report: pdf-lib] -->|service role| REP[(securebuild-reports, private)]
  P -->|10-min signed link| B
  W[Any website] -->|img| BADGE[GET badge SVG] -->|anon: sb_badges_public| DB
  C[Daily cron] -->|sweep uploads older than 1 h| UP
```

Apply `supabase/migrations/20261205000000_securebuild.sql` and then
`20261206000000_securebuild_audit.sql` (payment and audit answers, wizard progress) and
`20261207000000_securebuild_iot.sql` (IoT answers) and
`20261208000000_securebuild_auditors.sql` (student reviews) and
`20261209000000_securebuild_review_check.sql` (admin check of each auditor's first two
reviews) and `20261209010000_securebuild_launch_privacy.sql` (research opt-out, payment
records kept on deletion) and `20261211000000_securebuild_reviewer_redaction.sql` (the
student auditor sees no site address, repository or product name) and
`20261211010000_securebuild_badge_current.sql` (a badge ends when verification lapses)
before deploying, and set
`SUPABASE_SERVICE_ROLE_KEY` (the scanner, verification and reports write with it).

### Cybersecurity career discovery

`/careers` introduces blue team, red team, GRC, AppSec and planned specialties.
The first implementation includes a 30-question server-scored guidance quiz,
an account-saved direction and roadmap, and four synthetic evidence worksheets
with reflection, worked feedback and export. Full assessed pathways, reviewer
services, employer referrals and Linux VMs are still in development.

Apply `supabase/migrations/20261109000000_career_placement.sql` and verify its
policies before enabling `CAREER_PLACEMENT_ENABLED=true`. See the
[career discovery rollout](docs/career-discovery-rollout.md) for auth redirects,
API setup, integration checks and current verification limits.

An optional independent blue-team investigation pilot adds assigned case evidence,
saved report drafts, a containment simulator, immutable final submissions and an
assigned reviewer workspace. It requires the second migration and its own
`CAREER_ASSESSMENT_ENABLED` switch. See the
[investigation rollout](docs/blue-investigation-rollout.md) before enabling it.

The placement release keeps `CAREER_ASSESSMENT_ENABLED=false`: no investigation
or reviewer links appear on the roadmap, bookmarked assessment routes are gated,
and assessment APIs return unavailable before querying their deferred tables.

### Course Hub — all four years

The course hub covers the complete B.Sc. Cybersecurity programme: **57 courses** across 100L–400L, both semesters. Every course has a description, topic outline, recommended textbooks, study tips, and search terms for free online resources. A handful of courses also ship full **lecture notes** (definitions, bullet sections, term lists that double as flashcards, tables, MOSCA calculators, code blocks) with a "Simplify this" button that rewrites a dense section in plain English.

| Level | Courses |
| ----- | ------- |
| 100L  | 16      |
| 200L  | 14      |
| 300L  | 13      |
| 400L  | 14      |

### Interactive tracks — 55 modules

| Track    | Modules | Course        | Format |
| -------- | ------- | ------------- | ------ |
| Java     | 13      | COS 221       | Theory + code + playground + quiz + project |
| Python   | 12      | COS 121       | Theory + code + playground + quiz + project |
| C        | 12      | —             | Theory + code + playground + quiz + project |
| Security | 18      | CYB           | Theory + quiz + **capture-the-flag challenge** |

The **Security track** is 18 CTF-style rooms — CIA triad, encoding vs. encryption, classical/modern crypto, hashing, password cracking, networking, HTTP, SQL injection, the Linux CLI, digital forensics, phishing, firewalls, cross-site scripting, access control and IDOR, log analysis, password storage and salting, packet reading, and incident response. Each room ends in a flag, validated client-side (SHA-256, no backend) with escalating hints. Every challenge can be solved from the supplied browser evidence. The first four flag challenges are free; the remaining fourteen require Premium, while theory and practice content remain available under the existing free limits. The other three tracks add a runnable in-browser code playground (via JDoodle) that the Security track skips.

### AI features

All AI endpoints run on a **multi-provider fallback chain** (Gemini → Groq → OpenRouter) — each request tries providers in order and keeps text once one succeeds, so a single provider's rate limit or outage doesn't take a feature down. Only providers with a configured API key are included in the chain, so the app degrades gracefully with just one key set.

| Feature | Where | What it does | Rate limit |
| ------- | ----- | ------------- | ---------- |
| AI Tutor | `/tutor` | Full-page chat that knows every course and module, calibrated to the student's year; can look up a student's own progress and course/module detail as tools | 8 / 10 min / IP |
| Code Explainer | `/explainer` | Paste Java, Python, C, or C++ and get a plain-English breakdown | 8 / 10 min / IP |
| Course AI Chat | every course page | A course-scoped assistant embedded in `CourseDetail`, pinned to that course's code and title | 8 / 10 min / IP |
| Explain This | lecture notes & course text (signed-in only) | Highlight a passage → live web search (Groq `compound-mini`) → inline plain-language explanation with cited sources | 4 / 10 min / IP |
| Simplify This | lecture notes | Rewrites a dense section in plain English; result is cached in the browser | 8 / 10 min / IP |
| Material Extraction | course materials upload (signed-in only) | Extracts text from uploaded `.txt`/`.docx`/`.pdf` files so the tutor can reference them | 20 / 10 min / IP |

### Accounts & cloud sync

Sign-in is **Google OAuth** or a Supabase email **magic link** (no password, no 6-digit code — free-tier Supabase can't send custom code emails). **An account is required for all study pages** — the landing page stays public, everything else redirects signed-out visitors to `/signin`. Signed-in students get:
- Progress synced across devices (module completion, quiz scores) — dual-written to `localStorage` and Supabase, 1s debounce
- A profile setup flow (`/setup-profile`) that captures level/department so the AI Tutor can personalize
- **Course material uploads** — students can attach files to a course page for classmates and the AI to reference
- **Resume where you left off** — the app remembers your last-visited study page and returns you there after signing in

### Study Planner

`/planner` turns a student's level + semester into a weekly revision timetable, generated entirely from the course data already in the app (no lecture times needed) — heavier courses get proportionally more weekly time. Exports as a downloadable **.ics** file (Google/Apple/Outlook-compatible) or a one-click "Add to Google Calendar" link, anchored to Africa/Lagos time.

### App-wide features

- **Guided course finder** — homepage walks you through: pick your year → pick your semester → see your courses
- **Install guide** — JDK + NetBeans setup, step by step with an interactive checklist
- **Cheatsheet** — quick syntax reference across Java, Python, and C
- **Dark mode** — full light/dark theme, persisted and synced to the mobile browser chrome color
- **Progress tracking** — per-track and per-course, with a dashboard view
- **Error monitoring** — Sentry on both frontend and API (optional, no-ops if unset)

---

## App map

```
/                       Home (guided year → semester → course finder)
/courses                Full course hub — all years, level tabs
/courses/:slug          Individual course (topics, textbooks, lecture notes, AI chat, materials)
/lab                    Browse all four tracks (Java, Python, C, Security)
/tracks/:lang           Module list for java | python | c | security
/tracks/:lang/:id       Module detail (theory, code, playground/CTF challenge, quiz, project)
/install                JDK + NetBeans setup walkthrough
/tutor                  AI Tutor (full-page chat)
/explainer              Code Explainer
/cheatsheet             Syntax cheatsheet
/planner                Study-plan generator + calendar export
/signin                 Sign-in (Google or email magic link)
/setup-profile          Post-signup profile setup (level/department)
/welcome                Landing page for new signed-in users
/securebuild            SecureBuild landing (public, prerendered)
/securebuild/start      Builder profile (five questions)
/securebuild/projects   Projects; /:id for verify, scan, results, badge; /:id/ndpa for the NDPA checklist;
                        /:id/payments for payment checks; /:id/audit for the guided audit;
                        /:id/iot for IoT device checks; /:id/advisor for the Security Advisor
/securebuild/auditors   Student Auditor programme: apply, the review queue, your reviews
/securebuild/auditors/reviews/:id  An auditor's review workspace
/securebuild/incident   "I got hacked" incident playbook (public, prerendered)
/securebuild/verify/:id Public badge check page
/securebuild/admin      SecureBuild research dashboard + CSV export (admins)
```

Legacy `/tracks` (bare) redirects to `/lab`; `/modules` and `/modules/:id` redirect to the Java track.

---

## Running locally

```bash
npm install
npm run dev
```

Open http://localhost:5173.

Plain `npm run dev` serves the frontend only. To exercise `/api/*` endpoints locally (tutor, explainer, run, research, extract, simplify), use `vercel dev` or deploy to a Vercel preview environment.

AI and playground features degrade gracefully when keys are missing — pages show a friendly "not configured yet" message instead of erroring. The rest of the app works fully without any keys.

## Building for production

```bash
npm run build     # runs scripts/validate-modules.mjs first, then vite build
```

Output goes to `dist/`. Deploy anywhere that serves static files; `/api/*` requires a platform that runs Vercel-style serverless functions (or an equivalent adapter).

### Deploy to Vercel

1. Push to GitHub
2. Import on vercel.com
3. Framework: **Vite** · Build command: `npm run build` · Output directory: `dist`
4. Add the environment variables below in Project → Settings → Environment Variables
5. Deploy

---

## Environment variables

Copy `.env.example` to `.env.local` for local dev (never commit `.env.local`).

```bash
# --- AI providers (at least one; chain tries them in this order) ---
GEMINI_API_KEY=              # Google AI Studio — free tier, leads the chain (tools support)
# or GOOGLE_GENERATIVE_AI_API_KEY as an alias
GEMINI_MODEL_STRONG=         # optional override, default gemini-3.5-flash
GEMINI_MODEL_LIGHT=          # optional override, default gemini-3.5-flash-lite
GROQ_API_KEY=                 # console.groq.com — fast fallback, powers Explain This (compound-mini)
OPENROUTER_API_KEY=           # optional — best-effort last resort via openrouter/free

# --- Code playground ---
JDOODLE_CLIENT_ID=
JDOODLE_CLIENT_SECRET=
RUNNER_PROVIDER=jdoodle        # default; set judge0 for a self-hosted runner
JUDGE0_URL=                   # base URL of self-hosted Judge0 when selected
JUDGE0_AUTH_TOKEN=            # optional Judge0 X-Auth-Token
PAYSTACK_SECRET_KEY=          # Premium payments; unset = billing off (no checkout, no free-tier caps)
PAYSTACK_CALLBACK_URL=        # optional; defaults to https://www.aretecyb.tech/premium
CRON_SECRET=                  # required by the 03:00 UTC material orphan sweep

# --- Auth + database + storage ---
VITE_SUPABASE_URL=
VITE_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=    # server only: material registration, orphan sweep, SecureBuild verify/scan/report

# --- CORS ---
ALLOWED_ORIGIN=https://www.aretecyb.tech   # the one origin allowed to read /api/* cross-origin; unset = none (fail closed)

# --- Error monitoring (optional) ---
VITE_SENTRY_DSN=               # frontend
SENTRY_DSN=                    # /api/* functions
```

Server-side-only secrets (`JDOODLE_*`, `GROQ_API_KEY`, `GEMINI_API_KEY`, `OPENROUTER_API_KEY`, `SENTRY_DSN`, `CRON_SECRET`, `SUPABASE_SERVICE_ROLE_KEY`, `JUDGE0_AUTH_TOKEN`, `PAYSTACK_SECRET_KEY`) never reach the browser bundle. `VITE_`-prefixed vars are intentionally public (Supabase anon key is safe to expose — access is enforced by Row Level Security).

For the one-time Supabase setup script (`setup-supabase.mjs`) you additionally need `SUPABASE_SERVICE_ROLE_KEY` and `SUPABASE_PAT` in a separate `.env.setup` file — never commit it, never use the service role key in frontend code.

Material uploads are limited to 30 registered files and 150 MB per student. The daily Vercel cron removes unregistered storage objects older than 24 hours. Set `CRON_SECRET` and the runtime `SUPABASE_SERVICE_ROLE_KEY` in Vercel before enabling uploads in production.

---

## Wiring up the code runner (JDoodle)

The **Try It** playground (Java/Python/C tracks) calls `api/run.js`, a serverless function that proxies to the JDoodle Compiler API. Without keys, it returns a friendly "not connected" message.

1. Sign up at **https://www.jdoodle.com** (free, no card)
2. Subscribe to the free Compiler API plan (**20 runs/day, shared across all users**)
3. Copy your **Client ID** and **Client Secret** from the API dashboard
4. Add `JDOODLE_CLIENT_ID` / `JDOODLE_CLIENT_SECRET` to your environment and redeploy

Fine for development; not enough for a full department. To use a self-hosted Judge0, set `RUNNER_PROVIDER=judge0` and `JUDGE0_URL` to the instance base URL. Set `JUDGE0_AUTH_TOKEN` if the instance requires its `X-Auth-Token` header. Check that the instance enables Java (62), C (50), C++ (54), and Python (71) in `/languages`; these are the Judge0 CE IDs used by the adapter. The frontend and its response shape stay the same. If Judge0 is unavailable, the runner shows a temporary error.

## Wiring up the AI features

`api/_lib/model.js` builds the provider chain from whatever keys are set (see [Environment variables](#environment-variables)). Order for the agentic tutor: Gemini (strong, then flash-lite) → Groq `openai/gpt-oss-120b` → OpenRouter `openrouter/free`. Explain This is the one exception — it always uses Groq's `compound-mini` web-search system directly, since it manages its own tools server-side.

Without any key configured, AI pages show a "not connected" screen instead of erroring. Each AI/code endpoint is rate-limited per IP (in-memory, resets on cold start) to protect API quota — see the table in [AI features](#ai-features) above.

## Wiring up accounts (Supabase)

Auth, progress sync, and course-material uploads all run through Supabase.

1. Create a project at **https://supabase.com**
2. Enable email **magic-link** auth (leave "Confirm email" off — see `src/context/AuthContext.jsx`)
3. Set `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY`
4. Run `node --env-file=.env.setup setup-supabase.mjs` to provision tables (`profiles`, `user_progress`, `course_materials`) and the `course-materials` storage bucket — needs `SUPABASE_SERVICE_ROLE_KEY` + `SUPABASE_PAT` in `.env.setup`

Server-side functions forward the user's Bearer token so Row Level Security applies (`api/_lib/supabase.js`); the service role key is never used in frontend code.

---

## Tech stack

React 18 · React Router v7 · Vite · Tailwind CSS (custom theme, dark mode) · Vercel serverless functions (Node ESM) · Vercel AI SDK (Gemini / Groq / OpenRouter fallback chain) · Supabase (auth, Postgres, storage) · JDoodle · Sentry · Lucide Icons

---

## Testing

```bash
npm test          # Vitest, single run — this is what CI runs
npm run test:watch
npm run lint
node scripts/validate-modules.mjs   # validates track module structure (also runs pre-build)
```

Test files live in `src/__tests__/`. Coverage is still thin — see `CLAUDE.md` for current status before assuming a feature is covered.

---

## Roadmap

- [ ] Past examination questions per course
- [ ] 300L and 400L interactive programming modules
- [ ] Lecture notes for the remaining courses (a handful are done; most still use topic-outline only)
- [ ] Mobile app (React Native)

---

© 2026 Areté · Independent student-built companion for University of Uyo students.
