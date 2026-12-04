# SIWES readiness for 300 Level Cybersecurity: research, gaps and recommendation

Date: 3 December 2026. Status: research and proposal. The checklist in §3.1–3.2 is built at `/siwes` (signed-in 300L Cybersecurity only); the project kits (§3.3 item 1) are built at `/siwes/projects`; the rest of §3.3 is not built yet. Facts below come from public sources (listed at the end); where a source is a commercial blog or aggregator it is marked, and where nothing official was found it says so. **Nothing here is a University of Uyo rule until the SIWES Directorate or the department confirms it.**

Related: [career pathway plan](career-pathway-implementation-plan.md), [partner research](career-partners-research.md) (already names the UniUyo SIWES Directorate as a P1 prospect), [pilot proposal](career-pilot-proposal.md).

---

## 1. The problem, restated

300L Cybersecurity students are about to do SIWES (CYB 311, 3 units, 135 practical hours in `courses.js`) and none of them knows:

1. **When and for how long.** Nobody has the dates.
2. **Where to go.** Placements that do real cybersecurity work are scarce, especially in Uyo.
3. **What to do first.** Letters, forms, logbook, applications. Nobody has the order.
4. **Whether they qualify.** Is good CGPA or prior experience needed?

Underneath that is a bigger gap: **the class has theory but almost no hands-on security skill**, so even a student who finds a cyber placement arrives unable to contribute, and a student in a general IT placement has no idea how to turn it into cyber experience.

Areté can fix the first three cheaply (a checklist) and attack the fourth with what it already has (18 security rooms, Code Lab, the career paths in `careers.js`).

---

## 2. Findings

### 2.1 How SIWES works (ITF scheme, general)

- SIWES is run by the **Industrial Training Fund (ITF)**. It is a compulsory course, not a competition: **ITF itself sets no CGPA or experience requirement.** SIWES *is* the experience.
- The usual document chain (it varies by school, so confirm the UniUyo version):
  1. **Register** with the school's SIWES unit, which sends your details to ITF. Late registration delays your placement letter.
  2. **Placement letter** (also called an introduction letter) from the school. You hand it to the organisation.
  3. **Acceptance letter**, signed and stamped by the organisation. You return it to the SIWES Directorate. Some schools give a deadline of about 2 weeks after resumption.
  4. **Logbook.** A daily record, signed weekly by your industry supervisor. It feeds your grade directly.
  5. **SCAF** (Student Commencement/Attachment Form). Sent to the **ITF Area Office nearest your place of training**, not the one nearest the school.
  6. **ITF Form 8.** Part A by you, Part B by the employer (with a stamp), Part C by the institution.
  7. **Technical report** plus a **defence**/presentation. CYB 313 Report Writing is built around this.
- **ITF runs an official matching board** at `siwes.itf.gov.ng`, with "View Employers Request for SIWES Students" and "View Students Request for SIWES Attachment". One Uyo ICT employer was listed requesting 5 students when we searched. Most students don't know it exists.
- **Allowance:** officially ₦15,000 for the whole programme, often paid months or years late. NANS issued an ultimatum to ITF in January 2026 and launched its own unofficial verification portal in July 2026. **Students should plan as if no allowance will arrive.**

### 2.2 UniUyo specifics (thin, needs confirming)

