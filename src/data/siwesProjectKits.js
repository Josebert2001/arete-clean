// SIWES project kits: small, safe security projects a student proposes to their
// placement supervisor, so a general IT placement still produces security work,
// a report chapter and a portfolio piece. Step 24 of the SIWES checklist
// ("In week two, ask for one security task") links here.
//
// Every kit is passive and supervised by design: the student documents, checks
// with the owner present, and recommends. Nothing here scans, tests or changes
// a system — under Nigeria's Cybercrimes Act unauthorised access is an offence,
// and an intern is never the person who authorises it. `willNot` says so for
// each kit, and the permission request the student downloads repeats it.
//
// Step ids are stored as `${kit.id}#${step.id}` under SIWES_KITS_STORAGE_KEY.
// Renaming a kit or step id orphans saved ticks — add new ids, don't rename.
// `prepare` lists Security track room ids; siwesProjectKits.test.js fails if
// one drifts from trackMeta.

export const SIWES_KITS_STORAGE_KEY = 'siwes-projects-v1';

export const SIWES_KITS = [
  {
    id: 'asset-inventory',
    title: 'IT asset inventory',
    summary: 'List every computer, printer and network device in the office, what it runs, and which ones no longer get security updates.',
    time: '1–2 weeks',
    goodFor: 'Any office with more than a handful of computers',
    direction: 'Governance, risk & compliance',
    prepare: ['sec-intro', 'sec-networking'],
    ask: 'Can I build an up-to-date list of the office\'s computers and devices, and flag the ones that are out of support?',
    will: [
      'Record each device: type, location, department, operating system and version, and roughly how old it is',
      'Read version information from the device\'s own settings (for example Settings → System → About, or winver)',
      'Flag devices running software its maker no longer updates',
      'Summarise the counts and the biggest risks for my supervisor',
    ],
    willNot: [
      'Install anything or change any setting on a device',
      'Run network scanning or discovery tools',
      'Open users\' files, email or browsers, or record passwords',
      'Write down people\'s names — I record the department or role instead',
    ],
    steps: [
      { id: 'agree-fields', text: 'Agree with your supervisor which details to record, and set up a spreadsheet with one row per device.' },
      { id: 'walk-office', text: 'Go office by office with the IT officer or a staff member present, and record each device.' },
      { id: 'flag-unsupported', text: 'Flag every device on an operating system that no longer receives updates — Windows 10 stopped getting free updates in October 2025 unless the organisation paid for extended updates.' },
      { id: 'summarise', text: 'Count devices by type and status, and write down the three biggest risks you found.' },
      { id: 'present', text: 'Walk your supervisor through the list and your three risks.' },
    ],
    deliverable: 'The device spreadsheet and a one-page summary of what is unsupported or unknown.',
    findingsPrompt: 'How many devices, how many unsupported, any you could not identify, and why each matters.',
  },
  {
    id: 'update-check',
    title: 'Software update review',
    summary: 'Check how up to date a sample of computers really are — operating system updates, antivirus and browsers.',
    time: '1 week',
    goodFor: 'Offices where computers are looked after by hand',
    direction: 'Blue team',
    prepare: ['sec-intro', 'sec-firewall'],
    ask: 'Can I check how recently a sample of our computers received updates, and report which ones are falling behind?',
    will: [
      'Look at the update history on 10 to 20 computers chosen with my supervisor',
      'Note the date of the last operating system update, the antivirus status and the browser version',
      'List the machines that are more than a month behind, and why if anyone knows',
    ],
    willNot: [
      'Install, approve or pause any update myself unless my supervisor asks me to in writing',
      'Run scanning tools or vulnerability scanners',
      'Turn off or change antivirus or firewall settings',
    ],
    steps: [
      { id: 'choose-sample', text: 'Agree with your supervisor which 10 to 20 computers to check, across different departments.' },
      { id: 'record-status', text: 'On each one, record the last update date (Settings → Windows Update → Update history), the antivirus status and the browser version.' },
      { id: 'find-causes', text: 'For machines that are behind, ask why: switched off, no internet, updates blocked, or simply unnoticed.' },
      { id: 'recommend', text: 'Write two or three practical recommendations, such as a monthly update day.' },
    ],
    deliverable: 'A table of the machines checked, with the ones behind on updates highlighted, and your recommendations.',
    findingsPrompt: 'How many machines were behind, by how long, the common causes, and the risk of leaving them.',
  },
  {
    id: 'account-review',
    title: 'Accounts and password policy review',
    summary: 'Compare what the password policy says with what the systems actually enforce, and find accounts nobody uses any more.',
    time: '1–2 weeks',
    goodFor: 'Organisations with shared systems, email or a domain',
    direction: 'Governance, risk & compliance',
    prepare: ['sec-passwords', 'sec-password-storage', 'sec-log-analysis'],
    ask: 'With the administrator present, can I compare our password rules with the system settings, and list accounts that look unused?',
    will: [
      'Read the written password or access policy, if there is one',
      'Note the settings the administrator shows me: minimum length, lockout, two-step sign-in',
      'Record counts of accounts unused for 90 days, shared accounts, and accounts of people who have left — by role, not by name',
      'Note how failed sign-ins are recorded and whether anyone reviews them',
    ],
    willNot: [
      'See, ask for, guess or test anyone\'s password',
      'Use password-cracking tools or try to sign in to any account',
      'Disable or delete accounts myself',
      'Take names or account lists away from the office',
    ],
    steps: [
      { id: 'read-policy', text: 'Read the organisation\'s password or access policy. If there is none, note that — it is a finding.' },
      { id: 'compare-settings', text: 'With the administrator, compare the policy with what the systems actually enforce.' },
      { id: 'unused-accounts', text: 'With the administrator running the query, count unused, shared and leaver accounts.' },
      { id: 'failed-signins', text: 'Ask where failed sign-ins are logged and whether anyone looks at them.' },
      { id: 'recommend', text: 'Write recommendations in order of risk: for example, remove leavers, then turn on two-step sign-in for email.' },
    ],
    deliverable: 'A one-page comparison of policy against practice, the account counts, and prioritised recommendations.',
    findingsPrompt: 'Where the policy and the settings disagree, how many risky accounts there are, and what to fix first.',
  },
  {
    id: 'backup-restore',
    title: 'Backup restore test',
    summary: 'Find out what is backed up, then prove a backup can actually be restored — the check most offices never do.',
    time: '1 week',
    goodFor: 'Any office that keeps important files or a database',
    direction: 'Blue team',
    prepare: ['sec-hashing', 'sec-incident-response'],
    ask: 'Can I document our backups and, with the owner present, restore one test file to check the backups really work?',
    will: [
      'Record what is backed up, where, how often, and who checks it',
      'With the owner present, restore one agreed test file or folder to a separate location',
      'Compare the restored file with the original using a hash, and time how long the restore took',
      'Check whether a copy is kept offline or off-site, which is what survives ransomware',
    ],
    willNot: [
      'Restore over live data or delete anything',
      'Touch the backup system without its owner present',
      'Copy backup data to my own device or storage',
    ],
    steps: [
      { id: 'document-backups', text: 'Record what is backed up, where it goes, how often, and who checks that it worked.' },
      { id: 'choose-test-file', text: 'Agree one test file or folder with the owner, and a safe place to restore it to.' },
      { id: 'restore', text: 'Restore it with the owner present, and time it.' },
      { id: 'verify-hash', text: 'Compare the hashes of the original and the restored copy — the Hashing room shows you how.' },
      { id: 'offline-copy', text: 'Find out whether any copy is kept offline or off-site.' },
    ],
    deliverable: 'A short backup map, the restore test result with timings and hashes, and recommendations.',
    findingsPrompt: 'Whether the restore worked, how long it took, any gaps in what is backed up, and the ransomware risk.',
  },
  {
    id: 'awareness',
    title: 'Phishing and security awareness for staff',
    summary: 'Teach staff to spot phishing and report it, with posters and a short talk built from real examples.',
    time: '1–2 weeks',
    goodFor: 'Any organisation, especially one with many non-technical staff',
    direction: 'Blue team',
    prepare: ['sec-phishing', 'sec-passwords'],
    ask: 'Can I run a short phishing-awareness session for staff and put up a few posters?',
    will: [
      'Collect phishing examples the organisation has already received, with personal details removed',
      'Make three posters and a talk of about ten minutes on phishing, passwords and how to report something',
      'Run an anonymous five-question quiz before and after the talk to see what changed',
    ],
    willNot: [
      'Send fake phishing emails to staff — a simulated phishing campaign needs management approval and is not an intern\'s decision',
      'Name anyone who fell for a real phishing message',
      'Collect quiz answers with names attached',
    ],
    steps: [
      { id: 'collect-examples', text: 'Gather two or three real phishing messages the organisation received, and remove every personal detail.' },
      { id: 'make-materials', text: 'Make the posters and the talk. Keep it to how to spot it and who to tell.' },
      { id: 'quiz-before', text: 'Run the anonymous quiz before the talk.' },
      { id: 'deliver', text: 'Give the talk and put up the posters where your supervisor agrees.' },
      { id: 'quiz-after', text: 'Run the same quiz afterwards and compare the scores.' },
    ],
    deliverable: 'The posters, the talk slides, and the before-and-after quiz results.',
    findingsPrompt: 'What staff knew before and after, which warning signs they missed, and how reporting could be made easier.',
  },
  {
    id: 'network-review',
    title: 'Network and firewall review on paper',
    summary: 'Draw how the office network fits together and review the router or firewall rules with the administrator — without touching a thing.',
    time: '1–2 weeks',
    goodFor: 'Offices with their own router, firewall, Wi-Fi or servers',
    direction: 'Blue team',
    prepare: ['sec-networking', 'sec-firewall', 'sec-packet-reading'],
    ask: 'With the network administrator, can I draw our network diagram and review the firewall rules they show me, and suggest improvements?',
    will: [
      'Draw the network: internet link, router or firewall, switches, Wi-Fi, servers',
      'List the firewall or router rules and port forwards the administrator shows me',
      'Flag rules that allow everything, remote management open to the internet, and whether guest Wi-Fi is kept separate',
      'Ask whether devices still use their default passwords',
    ],
    willNot: [
      'Run port scans or any network tool',
      'Sign in to the router, firewall or any device myself',
      'Change any configuration',
      'Try default passwords — I ask, I do not test',
    ],
    steps: [
      { id: 'draw-diagram', text: 'With the administrator, draw the network diagram on paper, then neatly.' },
      { id: 'list-rules', text: 'List the firewall and router rules and port forwards the administrator shows you, with what each is for.' },
      { id: 'flag-risks', text: 'Flag rules that are too open, anything managed from the internet, and Wi-Fi that is not separated.' },
      { id: 'recommend', text: 'Suggest changes in order of risk, for the administrator to decide on.' },
    ],
    deliverable: 'The network diagram, the annotated rule list, and prioritised recommendations.',
    findingsPrompt: 'Which rules or exposures carry the most risk, and the simplest fix for each.',
  },
];

