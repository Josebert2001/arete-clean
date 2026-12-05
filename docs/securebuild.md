# SecureBuild

*Build it. Break it. Secure it.* A guided, passive security check for Nigerian builders,
inside Areté. Phase 1 (MVP) is what this document describes.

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
8. **Badge** — a grade A or B on a scan of the verified live site earns a badge valid for
   90 days. Private until the owner makes it public; then embeddable as an SVG linking to
   `/securebuild/verify/:id`, which states what was and was not checked.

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

## Setup

1. Apply `supabase/migrations/20261205000000_securebuild.sql` in the Supabase SQL editor.
   It creates the `sb_*` tables, RLS, the public badge view, the admin RPCs and both private
   buckets. `/admin` → Database setup shows whether it has been applied.
2. Optional: run `supabase/tests/securebuild_rls.sql` in the SQL editor. It creates two
   throwaway users inside a transaction, asserts user A cannot read or change user B's rows
   or forge verification, scans or badges, and rolls back.
3. Make sure these are set in Vercel (no new variables are introduced by SecureBuild):

| Variable | Why |
|---|---|
| `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` | client, RLS reads, public badge view |
| `SUPABASE_SERVICE_ROLE_KEY` | verify, scan, report write results; without it those answer 503 |
| `CRON_SECRET` | the daily sweep also clears stale SecureBuild uploads |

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
                            # scan API, score/grade, NDPA, PDFs, badge, CSV, verify page
```

Live scanning needs network access to the target and is not exercised by the unit tests;
check it on a preview deployment against a domain you own.

## Not legal advice

The NDPA checklist, templates and every legal notice are guidance written for builders and
have not been reviewed by a lawyer. Section references were checked against secondary
sources. Have a Nigerian data protection lawyer review `src/data/securebuild/ndpaChecklist.js`,
`ndpaTemplates.js`, the landing page's legal notice and the scan consent text before
relying on them commercially.
