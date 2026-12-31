# Cybersecurity tutorial classroom

Date: 16 December 2026. Status: phase 1 built; phases 2–4 proposed.

Goal: a tutor runs cybersecurity tutorial classes inside Areté. Students do all their practical work in the site, including on a real Linux system, and the tutor sees what each student is doing during the class.

## Phases

| Phase | What it adds | Gate to the next |
|---|---|---|
| 1 · Live class room (built) | Join code, rooms set as tasks, a live board per student and room, "I'm stuck", notes to the class or one student. Supabase functions only: no new Vercel function, no CSP change | One real tutorial run with students |
| 2 · Linux in the browser (first slice built: `/lab/linux`, six missions, reported to the class board) | [v86](https://github.com/copy/v86) (BSD-2, Rust core compiled to WebAssembly) boots a small Linux in the tab with a terminal. Commands and output from a class lab reach the board, with a visible "tutor can see this terminal" label. Images served from Areté and cached for offline use. Needs `'wasm-unsafe-eval'` in `script-src` and `worker-src 'self' blob:` (v86 keeps time with a small blob worker) | Boots and stays usable on a mid-range phone over campus WiFi |
| 3 · Desktop and marked work | A light graphical desktop in the same emulator; lab checks report to the tutor; deadlines, write-ups the tutor marks, a class report | A lab the browser cannot run, and a monthly budget |
| 4 · Cloud labs (only if needed) | Full Kali, attacker and target machines on a private network. Follows `linux-lab-delivery-plan.md` | — |

## What the tutor sees

Only during an open class, and only on that class's tasks: room opened, steps read to the end or ticked, the latest quiz score, the number of wrong flags (never the text typed), solved, and "I'm stuck" with the step. In the Linux Lab, when it is a class task: missions solved, the number of wrong answers (never the text) and "I'm stuck" with the mission. Never what the student types into the Linux machine, private step notes, lecture-note reading or AI tutor chats. Leaving a class deletes the student's events in it; deleting a class deletes everything in it.

## Open decisions

- Decided 17 Dec 2026: browser first (v86), cloud labs only if a lab needs them.
- Whether anyone besides lecturers and admins may run a class (for example a tutor flag set by an admin).
- Whether PR #121's simulated shell labs come to Areté as class tasks alongside the Linux Lab.