- A third-party news page reports that UniUyo's attachment for the 2024/2025 and 2025/2026 sets ran from **2 April 2026 to 2 September 2026**. Another site gives 2 October as the end date, so it is unconfirmed. That would be **about six months, and two sets went out together**, presumably because of calendar disruption.
- Logbook endorsement was reported for **13–16 October 2026**. Completed files (endorsed logbook + SIWES report + completed ITF Form 8) were due at departments by **23 October 2026**.
- **Confirmed by a 300L student (3 December 2026): SIWES starts after the 300 Level first semester.** CYB 311 (SIWES I) and CYB 312 (SIWES II) are the two halves of one attachment in the 300L second semester, so all preparation has to fit inside the first semester. The CYB 311/312 descriptions in `courses.js` used to say "second-year" and "third-year long break"; they are now corrected, and the checklist phases are written around the first semester.
- The 2025/2026 first semester reportedly began **2 November 2026**. So today's 300L set will most likely go out during 2027. **The exact window is the single most important unknown**, because every date on the checklist depends on it.
- I could not reach `uniuyo.edu.ng` from this session, and found no official UniUyo page on placement or acceptance letter steps.
- **A data inconsistency in Areté.** `courses.js` puts CYB 311 (SIWES I) in **300L second semester**, but its description says "during the second-year long break". CYB 312 (SIWES II) says "third-year long break". Its study tip says to start searching "at the end of 200L". Once the department confirms the real structure, those descriptions should be corrected.

### 2.3 "Do we need good grades or experience?"

- **For SIWES itself: no.** A school letter and an organisation that accepts you are enough.
- **For competitive named programmes: yes.**
  - Shell Nigeria SIWES: CGPA **3.5/5.0**, school authorisation required. Applications close early (the 2025 deadline was 1 March).
  - GTBank SIWES: **2.5** minimum, transcript required.
  - Zenith: about 3.0 (unverified aggregator figure).
  - Kuda (2026): **no CGPA listed**, just enrolment and SIWES eligibility.
- **For real cyber placements (SOC, security teams):** employers rarely take interns without some evidence. Entry-level SOC postings in Nigeria ask for a degree plus Security+ "or equivalent" plus SIEM/log experience, and some want a year in a SOC. A student cannot meet that, but a **portfolio of practical write-ups is what separates a student from the pile.** Practitioners say they want people "who can solve problems without having their hands held".
- **Bottom line for students:** grades open a few doors (Shell, banks). Skills open the cyber doors. Starting early opens all of them.

### 2.4 Where cyber placements actually are

| Tier | Examples (verify before applying) | Reality |
|---|---|---|
| **A. Real security teams** | Banks' infosec/SOC teams, MSSPs/SOCs (e.g. CyberSOC Africa), telecoms (MTN, Glo, Airtel), CBN, NITDA (its Lagos zonal office lists Cybersecurity among accepted courses), fintechs (Kuda), Shell/NNPC IT | Mostly in **Lagos, Abuja and Port Harcourt**. Competitive, often with a CGPA bar and early deadlines. Means relocating. |
| **B. IT units with security duties** | UniUyo's own ICT directorate, Akwa Ibom State ICT bodies, bank branches and regional offices in Uyo, hospitals, ISPs, oil & gas sites in Eket/Ibeno, government MDAs | **Reachable from Uyo.** The work is mostly helpdesk, networking and admin, but there is room for security tasks if the student asks for them. |
| **C. Training hubs that "take SIWES students"** | Uyo hubs (Mita School, Tech Faculty, Start Innovation Hub); Neo Cloud (Abuja) | Often charge a fee. Some do real projects. **This is a course you pay for, not a job.** Confirm the department accepts it before paying. All of these sources are the hubs' own marketing. |
| **D. Remote/virtual** | Remote internship programmes | **No ITF rule found either way.** Do not accept one until the SIWES Directorate confirms it will sign it off (logbook, SCAF, Form 8, supervisor visits). |

**The key insight:** most of the class will land in Tier B. So the checklist must not only say "find a cyber placement". It must also teach **how to make a general IT placement cyber-relevant** by proposing safe, supervisor-approved security tasks.

### 2.5 Gaps nobody has mentioned yet

