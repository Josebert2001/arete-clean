# Making the lecture notes easy to find and easy to use

**Date:** 8 December 2026 · **Status:** first decluttering pass built (see §6); the rest is proposed
**Problem reported:** students find the lecture notes hard to get to, and hard to use once they
are there. (Sign-in has been ruled out as the cause and is not covered here.)

## How this was researched

- Read the code for the Course Hub, course page, notes and dashboard (`Courses.jsx`,
  `CourseDetail.jsx`, `LectureNotes.jsx`, `StudentDashboard.jsx`, `CourseQuiz.jsx`).
- Ran the site locally with the sign-in gate switched off, so the pages were the ones a signed-in
  student sees. Walked it with Playwright on a phone screen (Pixel 5, 393×727) and measured
  positions, widths and tap counts.
- Timed real tasks: reach a course, come back to a topic, go from one topic to the next, practise.
- Loaded the production build over a throttled 3G connection (750 kbps, 100 ms latency) to see
  what a student downloads.

Courses examined most closely: CYB 224 (26 topics, grouped into parts), INS 224 (27 long
topics) and COS 221 (12 topics with code). It was not possible to watch real students; the last
section says how to.

---

## 1. Getting to the notes

### 1.1 The course list is 2+ screens down the page

On a phone, the Course Hub shows a heading, a paragraph and four statistics ("4 years covered ·
57 total courses · 126 total units · 2 with a coding track") first. **The first course card is
1,655 px down, about 2.3 screens.** The search box is below the fold too. A student sees all of
this on every visit.

### 1.2 Four taps before you are on a course

Dashboard → Courses → 200 Level → Second Semester → CYB 224. On a phone, the dashboard puts the
four coding tracks **above** "Your courses", so for a student who came for notes, the way in is
at the bottom of the page.

### 1.3 Nothing says which courses have notes

| Catalogue | Courses | With notes | 100L | 200L | 300L | 400L |
|---|---|---|---|---|---|---|
| Cybersecurity | 57 | 21 | 7/16 | 11/14 | 3/13 | **0/14** |
| Data Science | 55 | 8 | 4/15 | 4/15 | 0/11 | **0/14** |

Every card says "Study resources · N topics", whether or not it has notes, and N is the number
of **outline** topics. CYB 224's card says "8 topics", though it has 26 note topics. When a
student opens a course without notes (for example GST 111), they get the outline and nothing
else, with no explanation. To them that looks exactly like "I can't access the notes".

### 1.4 A course page takes 11 s on 3G, and half of it is not the notes

A course page downloads **≈ 890 KB (≈ 11 s on 3G)** on first visit. **443 KB of that is every
quiz and exam-prep bank in the catalogue**: `src/data/courses.js` imports all 22 at the top of
the file, so opening any course, or even the course list, downloads all of them. The CYB 224
notes the student came for are **46 KB**. The offline cache then downloads another ≈ 2.4 MB in
the background, from the student's data.

---

## 2. Using the notes

### 2.1 The text gets half the screen

On CYB 224 the note text is **199 px wide on a 393 px screen**, because it sits inside four
nested bordered boxes (page → Part → Topic → section). On INS 224 and COS 221 it is 259 px. The
text is also justified (`.text-reading` in `src/index.css`), so on a column that narrow you get
large gaps between words: *"From  the  class  sessions,  not  the  printed"*.

### 2.2 Three layers of folding

Notes fold at three levels: **Part → Topic → Section**.

- **INS 224, Topic 1 alone has about 40 fold-up sub-sections** (1.1, 1.1.1, … 1.5.1.5), and
  **125 buttons** on screen. The first paragraph starts **2,568 px down, about 3.5 screens**,
  under a list of section links.
- Topic 1 of INS 224 is a **41-minute read** ("Listen · 41 min"). That is a chapter, not a
  topic, and nothing breaks it up for a student.

### 2.3 Topics are not in lecture order, and the page never remembers where you were

CYB 224's "reading map" groups topics into Parts A–F by theme: **Part A holds Topics 1, 2, 3
and 26; Topic 12 is in Part E.** A student following the lecturer ("we're on Topic 12 this
week") has to guess which part it is in.

- **Measured:** coming back to Topic 12 takes **5 taps** (open Parts B, C, D, E, then the topic),
  and you have to know it lives in Part E.
- The page always reopens on Part A / Topic 1. It does not remember the open topic or the scroll
  position (`openSet` and `openParts` start as `{0}` every time).

### 2.4 Moving on is clumsy

- **The end of a topic offers only "Mark as read".** There is no "Next topic →" and no
  "Practise this topic".
- Opening Topic 2 leaves Topic 1 open above it. The page grows from 5,120 px to 7,012 px, and a
  student who scrolls up has to go back through all of Topic 1.

### 2.5 Too many tools before the first sentence

Before CYB 224's first line of content there is: a part header, the topic header, a "Same idea
in Topic 26 / Topic 4 / Topic 4" box, a "Listen" button, an "Added for clarity" note, and then
the section heading. Simplify, Key points and Explain buttons are spread through the topic as
well. Each one is useful, but together they bury the text.

### 2.6 No search inside the notes

The Course Hub search covers course codes, titles and outline topics. There is no way to find
"veracity" or "feasibility study" in the notes themselves.

### 2.7 Practice is separate from reading

Practice is a separate tab. For CYB 224 it offers **187 multiple-choice questions drawn at random
from the whole course**. You can only narrow by chapter where a bank has been tagged with
chapters, which most haven't. Yet every exam-prep question already records which topic it came
from (`source: "Topic 14 · …"`). Nothing turns that into "Practise Topic 14".

---

## 3. Target experience

> **Open Areté → "Continue CYB 224 · Topic 12" → reading, full width, at the exact place I stopped.
> At the end: "Practise Topic 12 (8 questions)" or "Next: Topic 13 →".**
>
> Two taps from opening the app to reading, comfortable on a cheap Android phone, and a page that
> loads in a few seconds on 3G.

---

## 4. The plan

### Phase 1 — A proper reader: one topic at a time · 4–5 days *(biggest win)*

Add a reading view for one topic at a time at **`/courses/:slug/notes/:topic`**. The Learn tab
becomes the list of topics that opens it.

1. **Topic list in lecture order.**
   - A plain numbered list, "Topic 1 … Topic 26", each with a ✓ when read and a reading time.
   - Parts can stay as small headings or a "Group by theme" switch, but never folders, and the
     numbering is never reordered.
   - One tap opens a topic.
2. **One topic per screen, full width.**
   - No nested boxes: the text gets the full width of the phone, minus normal margins.
   - Ragged right edge on phones; justify only from `md` up.
   - Sections are **not** folded. Instead, a "Contents" button opens a sheet listing them, so
     you can jump to a section without folding the rest away.
3. **Previous / Next at the bottom** of every topic, plus a "Topic 12 of 26" strip at the top.
   Reaching the end still marks the topic read (`useAutoMarkRead` stays).
4. **Remembers where you were.**
   - Save the last topic and scroll position per course, under its own progress key, the same
     pattern as `course-reading-v1`.
   - Opening the course shows **"Continue · Topic 12"** at the top of the topic list.
5. **Split very long topics.** For topics longer than about 15 minutes (INS 224 Topic 1, 41
   min), show their first-level sections (1.1, 1.2, …) as pages inside the topic, with the same
   Next button. This is done when displaying, not by editing the note files.
6. **One tidy tools row** under the topic title: **Listen · Key points · Contents · Aa** (text
   size).
   - Simplify stays on sections but as a small icon.
   - "Same idea in" links and "Added for clarity" notes move below the first paragraph, or into
     Contents.
   - The first thing on screen after the title is the lecture text.

*Files:* new `src/pages/NoteReader.jsx` (route in `App.jsx`). It reuses the section renderers
already in `LectureNotes.jsx`, which should be moved into their own file so both can use them.
`CourseDetail.jsx`'s Learn tab becomes the list. The stored topic keys (`hashPrompt(title)`) stay
the same, so existing read marks are kept. *Tests:* lecture order; Next/Previous; resume; long
topics split.

### Phase 2 — Getting to the notes in two taps · 2–3 days

1. **Dashboard (university students): "Continue reading" goes first.**
   - One big button at the top for the last topic read ("Continue CYB 224 · Topic 12"), then
     "Your 200L courses this semester" with reading bars.
   - On a phone, both come **before** the coding tracks. *(StudentDashboard.jsx)*
2. **Course Hub: the list comes first.**
   - For signed-in students on phones, cut the header to one line and drop the statistics.
   - Search at the top.
   - Open straight onto the student's level and semester; show the semester picker only the
     first time. *(Courses.jsx)*
3. **Show notes on the course cards.**
   - A clear **"Notes · 26 topics"** badge on courses with notes, and **"Outline only"** on the
     rest. This replaces the outline-topic count, which reads as a notes count.
   - Courses with notes are sorted first.
   - Add a **"Has notes"** filter chip. `noteTopicCount()` is already synchronous, so this needs
     no download.
4. **Courses without notes say so.**
   - "Lecture notes for GST 111 aren't on Areté yet", followed by what you *can* do: read the
     outline, ask the AI tutor about any outline topic, and see class notes here once your
     academic aide shares them.
   - An **"I need these notes"** button records demand (a `user_progress` row; no migration
     needed), so you know which course to transcribe next.

### Phase 3 — Using what you read · 2–3 days

1. **"Practise this topic" at the end of each topic.**
   - Exam-prep questions already carry `source: "Topic N · …"`; match on that, the way
     `CodeWalkthrough.jsx` already does for practicals.
   - For MCQ banks, add a `topic` number to each question where it can be worked out, and show
     the button only when a topic has questions.
   - Add a "By topic" filter on the Practice tab.
2. **Search inside a course's notes.**
   - A search box on the topic list that searches the course's own notes, in the browser. The
     notes chunk is already loaded, so this needs no server or extra download.
   - Results show the topic and section, and tapping one opens the reader at that section with
     the word highlighted.
3. **Text size** (A− / A+, saved on the device) in the tools row from Phase 1.

### Phase 4 — Lighter pages for mobile data · 2 days

1. **Load question banks only when Practice is opened.**
   - Replace the 22 static imports in `courses.js` and `dataScienceCourses.js` with keys (`quizKey`
     / `examPrepKey`), a lazy loader registry and a count map for the tab badges, the same way
     notes already work (`notesKey`, `NOTE_TOPIC_COUNTS`). `validate-modules.mjs` should check
     the counts.
   - **Expected: a course page goes from ≈ 890 KB to ≈ 450 KB.**
   - `courseOfferings()` and the prerender script must read the count map instead of the arrays.
2. **Smaller first-visit download.**
   - Precache only the app shell, and cache a course's notes when it is opened.
   - Add a **"Save this course for offline"** button, so the 2.4 MB is downloaded only on
     request.
3. Re-run the 3G measurement and record the new numbers here.

### Phase 5 — Check it worked

- **Before building:** a one-question WhatsApp poll — *"What makes the notes hard? (a) can't find
  my course (b) my course has no notes (c) hard to find my topic (d) hard to read on my phone
  (e) too slow to load"*. It tells you which phase to start with.
- **After Phases 1–2:** give five students their own phones and three tasks:
  1. "Open CYB 224 Topic 12."
  2. "Find what veracity means."
  3. "Practise the topic you just read."

  Goal: no help needed, each task under 30 seconds.
- Re-run the Playwright measurements from this report. **Targets:**
  - The course list starts on the first screen.
  - Note text is at least 330 px wide on a 393 px phone.
  - The first paragraph of any topic is on the first screen after opening it.
  - At most 2 taps from the dashboard to the topic you were reading.
  - A course page is under 500 KB.

---

## 5. Order and effort

| # | Work | Fixes | Effort |
|---|---|---|---|
| 1 | One-topic reader: lecture order, full width, Next/Previous, resume, long topics split, tidy tools | 2.1–2.5 | 4–5 days |
| 2 | "Continue reading" on the dashboard, list-first Course Hub, notes badges, honest empty state | 1.1–1.3 | 2–3 days |
| 3 | Practise this topic, search in notes, text size | 2.6, 2.7 | 2–3 days |
| 4 | Load question banks only when needed, smaller offline download | 1.4 | 2 days |

Each phase is its own pull request with tests, following CLAUDE.md: no new dependencies, Tailwind
palette only, labelled inputs, and existing reading progress kept.

## 6. Built so far: first decluttering pass

Changed on the existing screens; no new pages. Measured again on the same phone screen:

| | Before | After |
|---|---|---|
| Note text width (393 px phone) | 199–259 px | **299–333 px** |
| First course card on the Course Hub | 1,655 px down | **on the first screen** (≈ 500 px) |
| First paragraph of INS 224 Topic 1 | 2,568 px down | **879 px** |
| Fold levels before reading | Part → Topic → Section | **Topic only** |
| Back to the topic you were on | 5 taps, guess the part | **opens on it** |
| End of a topic | "Mark as read" | **"Next: Topic N →"** + Mark as read |

- **Notes:** one topic open at a time; reopens the last topic, else the first unread one; "Next"
  button; parts are headings, not folds; sub-sections open, with the list behind "Contents";
  related-topic links folded into one line; no outer card and no justified text on phones.
- **Course page:** smaller header on phones; the uninformative "Study resources" label removed.
- **Course Hub:** statistics and long intro removed; shorter search hint; type and semester
  chips and the "33u" unit counts hidden on phones; each card says **"Notes · N topics"** or
  **"Outline only"**, and "Read notes →" instead of "View resources".
- **Dashboard:** "Your courses" sits straight under "Continue", above the coding tracks.

## 7. Second pass: how the notes themselves are arranged

What made a topic hard to follow, found by reading the note files rather than the screens:

- **Five levels of numbering drawn at one size.** INS 224 Topic 1 has headings from "1.1" to
  "1.5.1.2", all 20 px, so a sub-point looked like a new chapter. Headings are now sized by
  their depth (8 at 20 px, 29 at 18 px, 8 at 16 px), the number shown small and muted, and the
  Contents list carries only the main sections.
- **Every section was its own fold** with "Collapse/Expand all". Removed: a topic reads top to
  bottom like a page.
- **441 "Added for clarity" boxes** with a heavy border competed with the lecturer's own text.
  Now a thin side rule with a small label.
- **Raw backticks** (`` `int` ``) printed literally in prose. They render as code now.
- **"note 12" vs "Topic 12"**: CYB 224's text pointed to "Note N" while every label says
  "Topic N". The 11 references now say "Topic N".
- On course pages the floating help button no longer covers the text on phones, and the
  tagline under the logo is hidden on the smallest screens.

CYB 224's reading order (`cyb224Map.js`, Topic 26 after Topic 3) stays as it is — the owner's
decision, December 2026.

## 8. Third pass: practise, search, honest gaps, lighter pages

- **Practise this topic.** A topic whose written bank has questions on it ends with
  "Practise this topic · N questions", which opens Practice → Written with that topic's
  questions as a one-tap set. The written banks already said which topic each question came
  from (`Topic 3 ·`, `Module 10 ·`, `Group 7 —`, `§12`); 507 of 508 questions map. The MCQ
  banks carry no topic, so they are not offered here, and the existing "Or pick by topic"
  pills remain the by-topic filter on the Practice tab.
- **Search these notes.** A search box above the topic list searches the course's own notes
  in the browser — no server, no extra download. Results replace the list, name the topic and
  section, and show the words around the match; choosing one opens the topic at the match,
  highlighted.
- **Courses without notes say so.** "No lecture notes for GST 111 on Areté yet", what the
  student can do now (outline, Ask the tutor), and **"I need these notes"**, which records the
  request in a `notes-requests-v1` progress row (SQL in `NoNotesYet.jsx`).
- **Lighter pages.** The question banks load only when Practice is opened. Measured on the
  production build:

  | | Before | After |
  |---|---|---|
  | Bank chunks fetched with any Cybersecurity course page | 21 (443 KB gzipped, 1.5 MB) | **0** |
  | Fetched when Practice → Written is opened on CYB 224 | (already loaded) | 1 (51 KB gzipped) |
  | Service-worker precache (first visit of an installed app) | 2,176 KB | **1,198 KB** |

  The precache now holds only the app shell; catalogues, track modules, KaTeX and the
  generated walkthroughs are cached the first time they are used, and **"Save this course for
  offline use"** at the foot of a course page fetches a whole course (notes, questions,
  walkthroughs, figures) on request. A build check (`scripts/check-precache.mjs`) now fails if
  the shell imports a chunk that is not precached — it found one that already was not
  (`notes-explained`), which could open an installed app offline to a blank page.

Not done: a text-size control (Phase 3.3) and the one-topic-per-page reader route (Phase 1),
which the in-place changes above made less pressing; and the 3G re-measurement, which needs the
deployed site.
