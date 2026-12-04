// SIWES readiness checklist for 300 Level Cybersecurity students.
//
// Researched 3 December 2026 (docs/siwes-readiness-research.md). It is a
// student-built guide, not the SIWES Directorate's rules — the page says so,
// and step 1 sends every student to the department to confirm their dates.
//
// When the Directorate announces this set's dates, fill in SIWES_300.window
// ({ start: 'YYYY-MM-DD', end: 'YYYY-MM-DD' }) and bump `updated`. Every phase
// then shows a real "by" date, worked out from `monthsBefore`; nothing else
// needs editing.
//
// Step ids are stored as progress ticks under SIWES_STORAGE_KEY. Renaming one
// orphans every student's saved tick for it — add new ids, don't rename.
// `rooms` are Security track module ids; siwesChecklist.test.jsx fails if one
// drifts from trackMeta.

export const SIWES_300 = {
  level: 300,
  department: 'cybersecurity',
  updated: '2026-12-03',
  // SIWES (CYB 311 + CYB 312) is the 300 Level second semester: the attachment
  // begins once the first-semester exams end. Confirmed by a 300L student,
  // 3 December 2026. The phase timings below are written around that.
  startsAfter: 'your 300 Level first-semester exams',
  // Exact dates not yet announced for this set. { start, end } as 'YYYY-MM-DD' once confirmed.
  window: null,
};

export const SIWES_STORAGE_KEY = 'siwes-checklist-v1';

// Official ITF board where employers post requests for SIWES students.
export const ITF_EMPLOYER_REQUESTS = 'https://www.siwes.itf.gov.ng/Identity/LandingPage/viewEmployerRequest';