1. **The law.** Under Nigeria's Cybercrimes Act 2015 (amended February 2024), accessing or intercepting systems without authorisation is an offence. A keen intern "testing" the employer's network without written permission is committing a crime, not gaining experience. The checklist needs a **"get written scope before you touch anything security-related"** step. I did not find a student or research carve-out; a lawyer should confirm the exact wording before Areté publishes legal claims.
2. **Data protection in the logbook and report.** Under the Nigeria Data Protection Act 2023, students must not copy customer data, real IPs, passwords or internal screenshots into a logbook or report without the employer's approval. Sanitise everything. (Same principle as the "self-reported record, never a certificate" rule in `missionSteps.js`.)
3. **Money and housing.** Relocating to Lagos or Abuja for six months on an allowance that may never arrive is the real blocker for many students. The checklist should include a budget step, and Tier B placements should be presented as a legitimate first choice, not a failure.
4. **No laptop, or a weak one.** Home labs (Wazuh, Kali VMs) need roughly 8 GB of RAM. Areté's browser-based rooms work on a phone, which matters for these students.
5. **Certifications have changed.** The ISC2 Certified in Cybersecurity free programme **stopped new enrolments on 20 May 2026**; existing vouchers work until 31 December 2026. Free options still standing:
   - Cisco NetAcad *Introduction to Cybersecurity* (badge after you pass the final exam)
   - Google Cybersecurity Certificate (through Coursera Financial Aid)
   - Fortinet Training Institute
   - IBM SkillsBuild
   - TryHackMe's free rooms

   Don't tell students to buy Security+ (about $400) before SIWES.
6. **Fee-charging "placements" and scams.** Students under deadline pressure pay for placement letters or "guaranteed SIWES". Rule: never pay for an acceptance letter.
7. **Peer knowledge is wasted.** The 2024/25 and 2025/26 sets just finished (files were due 23 October 2026). They know which Uyo organisations accepted them and what the work was really like. One structured debrief session with them is worth more than any web search.
8. **The report and defence are graded.** Students who keep a weak logbook can't write the report. CYB 313's own tip is to draft the report during the placement.

---

## 3. Recommendation

### 3.1 What to build first: a SIWES Readiness checklist in Areté

A page at **`/siwes`**: a step-by-step to-do list a student ticks off, organised by phase, with each step saying **what to do, why, and where to do it** (an Areté room, a form, an office).

**Who sees it:**
- Signed-in Cybersecurity students at 300L, plus 200L so the next set starts early. Gate it the same way `canSeeTimetable()` gates the timetable, tolerating a NULL level.
- Linked from the CYB 311 course page and the Navbar's **More** menu (per the Navbar rule).
- Later, a public read-only version for other departments and for search.

**How it fits the codebase** (smallest change, nothing new):
- `src/data/siwesChecklist.js`: steps as data, including a `SIWES_WINDOW` constant (start/end dates, `updated`, `confirmed: false`) that is edited when the Directorate announces dates. This is the same pattern as `TIMETABLE_100.updated`. Due dates are computed relative to the start, so one edit re-dates the whole list.
- Ticks stored in their own `useProgress` row, `siwes-checklist-v1`, keyed by a stable step id (same as the `mission-steps-v1` pattern). No migration and no API function; the 12-function Vercel limit stays untouched.
- `src/pages/Siwes.jsx` plus a test that every step linking to a security room points at a real `moduleIndex` id.
- The page says plainly: **"student-built, unofficial — confirm with your SIWES coordinator"**, the same honesty as the timetable page.

### 3.2 The checklist itself (draft content)

Dates count back from the SIWES start date (**S**).

**Phase 1 — Know the rules** (now, S − 6 months)
1. Find out your exact SIWES dates and duration from the department SIWES coordinator or Directorate. Write them here.
2. Ask the three questions that decide everything:
   - Is a remote placement accepted?
   - Is a training hub accepted?
   - Must the placement be in Akwa Ibom?
3. Register with the SIWES unit as soon as registration opens. Late registration means a late placement letter.
4. Talk to two students from the set that just finished: where they went, what they did, and whether they'd go again.
5. Decide your target tier (A, B, C) honestly against your budget and CGPA.

