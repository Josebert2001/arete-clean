# Test plan: tutorial classes and the Linux Lab

Covers PR #133 (tutorial classes, the Linux Lab, the Linux Lab on the class board) and PR #134 (the security header the Linux Lab needs). Part 1 is what the automated tests already check on every push. Part 2 is what a person checks by hand on a preview or the live site, because it needs real accounts, a real database, a real phone or two people at once.

## Part 1: automated tests

| What | File | How to run |
|---|---|---|
| The real Linux image boots in v86, logs in as `student` (not root), has no network card, keeps `/etc/shadow` closed, and every mission is solvable from the shell with the answer matching the page's hash | `src/__tests__/linuxLabBoot.test.js` | `npx vitest run src/__tests__/linuxLabBoot.test.js` (about 7 s) |
| Every mission answer re-derived from the image's source files; one answer per puzzle; answers trimmed and case-sensitive | `src/__tests__/linuxLab.test.jsx` | part of `npm test` |
| Linux Lab page: nothing downloads before Start; the image, BIOS and WASM come from this site; no network device is configured; download progress; keyboard only while the screen has focus; phone command box sends the command with Enter; Ctrl+C; Restart; a failed download and an unsupported browser both say so; the machine stops when the student leaves | `src/__tests__/linuxLab.test.jsx` | part of `npm test` |
| Linux Lab in a class: banner and privacy wording; a solved mission is reported; a wrong answer is reported as a count with no text; all missions solved is reported once; nothing is sent when the lab is not a class task | `src/__tests__/linuxLab.test.jsx` | part of `npm test` |
| Board wording (rooms and lab), join-code tidying, error messages, step and mission names, the task list | `src/__tests__/classroom.test.js` | part of `npm test` |
| Tutor board shows code, who is stuck and each cell; task picker order (rooms, then the lab); students blocked from the tutor page; student page privacy text, tasks and links; wrong and malformed codes; missing migration; stuck banner; a dropped event is not shown as delivered | `src/__tests__/classroomPages.test.jsx` | part of `npm test` |
| Every tutor and student button: open a class (name check, trimmed, refusal), class list, notes to all or one student, close, reopen, delete and remove behind a confirm, refusals shown, board refresh every 10 s only while the tab is visible, last good board kept when a refresh fails, join (code tidied, rate limited), leave | `src/__tests__/classroomActions.test.jsx` | part of `npm test` |
| Database permissions: students cannot create classes or read tables; tutors see only their own classes; tasks dedupe; events outside a class task are dropped; wrong join codes count towards the limit; private notes stay private; leaving deletes events; closed classes record nothing; the Linux Lab as a task counts distinct missions and wrong answers and keeps no answer text | `supabase/tests/tutorial_classes.sql` | on a disposable database with the migrations applied: `psql -v ON_ERROR_STOP=1 -f supabase/tests/tutorial_classes.sql` (it rolls back) |
| The exact security header (`script-src`, `worker-src`) | `src/__tests__/securityHeaders.test.js` (PR #134) | part of `npm test` |
| Offline: the emulator and image are never in the install-time cache, and no cached page imports a missing chunk | `scripts/check-precache.mjs` | part of `npm run build` |

## Part 2: by hand

**Before you start.** Apply `supabase/migrations/20261216000000_tutorial_classes.sql` in the Supabase SQL editor. Have three accounts: a lecturer or admin (the tutor), and two ordinary students (A and B). Use the preview link from the PR, or the live site after merging. Mark each case pass or fail and note the device.

### Linux Lab on its own

| # | Steps | Expected |
|---|---|---|
| L1 | As student A on a laptop, open Code Lab, then Linux Lab | The page loads quickly, with a Start button and "about 5 MB". Nothing large downloads yet (browser network tab) |
| L2 | Press Start | A progress line, then Linux boots in under about 15 s on campus Wi-Fi, ending at `student@arete-lab:~$` |
| L3 | Click the black screen and type `cat missions/README`, Enter | The README prints. Shift, `|`, `-` and `.` all type correctly |
| L4 | Click outside the screen, press Space | The page scrolls; nothing is typed into Linux |
| L5 | Solve every mission (25, in five folds), typing each answer into its box | Each shows "Correct." and a tick; the counter reaches 25 of 25. A wrong answer says "Not that one" |
| L6 | Reload the page and press Start | Linux starts fresh (your `chmod` is gone), but the six ticks remain |
| L7 | Sign in as A on another device | The six ticks are there too |
| L8 | Turn Wi-Fi off after one successful Start, reload, press Start | The lab still boots (it is cached) |
| L9 | On an Android phone (Chrome), open the lab and press Start | It boots. Typing in the command box and pressing Send runs the command; Ctrl+C stops `sleep 100` |
| L10 | Same on an iPhone (Safari) | Same as L9. Note the boot time |
| L11 | On a cheap or old phone | Note the boot time and whether typing feels usable |
| L12 | In Linux, run `ping 8.8.8.8` and `cat /etc/shadow` | Both are refused: no internet, no root |
| L13 | Open the browser console during L2 to L5 | No red errors mentioning Content Security Policy |

### Classes, with the Linux Lab as a task

| # | Steps | Expected |
|---|---|---|
| C1 | As the tutor, open More, then Run a Class. Create "Test class" | A board opens with a six-character code |
| C2 | As a student account, open `/classroom/teach` | Says it is for lecturers and admins |
| C3 | As the tutor, tick Room 1 and Linux Lab, then Save tasks | "Tasks saved." Room 1 comes before Linux Lab |
| C4 | As A, open Classroom. Read the text above the code box before joining | It says what the tutor sees, including Linux Lab missions and wrong-answer counts, and never what is typed into the Linux machine |
| C5 | As A, type the code in lower case with a space, and join | "You joined Test class." Both tasks are listed, and Linux Lab links to the lab |
| C6 | As B, type a wrong code 11 times | The first 10 say "No open class has that code"; the 11th asks you to wait |
| C7 | As B, join with the right code | B appears on the board within about 10 s |
| C8 | As A, open the Linux Lab | A class banner shows the class name and what the tutor sees |
| C9 | As A, give one wrong answer, then solve two missions | Within about 10 s the tutor's cell for A reads "2/6 missions · 1 wrong answer" |
| C10 | Check what the tutor can see of A's wrong answer | Only the count. The typed text appears nowhere on the board |
| C11 | As A, pick "Read the logs" in the stuck box and press I'm stuck | The tutor sees "1 student needs help" naming A, the Linux Lab and the "Read the logs" mission |
| C12 | As A, press I'm not stuck any more | The tutor's help list clears within about 10 s |
| C13 | As A, solve the remaining missions | The tutor's cell reads "All solved" and the column header counts A as solved |
| C14 | As the tutor, send a note to the whole class, then one to A only | A sees the latest note in the banner. B sees the class note but never A's private one |
| C15 | As A, work in Room 1 (tick steps, take the quiz, try a wrong flag) | The board shows steps, then the quiz score, then the wrong-flag count |
| C16 | Switch the tutor's tab away for a minute, then back | The board refreshes as soon as you return |
| C17 | As the tutor, remove B (confirm) | B disappears from the board. On B's Classroom page the class is gone after a reload |
| C18 | As A, leave the class | A sees that their work in it was deleted. A's row leaves the board |
| C19 | Rejoin as A, then the tutor presses Close class | New joins are refused, A's work stops reporting, and the class shows Closed in the tutor's list |
| C20 | Reopen, then Delete the class (confirm) | The tutor is back on the class list and the class is gone |
| C21 | As A, solve a mission while the Linux Lab is not a task of any open class | Nothing reaches any board; the tick still saves |

### Security header (PR #134)

| # | Steps | Expected |
|---|---|---|
| S1 | On the deployed site, open the browser's network tab, reload any page, and read the `Content-Security-Policy` response header | `script-src 'self' 'wasm-unsafe-eval'` and `worker-src 'self' blob:`; everything else unchanged |
| S2 | Use the rest of the site briefly (a course page, the AI tutor, Code Lab) | Nothing that worked before is broken; no CSP errors in the console |
