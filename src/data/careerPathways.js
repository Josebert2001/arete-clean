// Career pathways: SOC analyst, ethical hacker, GRC analyst, application
// security, digital forensics, identity and access.
//
// A pathway is an ordered route through things Areté already has (Security
// rooms, Linux labs, coding-track modules, the career starter worksheets)
// ending in portfolio
// projects an employer can read. It is built from static data and the learner's
// existing progress, so it works without the career API, which is switched off
// in production (CAREER_PLACEMENT_ENABLED).
//
// Deliberately import-free: CareerExplorer (prerendered for /careers) links the
// pathways, and importing the labs here would put the simulated machines into
// that page's bundle. careerPathways.test.js checks every room and lab id.
//
// Where a step's status comes from:
//   room     — `security-progress-v1` completedModules (the room's own record)
//   lab      — `linux-labs-v1` completedModules (the lab id, once every task is done)
//   module   — the coding track's own record (trackMeta[step.track].storageKey),
//              so finishing Python Functions on /tracks counts here too
//   practice, read, project — ticked by the learner, stored in
//              `career-pathways-v1` as `${pathwayId}#${stepId}` (timestamped,
//              so an untick wins across devices)
// Step ids are stored: add new ones, never rename.
//
// A pathway is only added where Areté has the content to back it: the planned
// specialisations in careers.js without one (cloud, threat intelligence,
// purple team, architecture) have no rooms or labs to route through yet.
//
// Nothing here may promise a job, a salary or a qualification. Certifications
// are named as things employers commonly list, with a pointer to the provider.

export const CAREER_PATHWAYS_STORAGE_KEY = 'career-pathways-v1';
export const SECURITY_PROGRESS_KEY = 'security-progress-v1';

export const CERT_DISCLAIMER =
  'Areté is not affiliated with these organisations. Exam content, prerequisites and prices change, so check each provider’s own site before you plan around one.';