export const getSiwesKit = id => SIWES_KITS.find(k => k.id === id) || null;

// The same opening and closing step on every kit, so no kit can skip the
// signed permission or the supervisor's review of the write-up.
export function kitSteps(kit) {
  return [
    { id: 'permission', text: 'Get the permission request signed by your supervisor before you start anything else.' },
    ...kit.steps,
    { id: 'writeup', text: 'Fill in the write-up template and show it to your supervisor before it goes into your report.' },
  ];
}

export const kitStepId = (kit, step) => `${kit.id}#${step.id}`;

const bullets = items => items.map(i => `  - ${i}`).join('\n');

/** Plain-text permission request the student prints, fills in and has signed. */
export function buildPermissionRequest(kit) {
  return [
    'REQUEST FOR PERMISSION — SIWES SECURITY PROJECT',
    '',
    'Student: ______________________    Reg. no.: ______________',
    'Institution: University of Uyo      Course: CYB 311 (SIWES)',
    'Organisation: _________________    Supervisor: _______________',
    'Date: ____________',
    '',
    `Project: ${kit.title}`,
    `Expected time: ${kit.time}`,
    '',
    `What I am asking: ${kit.ask}`,
    '',
    'What I WILL do:',
    bullets(kit.will),
    '',
    'What I will NOT do:',
    bullets(kit.willNot),
    '  - Anything outside this list without asking first and getting written approval',
    '',
    'How I will handle information:',
    '  - Nothing leaves the organisation without the supervisor\'s approval',
    '  - My logbook and report will not contain customer data, passwords, real IP',
    '    addresses or internal screenshots unless the supervisor approves them',
    '  - The supervisor sees my write-up before it goes into my SIWES report',
    '',
    `What you will get: ${kit.deliverable}`,
    '',
    'Approved by (supervisor): ______________________',
    'Signature and stamp: _________________   Date: ____________',
    '',
    'Any limits or changes the supervisor wants:',
    '______________________________________________________________',
    '',
    'Prepared with Areté\'s SIWES project kits. Areté is student-built and independent of the University of Uyo.',
    '',
  ].join('\n');
}