export const SIWES_PHASES = [
  {
    id: 'rules',
    title: 'Know the rules',
    when: 'Now — at the start of the first semester',
    monthsBefore: 3,
    steps: [
      {
        id: 'confirm-dates',
        title: 'Get your exact SIWES dates and duration',
        detail: 'The dates for this set have not been released yet. SIWES starts after your first-semester exams; until the exact dates are announced, keep asking your department SIWES coordinator or the SIWES Directorate for the start date, how long the attachment lasts, and the deadline for returning acceptance letters. Write the dates down — every other step counts back from them.',
      },
      {
        id: 'ask-three-questions',
        title: 'Ask the three questions that decide where you can go',
        detail: 'Is a remote (online) placement accepted? Is a paid training hub accepted as a placement? Must the placement be inside Akwa Ibom? Get the answers before you apply anywhere, so you never accept a place the department will not sign off.',
      },
      {
        id: 'register',
        title: 'Register with the SIWES unit as soon as it opens',
        detail: 'The school sends your details to ITF and issues your placement (introduction) letter. Registering late means a late letter and a late start.',
      },
      {
        id: 'talk-to-last-set',
        title: 'Talk to two students from the set that just finished',
        detail: 'Ask where they went, what work they actually did, whether the organisation took other students, and whether they would go again. They know which places in Uyo take cybersecurity students — no website does.',
      },
      {
        id: 'choose-tier',
        title: 'Decide honestly which kind of placement you are aiming for',
        detail: 'A real security team (banks, telecoms, SOCs — mostly Lagos, Abuja or Port Harcourt, competitive, often with a CGPA bar). An IT unit with security duties (reachable in Uyo — most of the class will land here, and it is a good start). Or a training hub (often charges a fee — that is a course, not a job). Weigh it against your CGPA and what you can afford.',
      },
    ],
  },
  {
    id: 'skills',
    title: 'Build practical skills',
    when: 'Through the first semester, alongside your classes',
    monthsBefore: 1,
    steps: [
      {
        id: 'rooms-basics',
        title: 'Finish the six basics rooms',
        detail: 'The questions every interviewer asks: the CIA triad, encoding versus encryption, ciphers, hashing, passwords and open ports. Capture each flag.',
        rooms: ['sec-intro', 'sec-encoding', 'sec-classical-crypto', 'sec-hashing', 'sec-passwords', 'sec-networking'],
      },
      {
        id: 'rooms-day-one',
        title: 'Learn the skills an IT office uses on day one',
        detail: 'Linux commands, HTTP, firewall rules and reading logs — the work you will actually be handed in an IT unit.',
        rooms: ['sec-linux-cli', 'sec-http-headers', 'sec-firewall', 'sec-log-analysis'],
      },
      {
        id: 'rooms-defender',
        title: 'Work through the defender rooms',
        detail: 'Forensics, phishing, packet reading and incident response: what a junior analyst in a security team does.',
        rooms: ['sec-forensics', 'sec-phishing', 'sec-packet-reading', 'sec-incident-response'],
      },
      {
        id: 'it-basics',
        title: 'Practise everyday IT support',
        detail: 'Set a static IP, read ipconfig/ip a, explain DNS and DHCP, add a printer, create a Windows user, make a simple Excel table. Supervisors judge interns on these in week one.',
      },
      {
        id: 'career-direction',
        title: 'Pick a direction',
        detail: 'Read the career paths — blue team, red team, governance and risk, application security — and choose the one to steer your placement towards. You can change later.',
        links: [{ to: '/careers', label: 'Career paths' }],
      },
      {
        id: 'free-credential',
        title: 'Earn one free credential',
        detail: 'Cisco Networking Academy\'s Introduction to Cybersecurity is free and gives a badge once you pass its final exam. Do not spend money on Security+ before SIWES.',
        external: { href: 'https://www.netacad.com/', label: 'Cisco Networking Academy' },
      },
      {
        id: 'two-writeups',
        title: 'Write up two rooms you solved',
        detail: 'Download the write-up at the end of a finished room and turn it into one page: what you were given, what you did, what you found, and how to fix it. These are your work samples.',
        links: [{ to: '/tracks/security', label: 'Security rooms' }],
      },
    ],
  },
  {
    id: 'apply',
    title: 'Apply',
    when: 'From the middle of the first semester — before exams take over',
    monthsBefore: 1,
    steps: [
      {
        id: 'application-pack',
        title: 'Put your application pack together',
        detail: 'A one-page CV, a short cover letter you can adapt, your placement letter, your two write-ups and your credential. Have a course mate read the CV.',
      },
      {
        id: 'target-list',
        title: 'Make a list of 10 to 15 places to apply',
        detail: 'Mix the kinds of placement, with at least five you can reach from Uyo. Use what the last set told you, and the department\'s own list if it has one.',
      },
      {
        id: 'itf-portal',
        title: 'Check the ITF board for employers asking for students',
        detail: 'ITF lists organisations that have requested SIWES students. Look for ICT employers in or near Akwa Ibom.',
        external: { href: ITF_EMPLOYER_REQUESTS, label: 'ITF employer requests' },
      },
      {
        id: 'named-programmes',
        title: 'Apply early to the big named programmes',
        detail: 'Oil companies, banks and fintechs run their own SIWES applications with fixed deadlines, and some set a CGPA bar (from about 2.5 to 3.5). Note each deadline and requirement before you apply.',
      },
      {
        id: 'track-and-follow-up',
        title: 'Track every application and follow up',
        detail: 'Write down where you applied, when, and who to contact. Follow up politely after five working days. Visiting in person with your letter often works better in Uyo than email.',
      },
      {
        id: 'never-pay',
        title: 'Never pay for an acceptance letter',
        detail: 'A real placement does not sell its acceptance letter. If a place asks for a fee, find out exactly what you are paying for and check with your coordinator before you pay.',
        warning: true,
      },
      {
        id: 'acceptance-letter',
        title: 'Return your signed acceptance letter on time',
        detail: 'Get it signed and stamped by the organisation, take it to the SIWES Directorate before its deadline, and keep a copy.',
      },
    ],
  },
  {
    id: 'before',
    title: 'Before day one',
    when: 'Between your first-semester exams and day one',
    monthsBefore: 0,
    steps: [
      {
        id: 'collect-forms',
        title: 'Collect your logbook, SCAF and ITF Form 8',
        detail: 'Find out which ITF Area Office covers your placement — the SCAF goes to the office nearest where you train, not nearest the school.',
      },
      {
        id: 'budget',
        title: 'Budget for the whole attachment',
        detail: 'Transport, rent, food and data for every month. Plan as if the ITF allowance will not arrive — it is small and often paid very late.',
      },
      {
        id: 'rules-of-engagement',
        title: 'Read the rules of engagement',
        detail: 'Never scan, test or log in to anything without written permission from your supervisor — doing so without authorisation is an offence under Nigeria\'s Cybercrimes Act, however good your intentions. Never copy customer data, passwords, real IP addresses or internal screenshots into your notes, logbook or report without approval.',
        warning: true,
      },
    ],
  },
  {
    id: 'during',
    title: 'During SIWES',
    when: 'Every day of the attachment',
    monthsBefore: null,
    steps: [
      {
        id: 'logbook-daily',
        title: 'Fill the logbook every day and get it signed every week',
        detail: 'Write what you did, the tools you used and what you learned, on the same day. A weak logbook makes the report impossible to write.',
      },
      {
        id: 'propose-security-task',
        title: 'In week two, ask for one security task',
        detail: 'Offer to help with something safe your supervisor approves in writing: an inventory of computers and software, checking which machines are missing updates, a password-policy review, testing that a backup really restores, or phishing-awareness posters for staff. Each project kit comes with a permission request to get signed and a write-up template.',
        links: [{ to: '/siwes/projects', label: 'SIWES project kits' }],
      },
      {
        id: 'monthly-check',
        title: 'Check yourself once a month',
        detail: 'Am I doing anything security-related yet? If not, ask for it. Supervisors give more to interns who ask.',
      },
      {
        id: 'draft-report',
        title: 'Draft your report as you go',
        detail: 'Write a chapter each month from your logbook while the details are fresh. Report Writing (CYB 313) covers the structure.',
        links: [{ to: '/courses/cyb-313-report-writing', label: 'CYB 313 Report Writing' }],
      },
      {
        id: 'reference',
        title: 'Ask your supervisor for a reference before you leave',
        detail: 'And connect on LinkedIn. A supervisor who saw you work is the best reference a student can have.',
      },
    ],
  },
  {
    id: 'after',
    title: 'After SIWES',
    when: 'When the attachment ends',
    monthsBefore: null,
    steps: [
      {
        id: 'form-8',
        title: 'Complete ITF Form 8',
        detail: 'Part A is yours, Part B the employer\'s (signed and stamped), Part C the institution\'s.',
      },
      {
        id: 'endorse-and-submit',
        title: 'Meet the endorsement and submission dates',
        detail: 'Your file is usually the endorsed logbook, the SIWES report and the completed Form 8. Confirm the exact list and dates with your department.',
      },
      {
        id: 'defence',
        title: 'Prepare your defence',
        detail: 'Build short slides from your report: where you were, what you did, one problem you solved, what you learned.',
      },
      {
        id: 'update-cv',
        title: 'Update your CV with what you actually did',
        detail: 'Real tasks, tools and results — this is now your first work experience.',
      },
      {
        id: 'pass-it-on',
        title: 'Tell the next set what you learned',
        detail: 'Where you went, what the work was, and whether they took other students. It is how this checklist gets better.',
      },
    ],
  },
];