export const PATHWAYS = [
  {
    id: 'soc',
    title: 'SOC analyst',
    subtitle: 'Watch, triage and respond',
    careerPath: 'blue',
    summary:
      'A security operations centre (SOC) watches an organisation’s systems around the clock. An entry-level analyst triages alerts: decides which ones are real, gathers evidence from logs, and escalates incidents with a write-up someone else can act on.',
    dayToDay: [
      'Triage alerts and decide which need action, and how urgently',
      'Search logs for what an account, an address or a server actually did',
      'Write tickets and incident notes that the next shift can act on',
      'Follow runbooks to contain common incidents, and escalate the rest',
    ],
    entryRoles: ['SOC analyst (tier 1)', 'Junior security analyst', 'Security monitoring intern', 'IT support with security duties'],
    stages: [
      {
        id: 'foundations',
        title: 'Foundations',
        goal: 'Read a machine and a network the way an analyst does.',
        steps: [
          { kind: 'room', id: 'sec-intro' },
          { kind: 'room', id: 'sec-networking' },
          { kind: 'room', id: 'sec-linux-cli' },
          { kind: 'lab', id: 'lx-first-steps' },
          { kind: 'lab', id: 'lx-permissions' },
        ],
      },
      {
        id: 'detection',
        title: 'Logs and detection',
        goal: 'Turn raw logs into a clear statement of what happened.',
        steps: [
          { kind: 'room', id: 'sec-log-analysis' },
          { kind: 'room', id: 'sec-http-headers' },
          { kind: 'room', id: 'sec-packet-reading' },
          { kind: 'lab', id: 'lx-ssh-bruteforce' },
          { kind: 'lab', id: 'lx-web-logs' },
        ],
      },
      {
        id: 'respond',
        title: 'Respond',
        goal: 'Contain an incident without destroying the evidence.',
        steps: [
          { kind: 'room', id: 'sec-phishing' },
          { kind: 'room', id: 'sec-forensics' },
          { kind: 'room', id: 'sec-incident-response' },
          { kind: 'lab', id: 'lx-suspicious-process' },
          { kind: 'lab', id: 'lx-integrity' },
          { kind: 'practice', id: 'starter-blue', path: 'blue', title: 'Starter worksheet: investigate a suspicious account' },
        ],
      },
      {
        id: 'portfolio',
        title: 'Show your work',
        goal: 'Turn what you did into something an employer can read.',
        steps: [
          {
            kind: 'project',
            id: 'soc-incident-report',
            title: 'Incident report: the web01 brute-force',
            from: 'lx-ssh-bruteforce',
            brief: 'Write the report a SOC lead would want after the SSH brute-force lab.',
            include: [
              'A UTC timeline, with the log line behind each entry',
              'What the evidence proves, and what it does not',
              'Containment steps and how you would check they worked',
              'Two detections that would have caught it sooner',
            ],
          },
          {
            kind: 'project',
            id: 'soc-ir-notes',
            title: 'Incident response notes: the app03 miner',
            from: 'lx-suspicious-process',
            brief: 'Explain how you found, preserved and contained the miner.',
            include: [
              'What you found, in the order you found it',
              'Why you hashed the program before removing anything',
              'The questions the incident still leaves open',
            ],
          },
          {
            kind: 'project',
            id: 'soc-cheatsheet',
            title: 'Your triage cheat sheet',
            brief: 'A one-page reference of the log searches you now use without looking them up.',
            include: ['At least eight commands', 'What question each one answers', 'One way each can mislead you'],
          },
        ],
      },
    ],
    certifications: [
      { name: 'ISC2 Certified in Cybersecurity (CC)', note: 'Entry level, no experience required.' },
      { name: 'CompTIA Security+', note: 'Commonly listed in junior security job adverts.' },
      { name: 'CompTIA CySA+', note: 'Analyst-focused; aim for it after some hands-on experience.' },
    ],
  },
  {
    id: 'ethical-hacking',
    title: 'Ethical hacker',
    subtitle: 'Penetration testing, with permission',
    careerPath: 'red',
    summary:
      'Penetration testers try to break into systems they have written permission to test, then explain each weakness so the owner can fix it. The permission is the job: without it, the same actions are an offence under Nigeria’s Cybercrimes Act and similar laws elsewhere.',
    dayToDay: [
      'Agree a written scope and rules of engagement before touching anything',
      'Find out what a system exposes and what an account can do',
      'Confirm weaknesses by hand and rule out false positives',
      'Write findings with evidence, impact and a specific fix, then retest',
    ],
    entryRoles: ['Vulnerability assessment analyst', 'Junior penetration tester (supervised)', 'Application security intern', 'Bug bounty hunter, on programmes that invite testing'],
    stages: [
      {
        id: 'foundations',
        title: 'Rules and foundations',
        goal: 'Know what you may test before you learn how.',
        steps: [
          {
            kind: 'read',
            id: 'rules',
            title: 'Read the rules before the tools',
            text: 'Only test a system when its owner has given you written permission and a scope that says what you may and may not do. Being able to reach something is not permission. Practise on labs built for it, like the ones here. If you find a weakness by accident, report it and stop; do not explore further.',
          },
          { kind: 'room', id: 'sec-intro' },
          { kind: 'room', id: 'sec-networking' },
          { kind: 'room', id: 'sec-linux-cli' },
          { kind: 'room', id: 'sec-encoding' },
          { kind: 'lab', id: 'lx-first-steps' },
          { kind: 'lab', id: 'lx-permissions' },
          { kind: 'practice', id: 'starter-red', path: 'red', title: 'Starter worksheet: review a scoped test finding' },
        ],
      },
      {
        id: 'web',
        title: 'Web application attacks',
        goal: 'Understand the commonest web weaknesses from both sides.',
        steps: [
          { kind: 'room', id: 'sec-http-headers' },
          { kind: 'room', id: 'sec-web-sqli' },
          { kind: 'room', id: 'sec-web-xss' },
          { kind: 'room', id: 'sec-access-control' },
          { kind: 'lab', id: 'lx-web-logs' },
        ],
      },
      {
        id: 'systems',
        title: 'Systems and credentials',
        goal: 'Go from a low-privilege account to proof of impact, inside scope.',
        steps: [
          { kind: 'room', id: 'sec-hashing' },
          { kind: 'room', id: 'sec-passwords' },
          { kind: 'room', id: 'sec-password-storage' },
          { kind: 'lab', id: 'lx-privesc-sudo' },
        ],
      },
      {
        id: 'portfolio',
        title: 'Show your work',
        goal: 'Testers are hired on their reports as much as on their skills.',
        steps: [
          {
            kind: 'project',
            id: 'eh-pentest-report',
            title: 'Penetration test report: dev03',
            from: 'lx-privesc-sudo',
            brief: 'Write the report the owner of dev03 paid for.',
            include: [
              'The scope and rules of engagement, as you understood them',
              'Each finding with evidence, impact, severity and a specific fix',
              'What you deliberately did not do, and why',
              'A summary a manager can read in one minute',
            ],
          },
          {
            kind: 'project',
            id: 'eh-room-writeups',
            title: 'Five room write-ups',
            brief: 'Write up five Security rooms you solved: your approach, the dead ends, and the defence that would have stopped you.',
            include: ['Leave the flags out, so others can still learn from the room', 'One paragraph on the fix for each'],
          },
          {
            kind: 'project',
            id: 'eh-disclosure',
            title: 'A responsible disclosure email',
            from: 'lx-web-logs',
            brief: 'Draft the email you would send about the exposed .env file in the web log lab.',
            include: ['What and where, without attaching the secrets', 'The risk, in plain words', 'What you did and did not access', 'How to reach you'],
          },
        ],
      },
    ],
    certifications: [
      { name: 'CompTIA Security+', note: 'A broad base that many employers ask for first.' },
      { name: 'INE eJPT (Junior Penetration Tester)', note: 'A practical, hands-on entry exam.' },
      { name: 'OffSec OSCP', note: 'Widely recognised and demanding; aim for it after a lot of practice.' },
    ],
  },
  {
    id: 'grc',
    title: 'GRC analyst',
    subtitle: 'Governance, risk and compliance',
    careerPath: 'grc',
    summary:
      'GRC teams make sure security happens on purpose. They turn laws and standards into policies, check whether controls actually work, and help managers decide which risks to fix first. Much of the work is collecting evidence and writing clearly.',
    dayToDay: [
      'Test whether a control works, using evidence rather than assurances',
      'Run access reviews and follow the findings through to a fix',
      'Keep a risk register: likelihood, impact, owner and treatment',
      'Map requirements to what the organisation actually does',
    ],
    entryRoles: ['Junior GRC analyst', 'IT audit intern or associate', 'Compliance assistant', 'Data protection support officer'],
    stages: [
      {
        id: 'foundations',
        title: 'Foundations',
        goal: 'Know what the controls are protecting, and how they fail.',
        steps: [
          { kind: 'room', id: 'sec-intro' },
          { kind: 'room', id: 'sec-passwords' },
          { kind: 'room', id: 'sec-password-storage' },
          { kind: 'room', id: 'sec-access-control' },
          { kind: 'lab', id: 'lx-first-steps' },
          { kind: 'lab', id: 'lx-permissions' },
        ],
      },
      {
        id: 'evidence',
        title: 'Controls and evidence',
        goal: 'Test a control yourself instead of taking someone’s word for it.',
        steps: [
          { kind: 'lab', id: 'lx-access-review' },
          { kind: 'lab', id: 'lx-config-audit' },
          { kind: 'lab', id: 'lx-integrity' },
          { kind: 'practice', id: 'starter-grc', path: 'grc', title: 'Starter worksheet: assess an access-review evidence gap' },
        ],
      },
      {
        id: 'risk',
        title: 'Risk and people',
        goal: 'Connect technical findings to business decisions.',
        steps: [
          { kind: 'room', id: 'sec-phishing' },
          { kind: 'room', id: 'sec-firewall' },
          { kind: 'room', id: 'sec-incident-response' },
          {
            kind: 'read',
            id: 'frameworks',
            title: 'Know the frameworks by name',
            text: 'Job adverts name frameworks, and you should know what each one is for. The Nigeria Data Protection Act 2023 governs how organisations handle personal data. ISO/IEC 27001 is an international standard for running an information security management system, and organisations can be certified against it. The NIST Cybersecurity Framework 2.0 organises security work into six functions: govern, identify, protect, detect, respond and recover. Read the official summary of each and note one requirement you have now tested in a lab.',
          },
        ],
      },
      {
        id: 'portfolio',
        title: 'Show your work',
        goal: 'GRC is judged on clear, evidenced writing.',
        steps: [
          {
            kind: 'project',
            id: 'grc-access-review',
            title: 'Access review report: fin01',
            from: 'lx-access-review',
            brief: 'Report the access review as you would to the head of finance.',
            include: ['Scope, date and where the evidence came from', 'Findings ranked by risk, each with an owner and a due date', 'What would show each finding is fixed'],
          },
          {
            kind: 'project',
            id: 'grc-ssh-control-test',
            title: 'Control test: SSH hardening',
            from: 'lx-config-audit',
            brief: 'Document the control test and your proposed fix.',
            include: ['The control, the test you ran and the result', 'Your proposed configuration and who it could lock out', 'How you would re-test once it is applied'],
          },
          {
            kind: 'project',
            id: 'grc-risk-register',
            title: 'A risk register for a small business',
            brief: 'Pick a business you know, such as a shop, a church office or a cybercafé. List five risks with likelihood, impact, owner and treatment, and say which you would fund first and why.',
            include: ['Five risks, each in one sentence', 'A consistent scale for likelihood and impact', 'An owner and a treatment for each'],
          },
        ],
      },
    ],
    certifications: [
      { name: 'ISC2 Certified in Cybersecurity (CC)', note: 'Entry level, no experience required.' },
      { name: 'ISO/IEC 27001 Foundation', note: 'Offered by several training bodies; shows you know the standard.' },
      { name: 'ISACA CISA', note: 'The common audit qualification; it requires work experience.' },
    ],
  },
  {
    id: 'appsec',
    title: 'Application security',
    subtitle: 'Build software that holds up',
    careerPath: 'appsec',
    summary:
      'Application security (AppSec) people help developers ship software that resists attack. They review code and designs, find weaknesses such as injection and broken access control, and help write and verify the fix. Most start as developers who care about security, so this pathway starts with code.',
    dayToDay: [
      'Review code changes for injection, access-control and secret-handling mistakes',
      'Explain a finding to a developer, with a fix they can apply',
      'Write tests that prove a fix works and keeps working',
      'Help teams pick safe defaults: parameterised queries, output encoding, hashed passwords',
    ],
    entryRoles: ['Junior developer with security duties', 'Application security intern', 'Security-minded QA or test engineer', 'Bug bounty hunter, on programmes that invite testing'],
    stages: [
      {
        id: 'code',
        title: 'Write code first',
        goal: 'You can only review code you can read, so write some.',
        steps: [
          { kind: 'module', track: 'python', id: 'py-functions' },
          { kind: 'module', track: 'python', id: 'py-strings' },
          { kind: 'module', track: 'python', id: 'py-exceptions' },
          { kind: 'module', track: 'python', id: 'py-file-handling' },
        ],
      },
      {
        id: 'web',
        title: 'How web applications break',
        goal: 'See each common weakness from the attacker’s side before you fix it.',
        steps: [
          { kind: 'room', id: 'sec-http-headers' },
          { kind: 'room', id: 'sec-encoding' },
          { kind: 'room', id: 'sec-web-sqli' },
          { kind: 'room', id: 'sec-web-xss' },
          { kind: 'room', id: 'sec-access-control' },
          { kind: 'lab', id: 'lx-web-logs' },
        ],
      },
      {
        id: 'fix',
        title: 'Fix it in code',
        goal: 'Turn each weakness into a change a developer can merge, and a test that keeps it fixed.',
        steps: [
          { kind: 'module', track: 'java', id: 'jdbc' },
          { kind: 'room', id: 'sec-hashing' },
          { kind: 'room', id: 'sec-password-storage' },
          { kind: 'practice', id: 'starter-appsec', path: 'appsec', title: 'Starter worksheet: design an authorization regression check' },
          {
            kind: 'read',
            id: 'owasp-top-ten',
            title: 'Know the OWASP Top 10',
            text: 'The OWASP Top 10 is the list application security teams use as a shared vocabulary. Broken access control, injection and cryptographic failures are all on it, and you have now met each of them in a room. Read the current list on owasp.org and, for each item, note one room or module here that touches it, or that none does yet.',
          },
        ],
      },
      {
        id: 'portfolio',
        title: 'Show your work',
        goal: 'AppSec is hired on code and clear explanations.',
        steps: [
          {
            kind: 'project',
            id: 'appsec-sqli-fix',
            title: 'Before and after: fixing SQL injection',
            brief: 'Write a small program in Python or Java that builds a query by joining strings, show why it is injectable, then fix it with a parameterised query. Run it only against a database on your own machine.',
            include: [
              'The vulnerable code and the input that breaks it',
              'The fixed code, and why the input no longer works',
              'A test that fails on the original and passes on the fix',
              'One paragraph a developer could follow without you',
            ],
          },
          {
            kind: 'project',
            id: 'appsec-authz-tests',
            title: 'Authorization test plan',
            brief: 'Turn the starter worksheet into the tests a team would run on every change.',
            include: ['Every role and object pair you would check', 'The expected response for each, and why', 'How the tests run automatically'],
          },
          {
            kind: 'project',
            id: 'appsec-code-review',
            title: 'A security review of your own code',
            brief: 'Pick a program you wrote for a course or a track module and review it the way an AppSec engineer would.',
            include: ['Where untrusted input enters, and where it ends up', 'Each issue with the line, the risk and a fix', 'What you checked and found fine'],
          },
        ],
      },
    ],
    certifications: [
      { name: 'CompTIA Security+', note: 'A broad base that many employers ask for first.' },
      { name: 'PortSwigger Burp Suite Certified Practitioner', note: 'A practical web security exam; PortSwigger’s free Web Security Academy prepares for it.' },
      { name: 'ISC2 CSSLP', note: 'Secure software development; it requires several years of work experience.' },
    ],
  },
  {
    id: 'forensics',
    title: 'Digital forensics analyst',
    subtitle: 'Preserve and interpret evidence',
    careerPath: 'forensics',
    summary:
      'Forensic analysts work out what happened on a system after the fact, in a way that holds up when someone challenges it: in an investigation, a disciplinary hearing or a court. The craft is as much about preserving evidence and stating what is uncertain as about finding things.',
    dayToDay: [
      'Preserve evidence before examining it, and record every step',
      'Rebuild a timeline from logs, file times and other artefacts',
      'Separate what the evidence proves from what it only suggests',
      'Write reports a non-specialist, or a lawyer, can follow',
    ],
    entryRoles: ['Digital forensics trainee or intern', 'Junior incident response analyst', 'SOC analyst moving into investigations', 'eDiscovery or litigation support assistant'],
    stages: [
      {
        id: 'foundations',
        title: 'Evidence first',
        goal: 'Learn to prove that nobody, including you, changed the evidence.',
        steps: [
          {
            kind: 'read',
            id: 'chain-of-custody',
            title: 'Chain of custody',
            text: 'Evidence is only useful if you can show nobody changed it. Investigators work on a copy, hash both the original and the copy, and keep a chain-of-custody record: who held the evidence, when, and what they did with it. In Nigeria, section 84 of the Evidence Act 2011 sets the conditions for computer-generated evidence to be admitted in court. As you do each lab here, note what you would have had to record.',
          },
          { kind: 'room', id: 'sec-intro' },
          { kind: 'room', id: 'sec-encoding' },
          { kind: 'room', id: 'sec-hashing' },
          { kind: 'room', id: 'sec-linux-cli' },
          { kind: 'lab', id: 'lx-first-steps' },
        ],
      },
      {
        id: 'artefacts',
        title: 'Read the artefacts',
        goal: 'Get a clear account of events out of logs and network captures.',
        steps: [
          { kind: 'room', id: 'sec-forensics' },
          { kind: 'room', id: 'sec-log-analysis' },
          { kind: 'room', id: 'sec-packet-reading' },
          { kind: 'lab', id: 'lx-ssh-bruteforce' },
          { kind: 'lab', id: 'lx-web-logs' },
        ],
      },
      {
        id: 'investigate',
        title: 'Investigate a live system',
        goal: 'Collect what you need before you change anything.',
        steps: [
          { kind: 'room', id: 'sec-incident-response' },
          { kind: 'lab', id: 'lx-suspicious-process' },
          { kind: 'lab', id: 'lx-integrity' },
          { kind: 'practice', id: 'starter-blue', path: 'blue', title: 'Starter worksheet: investigate a suspicious account' },
        ],
      },
      {
        id: 'portfolio',
        title: 'Show your work',
        goal: 'A forensic finding is only as good as the report behind it.',
        steps: [
          {
            kind: 'project',
            id: 'df-integrity-report',
            title: 'Investigation report: the tampered healthcheck',
            from: 'lx-integrity',
            brief: 'Report the integrity lab as you would to the server’s owner.',
            include: [
              'How you established that the baseline could be trusted',
              'Each changed or added file, with its hash and what it does',
              'A timeline from file times and logs, and how far you trust each time',
              'What you would collect next on a real system',
            ],
          },
          {
            kind: 'project',
            id: 'df-evidence-log',
            title: 'Evidence log: the app03 miner',
            from: 'lx-suspicious-process',
            brief: 'Write the chain-of-custody record and evidence log you should have kept during the lab.',
            include: ['Each item collected, with the time, its hash and who handled it', 'The order you collected things in, and why', 'What your own actions changed on the system'],
          },
          {
            kind: 'project',
            id: 'df-web-timeline',
            title: 'Timeline: one address in the web log',
            from: 'lx-web-logs',
            brief: 'Rebuild everything the scanning address did, in order, with the evidence for each line.',
            include: ['Every request from the address, in UTC', 'What each request tried to do, and whether it worked', 'What the log cannot tell you'],
          },
        ],
      },
    ],
    certifications: [
      { name: 'ISC2 Certified in Cybersecurity (CC)', note: 'Entry level, no experience required.' },
      { name: 'CompTIA CySA+', note: 'Analyst-focused, including incident response.' },
      { name: 'GIAC GCFE (Forensic Examiner)', note: 'A respected forensics exam, usually taken with work experience or employer funding.' },
    ],
  },
  {
    id: 'identity',
    title: 'Identity and access analyst',
    subtitle: 'Accounts, permissions and sign-in',
    careerPath: 'identity',
    summary:
      'Many breaches involve an account: a stolen password, a leaver who was never removed, a service with more rights than it needs. Identity and access management (IAM) teams run accounts from joiner to leaver, review who can do what, and make sign-in harder to abuse.',
    dayToDay: [
      'Create, change and remove accounts as people join, move and leave',
      'Run access reviews and chase removals until they are done',
      'Find accounts with more privilege than the job needs',
      'Roll out and support stronger sign-in, such as multi-factor authentication',
    ],
    entryRoles: ['Junior IAM analyst', 'Identity administrator or service desk with access duties', 'IT support technician', 'GRC or audit intern working on access controls'],
    stages: [
      {
        id: 'accounts',
        title: 'Accounts and permissions',
        goal: 'Read who an account is and what it may touch.',
        steps: [
          { kind: 'room', id: 'sec-intro' },
          { kind: 'room', id: 'sec-linux-cli' },
          { kind: 'lab', id: 'lx-first-steps' },
          { kind: 'lab', id: 'lx-permissions' },
        ],
      },
      {
        id: 'authentication',
        title: 'Passwords and sign-in',
        goal: 'Know how sign-in fails, and what makes it stronger.',
        steps: [
          { kind: 'room', id: 'sec-passwords' },
          { kind: 'room', id: 'sec-hashing' },
          { kind: 'room', id: 'sec-password-storage' },
          { kind: 'room', id: 'sec-phishing' },
          {
            kind: 'read',
            id: 'mfa',
            title: 'Not all second factors are equal',
            text: 'Passwords fail in predictable ways: reuse, phishing and guessing. Multi-factor authentication adds a second factor, but factors differ. A code sent by SMS can be intercepted, or the number taken over with a SIM swap. An authenticator app is stronger. A passkey or hardware security key resists phishing, because it will only sign in to the real site. Find out which factors your own email and bank offer, and which you use.',
          },
        ],
      },
      {
        id: 'privilege',
        title: 'Least privilege',
        goal: 'Find access nobody needs, and remove it without breaking the work.',
        steps: [
          { kind: 'room', id: 'sec-access-control' },
          { kind: 'lab', id: 'lx-access-review' },
          { kind: 'lab', id: 'lx-privesc-sudo' },
          { kind: 'practice', id: 'starter-grc', path: 'grc', title: 'Starter worksheet: assess an access-review evidence gap' },
        ],
      },
      {
        id: 'portfolio',
        title: 'Show your work',
        goal: 'Show you can design access, not only audit it.',
        steps: [
          {
            kind: 'project',
            id: 'iam-joiner-leaver',
            title: 'A joiner, mover and leaver procedure',
            brief: 'Write the procedure a small organisation should follow when someone joins, changes role or leaves.',
            include: ['Who requests, who approves and who carries out each change', 'What is removed on the last day, and how you check it was', 'How often access is reviewed, and by whom'],
          },
          {
            kind: 'project',
            id: 'iam-least-privilege',
            title: 'Least-privilege map: fin01',
            from: 'lx-access-review',
            brief: 'Turn what you found in the access review into the access each role should have.',
            include: ['Each role and the groups it needs, with a reason', 'Each account that has more than its role needs', 'The order you would remove access in, and who must agree'],
          },
          {
            kind: 'project',
            id: 'iam-sudo-review',
            title: 'Privilege review: the dev03 sudo rule',
            from: 'lx-privesc-sudo',
            brief: 'Explain to dev03’s administrator why the rule was dangerous and what to replace it with.',
            include: ['The rule, and exactly how it could be abused', 'A replacement that still lets the team do its job', 'How you would find similar rules on other servers'],
          },
        ],
      },
    ],
    certifications: [
      { name: 'ISC2 Certified in Cybersecurity (CC)', note: 'Entry level, no experience required.' },
      { name: 'Microsoft SC-900', note: 'Security, compliance and identity fundamentals; a short entry exam.' },
      { name: 'Microsoft SC-300', note: 'Identity administration on Microsoft Entra ID; vendor-specific.' },
    ],
  },
];