**Phase 2 — Build skills** (S − 6 to S − 1 month; an 8–12 week sprint in Areté)
6. Security rooms 1–6: mindset, encoding, ciphers, hashing, passwords, ports. ("The basics every interviewer asks.")
7. Linux CLI, networking, HTTP and firewall rooms. (Tier B day-one skills.)
8. Forensics and phishing rooms, then the blue-team career practice ("Investigate a suspicious account").
9. Take the career quiz and pick a direction (blue, red, GRC or AppSec), using the existing `/career-quiz`.
10. Earn one free credential, e.g. Cisco Introduction to Cybersecurity.
11. Produce **two write-ups** from your rooms (the existing write-up download) and one home-lab write-up if you have a laptop (Wazuh plus a Windows event-log investigation).
12. Learn the basics an IT office will hand you on day one: Windows admin, IP/DNS/DHCP, printer and network troubleshooting, Excel.

**Phase 3 — Apply** (S − 4 months to S − 1 month)
13. Build your application pack: one-page CV, cover letter template, placement letter, the two write-ups, and a LinkedIn profile.
14. Make a target list of 10–15 organisations across tiers, at least 5 of them in Tier B in Uyo.
15. Check the ITF SIWES portal employer requests.
16. Apply early to the named programmes (Shell, banks, Kuda). Note each deadline and CGPA bar.
17. Track every application: where, when, who, follow-up date. Follow up after 5 working days.
18. **Never pay for an acceptance letter.**
19. Get the signed and stamped acceptance letter, return it to the Directorate before its deadline, and keep a copy.

**Phase 4 — Before day one** (S − 1 month)
20. Collect your logbook, SCAF and ITF Form 8. Know which ITF Area Office covers your placement.
21. Budget for transport, accommodation and data for the full period, assuming no allowance.
22. Read "Rules of engagement": **never test, scan or access anything without written permission** (Cybercrimes Act), and keep no customer data in your notes (NDPA).

**Phase 5 — During SIWES**
23. Fill the logbook **every day**. Get it signed every week.
24. In week 2, propose one supervised security project to your supervisor, e.g.:
    - an asset inventory
    - a patch and update audit
    - a password-policy review
    - a backup-restore test
    - phishing-awareness posters
    - a review of firewall rules on paper

    (These are Areté "SIWES project kits"; see 3.3.)
25. Each month, check: am I doing anything security-related? If not, ask for it.
26. Draft the report chapter by chapter as you go (CYB 313).
27. Ask the supervisor for a reference and a LinkedIn connection before you leave.

**Phase 6 — After SIWES**
28. Complete Form 8 Parts A, B and C.
29. Meet the endorsement dates and file submission deadline.
30. Prepare the defence slides from your report.
31. Update your CV with what you actually did.
32. Tell the next set what you learned. (This feeds the debrief in step 4.)

### 3.3 What to build after the checklist (in order)

1. **SIWES project kits.** Five or six one-page, safe, supervisor-approved security projects. Each has a scope template the supervisor signs, the steps, and a sanitised write-up template that becomes a report chapter and a portfolio piece. This is the answer to "my placement isn't cyber", and it is where Areté adds something no blog does.
2. **Private application tracker** on the checklist page, stored locally/in progress like the mission notes, never shared.
3. **Logbook helper.** A daily-entry template; the AI tutor may tidy the wording of what the student *actually did*, but must never invent entries.
4. **Verified placement list.** Only once Areté can verify entries, e.g. via the class rep, the Directorate, or alumni reports with consent. An unverified crowd list risks sending students to fee-charging "placements".
5. **Partnership.** Take this checklist to the UniUyo SIWES Directorate and the department. It is the concrete "pilot pack" that `career-partners-research.md` says to prepare first. Ask them to correct it, endorse the dates, and share the list of organisations that accepted past students. Local hubs (Start Innovation Hub, Roothub) and CSEAN are natural second asks for practitioner talks.