/**
 * Write-up template: the student fills it in, it becomes a chapter of the SIWES
 * report and a portfolio piece. It is the student's own record of their work,
 * never a certificate — the header says so.
 */
export function buildKitWriteup(kit) {
  return [
    `${kit.title.toUpperCase()} — SIWES PROJECT WRITE-UP`,
    '',
    'A self-reported record of my own work during SIWES, reviewed by my supervisor.',
    'It is not a certificate or a qualification.',
    '',
    '1. Background',
    '   Type of organisation (name it only if your supervisor agrees), the department, and why this project mattered there.',
    '',
    '2. Objective',
    `   ${kit.summary}`,
    '',
    '3. Scope and permission',
    '   Who approved it and when. What was in scope and what was not (copy from your signed permission request).',
    '',
    '4. Method',
    '   What you did, step by step, and the tools you used.',
    '',
    '5. Findings',
    `   ${kit.findingsPrompt}`,
    '   For each finding: what you found, the evidence (with sensitive details removed), and the risk (high, medium or low) and why.',
    '',
    '6. Recommendations',
    '   What should be done, in order of priority, and who would do it.',
    '',
    '7. What I learned',
    '   Skills, tools and anything that surprised you.',
    '',
    'Before you submit, remove:',
    '  - names of staff and customers',
    '  - passwords, account names, real IP addresses and serial numbers',
    '  - screenshots your supervisor has not approved',
    '',
    `Deliverable handed over: ${kit.deliverable}`,
    'Supervisor reviewed: ______________________   Date: ____________',
    '',
  ].join('\n');
}
