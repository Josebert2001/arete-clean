# Getting students to their notes: UX research and plan

**Date:** 8 December 2026 · **Status:** proposal, nothing built yet
**Problem reported:** students say they cannot get into the site or reach the lecture notes.

## How this was researched

- Read the sign-in, profile, Course Hub, course page and dashboard code (`SignIn.jsx`,
  `AuthContext.jsx`, `lib/supabase.js`, `Courses.jsx`, `CourseDetail.jsx`, `StudentDashboard.jsx`).
- Ran the site locally twice: once as a signed-out visitor, once with the sign-in gate off to see
  the signed-in pages. Walked both on a phone-sized screen (Pixel 5, 393×727) with Playwright.
- Built the production bundle and loaded pages over a throttled 3G connection
  (750 kbps, 100 ms latency, service worker off) to measure what a student downloads.
- Checked Supabase's current documentation on its built-in email service and on PKCE magic links.

What was **not** possible from here: the live site (blocked by this environment's network), the
Supabase dashboard, real sign-in emails, and real students. Section 5 lists what to check by hand.

---

## 1. What is going wrong, most serious first

### A. Sign-in emails probably never reach most students *(check first)*

`AuthContext.jsx` says the project uses Supabase's built-in email sender ("free tier + default
email provider"). Supabase now delivers built-in auth emails **only to members of the project's
own team**, and caps them at about **2 emails per hour** for the whole project. It is meant for
testing, not for a class.

If no custom SMTP sender is set up, every student who chooses "Send sign-in link" waits for an
email that never comes. Only Google sign-in works for them. That alone would explain
"I can't get in".

### B. When the email does arrive, the link fails easily and says nothing

- Sign-in uses PKCE. The link only works **in the same browser that asked for it**. A student who
  asks on a laptop and opens the email on their phone fails. So does one who taps the link inside
  the Gmail app, which opens its own browser. The page does warn "Open it on this device", but in
  small grey text.
- Email security scanners can open the link first and use it up.
- **Verified:** opening `/signin?error=access_denied&error_code=otp_expired…`, which is where a
  failed link lands, shows the normal sign-in form with **no error message**. The student cannot
  tell whether the link expired, was already used, or was opened in the wrong browser.
- The send-error text says "Could not send the **code**", but there is no code. It is a link.

### C. Most courses have no notes, and the site doesn't say so

| Catalogue | Courses | With lecture notes | 100L | 200L | 300L | 400L |
|---|---|---|---|---|---|---|
| Cybersecurity | 57 | 21 | 7/16 | 11/14 | 3/13 | **0/14** |
| Data Science | 55 | 8 | 4/15 | 4/15 | 0/11 | **0/14** |

A course card with notes looks the same as one without: both say "Study resources · N topics",
and the N is the number of **outline** topics, not notes. When a student opens a course with no
notes (for example GST 111), they see the outline and nothing else, with no message. To them,
that looks exactly like "I can't access the notes".

### D. On a phone, the notes take too long to find

From the dashboard to reading CYB 224 takes **4 taps** (Courses → 200 Level → Second Semester →
CYB 224), and then another tap to open a topic.

- The **Course Hub's course list starts 1,655 px down the page**, about 2.3 phone screens. The
  first screen is a heading, a paragraph and four statistics ("4 years covered, 57 total
  courses…"), which the student sees on every visit.
- The search box is below the fold.
- On a phone, the dashboard shows the **four coding tracks above "Your courses"**. For a student
  who came for lecture notes, notes are the last thing on the page.
- On a course page, the first topic starts about 1,050 px down, under the title, description and
  tabs.

### E. The pages are heavy for students on mobile data

| Page (first visit, 3G) | Downloaded | Time until loaded |
|---|---|---|
| A course page (`/courses/cyb-224`) | **≈ 890 KB** | **≈ 11 s** |
| Course Hub, one semester | ≈ 800 KB | ≈ 10 s |

- **443 KB (gzipped) of that is every question bank in the catalogue**: 22 quiz and exam-prep
  banks. `src/data/courses.js` imports all of them at the top of the file, so opening *any*
  course, or even the course list, downloads all of them. The CYB 224 notes the student came for
  are **46 KB**.
- The service worker then downloads another **≈ 2.4 MB** in the background (129 files) on the
  first visit. On a metered data plan, that comes out of the student's data.

### F. Reading on a phone is harder than it needs to be

- Lecture-note text is justified (`.text-reading` in `src/index.css`). On a phone-width column
  this leaves large gaps between words, as in "From the class sessions, not the printed".
- The notes sit inside three nested bordered boxes, which takes about 15% of the screen width
  away from the text.

### G. Not a cause: Premium

Lecture notes are never metered (`plans.test.js` asserts this), and billing caps are off until
Paystack is configured. Nothing in the paywall blocks notes.

---

## 2. Target experience

> **Open Areté → see my courses for this semester → tap one → I'm reading where I stopped.**
> No more than 2 taps after sign-in, readable on a cheap Android phone on 3G, and sign-in works
> on any device, in any browser, the first time.

---

## 3. The plan

Phases are in order of impact. Phase 0 is settings only, and could fix most of the complaints
by itself.

### Phase 0 — Make sign-in email actually deliver (settings, no code) · ½ day

1. **Set up a custom SMTP sender** in Supabase (Authentication → Emails → SMTP settings).
   Brevo's free plan (300 emails a day) or Resend's free plan are enough. Turn **link tracking
   off** in that provider, because it rewrites and breaks the sign-in links.
2. Raise the email rate limit (Authentication → Rate Limits) to suit a class, for example 100 an
   hour.
3. Check that the Redirect URLs allow-list includes `https://www.aretecyb.tech/signin` and the
   `www`/non-`www` variants, and that the Google provider is enabled.
4. Test it with three non-team addresses: Gmail, Yahoo, and a school address.

**Done when:** a student outside the team receives the email within a minute.

### Phase 1 — Sign-in that cannot fail silently · 2–3 days

1. **Send a 6-digit code as well as the link.** Custom SMTP allows a custom email template. Put
   `{{ .Token }}` in the Magic Link template, and add a "Enter the code from the email" box to
   the "Check your email" screen that calls `supabase.auth.verifyOtp({ email, token, type:
   'email' })`. A code works on any device and in any browser, and a scanner can't use it up.
   Keep the link as the second option. *(AuthContext.jsx, SignIn.jsx)*
2. **Show why a link failed.** Read `error`, `error_code` and `error_description` from the
   query string and the URL hash on `/signin`, and watch for a failed code exchange. Show a plain
   message — "That link has expired or was already used" or "Open the link in the same browser
   you asked from" — next to a ready-filled "Send a new code" button.
3. **Show a resend countdown.** Supabase refuses a second email to the same address within 60
   seconds. Show "Resend in 0:45" instead of a resend that silently fails.
4. **Detect in-app browsers.** Students open links shared on WhatsApp, Instagram or Facebook
   inside those apps, and Google blocks sign-in inside embedded browsers. Detect them by user
   agent and show "Open this page in Chrome/Safari" with a copy-link button above the Google
   button.
5. Fix the "Could not send the code" text, and make the "open it on this device" warning
   readable (normal size, not grey).
6. Add a "Still can't sign in?" line pointing to a contact (WhatsApp number, the academic aide,
   or the help chip).
7. **Tests:** `signIn.test.jsx` should cover the code-entry path, the expired-link message, and
   the resend countdown, mocking `supabase.auth`.

### Phase 2 — Notes first, everywhere a student lands · 3–4 days

1. **Dashboard (university students): "My courses this semester" goes at the top.**
   - Show the student's level and semester's courses that have notes, each with a reading
     progress bar, plus one **"Continue reading: CYB 224 · Topic 6"** button.
     `course-reading-v1` already records what has been read.
   - The four coding tracks move below this, or into Code Lab.
   - On a phone, the courses card must come before the tracks. Today the right column stacks
     last. *(StudentDashboard.jsx)*
2. **Course Hub: the list comes first.**
   - For a signed-in student, collapse the header (heading, paragraph, statistics) into one line
     on phones.
   - Put the search box at the top.
   - Open straight onto the profile's level and remembered semester, with no picker screens.
     The level already does this; the semester picker should only appear the first time.
   - The course list should start within the first screen. *(Courses.jsx)*
3. **Show notes on the course cards.**
   - A clear **"📖 Notes · 26 topics"** badge on courses with notes, and **"Outline only"** on
     the rest. This replaces the outline-topic count, which reads as a notes count today.
   - Sort courses with notes first.
   - Add a **"Has notes"** filter chip. `noteTopicCount()` is already synchronous, so this costs
     no download.
4. **Course page opens on the right topic.**
   - On a course with notes, open the Learn tab with the **last unread topic expanded and
     scrolled into view**, and show a "Resume Topic 6" button under the title.
   - Shorten the header on phones: the description moves into About.
   - Keep a small "Topics" jump menu reachable while scrolling. *(CourseDetail.jsx,
     LectureNotes.jsx)*
5. **Courses without notes say so honestly.**
   - Show a short panel: "Lecture notes for GST 111 aren't on Areté yet."
   - Then the useful next steps: read the outline; ask the AI tutor about any topic in it; class
     notes appear here once your academic aide shares them; and a **"I need these notes"**
     button.
   - The button records demand, for example as a `user_progress` row like `course-reading-v1`,
     so no migration is needed. It tells you which notes to transcribe next, the same idea as
     `department_other`.

### Phase 3 — Lighter pages for mobile data · 2 days

1. **Load question banks only when Practice is opened.**
   - Replace the 22 static imports at the top of `courses.js` (and `dataScienceCourses.js`)
     with keys, the way notes already use `notesKey`: `quizKey` / `examPrepKey`, a lazy loader
     registry, and a `BANK_COUNTS` map for the tab badges. `NOTE_TOPIC_COUNTS` is the existing
     example, and `validate-modules.mjs` should check the counts don't drift.
   - **Expected: the course page drops from ≈ 890 KB to ≈ 450 KB, about half.**
   - The prerender script and `courseOfferings()` count the banks, so they must read the new
     count map.
2. **Shrink the first-visit precache.**
   - Precache the app shell only, and cache note chunks when a course is opened
     (`runtimeCaching`, stale-while-revalidate).
   - Add a **"Save this course for offline"** button on the course page for students who want
     it, so the 2.4 MB is downloaded only on request.
3. Re-run the 3G measurement from this report and record the numbers here.

### Phase 4 — Comfortable reading on a phone · 1 day

1. Justify text only from `md` up; keep a ragged right edge on phones (`index.css`).
2. Flatten the nested borders around notes on small screens, so the text gets the full width.
3. Add a text size control (A− / A+) saved in localStorage, next to the existing Listen button.

### Phase 5 — Should notes need an account at all? *(your decision)*

Today a signed-out visitor sees only the outline, a glossary, and part of Topic 1. Sign-in is
the step that fails most (A and B), and notes are never charged for anyway.

| Option | What a visitor gets | Gain | Cost / risk |
|---|---|---|---|
| **Keep the gate** (today) | Topic 1 preview | No change | Every sign-in failure blocks the notes |
| **Read without an account** *(recommended)* | All notes, read-only, in the app; progress, practice, tutor and uploads still need an account | Nobody is locked out of reading; signing up becomes about saving progress | Notes are transcribed from lecturers' workbooks. Making them public to anyone with the link needs the lecturers' OK. Keep the notes themselves out of the prerendered/indexed pages (`publicNotes.js` limits stay as they are) |
| **First N topics free** | Topics 1–3 | A middle ground | More complicated, and still blocks the rest |

Phases 0–2 fix access whichever option you pick.

### Phase 6 — Check it worked · ongoing

- **Before building:** ask the class WhatsApp groups one question — *"What stopped you? (a) never
  got the email (b) the link didn't work (c) couldn't find my course (d) my course had no notes
  (e) too slow"*. That tells you which of A–F matters most.
- **After Phases 0–1:** compare the emails sent with the sign-ins completed in Supabase
  (Authentication → Logs).
- **After Phase 2:** watch five students on their own phones, from opening the site to
  reading their notes. Goal: no help needed, under one minute.
- Report sign-in failures (the error codes from Phase 1.2) to Sentry, which is already set up,
  so a broken sign-in shows up in Sentry instead of reaching you only as complaints.

---

## 4. Suggested order and effort

| # | Work | Fixes | Effort |
|---|---|---|---|
| 0 | Custom SMTP + rate limits + redirect URLs | A | ½ day (settings) |
| 1 | Code entry, error messages, resend timer, in-app browser tip | B | 2–3 days |
| 2 | Dashboard → course list → resume topic; notes badges; honest empty state | C, D | 3–4 days |
| 3 | Lazy question banks, lighter precache, offline button | E | 2 days |
| 4 | Ragged-right text, flatter layout, text size | F | 1 day |
| 5 | Notes without an account (if approved) | A–B fallback | 1–2 days |

Each phase is its own pull request with tests, following CLAUDE.md: no new dependencies, Tailwind
palette only, and labelled inputs.

## 5. Check by hand before starting

1. Supabase → Authentication → Emails: is a **custom SMTP** sender configured? If not, Phase 0
   is urgent.
2. Supabase → Authentication → Logs: how many sign-in emails failed or were rate-limited in the
   last week?
3. Supabase → Authentication → URL Configuration: are the production `/signin` URLs on the
   Redirect URLs list?
4. Ask a few students which of the five problems in Phase 6 they hit.

## Sources

- Supabase, *Custom SMTP* — the built-in sender only delivers to team members:
  https://supabase.com/docs/guides/auth/auth-smtp
- Supabase, *Rate limits* (built-in email ≈ 2 per hour; 60 s between OTP requests):
  https://supabase.com/docs/guides/auth/rate-limits
- Supabase, *PKCE flow* — the code must be exchanged in the browser that started sign-in:
  https://supabase.com/docs/guides/auth/sessions/pkce-flow
- Supabase troubleshooting, PKCE magic-link errors and email scanners:
  https://supabase.com/kb/troubleshooting/pkce-flow-errors-cannot-parse-response-or-zgotmplz-in-magic-link-emails