export const getPathway = (id) => PATHWAYS.find((p) => p.id === id) || null;

export const pathwayStepKey = (pathway, step) => `${pathway.id}#${step.id}`;

export const allSteps = (pathway) => pathway.stages.flatMap((stage) => stage.steps.map((step) => ({ ...step, stage: stage.id })));

/**
 * sources: { rooms: Set, labs: Set, ticks: Set, modules?: { [track]: Set } } —
 * completed room ids, finished lab ids, ticked `${pathwayId}#${stepId}` keys
 * and each coding track's completed module ids.
 */
export function stepDone(pathway, step, sources) {
  if (step.kind === 'room') return sources.rooms.has(step.id);
  if (step.kind === 'lab') return sources.labs.has(step.id);
  if (step.kind === 'module') return Boolean(sources.modules?.[step.track]?.has(step.id));
  return sources.ticks.has(pathwayStepKey(pathway, step));
}

export function pathwayProgress(pathway, sources) {
  const steps = allSteps(pathway);
  const done = steps.filter((s) => stepDone(pathway, s, sources)).length;
  return {
    done,
    total: steps.length,
    percent: steps.length ? Math.round((done / steps.length) * 100) : 0,
    next: steps.find((s) => !stepDone(pathway, s, sources)) || null,
  };
}

/** Pathway steps whose evidence lives in a lab, for the lab page's "Part of" line. */
export function pathwaysForLab(labId) {
  return PATHWAYS.filter((p) => allSteps(p).some((s) => s.kind === 'lab' && s.id === labId));
}