// What a student should keep in mind, shown under the checklist.
export const SIWES_CAVEATS = [
  'Student-built from public SIWES guidance and past students\' experience. Your department and the SIWES Directorate have the final word on dates, forms and which placements count.',
  'No specific company is recommended here yet: we only list places once we can confirm they take UniUyo students.',
];

export const allSiwesSteps = () => SIWES_PHASES.flatMap(p => p.steps);

/** Who may see the checklist: signed-in 300 Level Cybersecurity students. */
export function canSeeSiwes(profile) {
  if (!profile) return false;
  const level = parseInt(String(profile.level ?? ''), 10);
  return profile.department === SIWES_300.department && level === SIWES_300.level;
}

/** 'YYYY-MM-DD' → a local-midnight Date, or null for anything malformed. */
export function parseLocalDate(iso) {
  const [y, m, d] = String(iso ?? '').split('-').map(Number);
  if (!y || !m || !d) return null;
  return new Date(y, m - 1, d);
}

/**
 * The date a phase should be finished by, from the confirmed start date:
 * `monthsBefore` months before it. Null when the window is not confirmed yet,
 * or for phases that happen during or after the attachment.
 */
export function phaseDueDate(phase, siwesWindow = SIWES_300.window) {
  const start = parseLocalDate(siwesWindow?.start);
  if (!start || phase.monthsBefore == null) return null;
  return new Date(start.getFullYear(), start.getMonth() - phase.monthsBefore, start.getDate());
}