### 3.4 Things to do off-platform this week

- Get the **official SIWES dates, duration and document list** for the current 300L set from the department coordinator. Nothing on the checklist can be dated until then.
- Get the class rep to collect **where last year's set did SIWES** (organisation and town only, with permission).
- Ask the department whether **remote placements** and **training hubs** are accepted.

---

## 4. Decisions needed from you

1. **Audience:** Cybersecurity 300L only, or 200L as well, and Data Science/other departments later?
2. **Visibility:** signed-in only (safer while unconfirmed), or also a public page (helps students at other schools and search)?
3. **Naming organisations:** list specific companies on the page, or only tiers plus "how to find them" until they are verified?
4. **Scope of the first build:** checklist only, or checklist plus project kits together?

---

## Sources

- UniUyo logbook endorsement notice (third-party): https://myschoolgist.com/news/uniuyo-siwes-logbook-endorsement-192578/
- UniUyo academic calendar (third-party): https://myschoolgist.com/news/uniuyo-academic-calendar-dates-192955/
- UniUyo SIWES Directorate: https://uniuyo.edu.ng/list-of-directorates/siwes/ (unreachable from this session)
- ITF SIWES portal, employer and student requests: https://www.siwes.itf.gov.ng/Identity/LandingPage/viewEmployerRequest · https://www.siwes.itf.gov.ng/Identity/LandingPage/viewStudentRequest
- UI ITCC commencement of industrial training (document chain, SCAF): https://itcc.ui.edu.ng/node/15
- NOUN SIWES general instructions: https://siwes1.nou.edu.ng/content/general-instructions
- Form 8 walkthrough (student guide): https://monoed-astro-blog.pages.dev/blog/siwes-itf-form-8-how-to-fill
- SIWES placement guides (commercial): https://auditnaija.com/siwes-placement/ · https://www.uni2study.com/articles/siwes-industrial-training-nigeria · https://mitaschool.com/how-to-get-siwes-placement/
- Company lists (aggregators): https://monoed.africa/blog/siwes-companies-nigeria · https://monoed.africa/blog/companies-that-accept-siwes-students-in-lagos · https://siwesfinder.monoed.africa/siwes/computer-science
- Uyo hub (commercial): https://techfaculty.ng/locations/uyo
- Shell SIWES: https://www.shell.com.ng/careers/students-and-graduates/student-industrial-training-and-internship-program.html
- GTBank SIWES: https://gtbank.com/about/careers/career-opportunities/internship-programmes/undergraduates-siwes-internship-programme
- Kuda 2026 SIWES: https://jobs.smartyacad.com/kuda-bank-siwes-internship-program-2026/
- SIWES allowance delays: https://educationroadmap.com.ng/2026/01/20/unpaid-siwes-allowances-nans-issues-14-day-ultimatum-demands-probe-immediate-removal-itf-boss · https://www.legit.ng/nigeria/1717370-nan-takes-action-pay-nigerian-students-siwes-allowance/
- Entry-level SOC requirements in Nigeria: https://www.jobberman.com/listings/l1-soc-analyst-5p68zr-v1 · https://www.profolio.ng/cybersecurity-analyst/how-to-get-a-job · https://www.fuzu.com/nigeria/jobs/security-operations-center-soc-engineer-dangote-group
- Free certifications (ISC2 CC enrolment closure): https://app.stationx.net/articles/free-cyber-security-certifications
- Home lab project ideas: https://www.masaischool.com/resources/projects/cybersecurity-projects-for-beginners
- Cybercrimes (Amendment) Act 2024 commentary: https://thenigerialawyer.com/a-review-of-the-cybercrimes-amendment-act-2024/ · https://www.mondaq.com/nigeria/security/1466724/the-national-assembly-amends-the-cybercrimes-prohibition-prevention-etc-act
