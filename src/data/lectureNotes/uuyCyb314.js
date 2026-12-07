// UUY-CYB 314 — Information Security Models
// Converted from "Brewer and Nash (Chinese Wall) Model — Tutorial" (7 Dec
// 2026), a student's transcription of the handwritten class notes dated
// 1 December 2026, with an added-explanations part.
//
// Topic 1 is the class notes in their own wording and order. The
// transcription fixed spelling and small slips ("Chinese world" → "Chinese
// Wall", "COI access" → "COI classes", a missing "challenging"); those fixes
// are kept and the tutorial's corrections table is not reproduced, since a
// reader here only ever sees the corrected text.
//
// Topic 2 is the tutorial's Part 2, "Added explanations (not from class)".
// It opens with a `note` saying so, and keeps only what the class notes do not
// already say: the three-level structure, sanitized information, the two
// formal rules from the 1989 paper, the worked example, the comparison with
// the other classic models, and revision questions. Part 2's restatements of
// the class-note lists are dropped rather than shown twice.
//
// The diagram is the tutorial's own redrawing of the hand sketch, extracted
// unchanged to public/lecture-notes/uuy-cyb-314/fig-01.png.
//
// Which outline items each topic reaches is recorded on the course as
// `noteCoverage` (courses.js), not here.

const IMG = '/lecture-notes/uuy-cyb-314';

export const uuyCyb314LectureNotes = [
  // ─────────────────────────────────────────────────────────────────
  //  TOPIC 1 — BREWER AND NASH MODEL (CLASS NOTES)
  // ─────────────────────────────────────────────────────────────────
  {
    number: '1',
    title: 'The Brewer and Nash (Chinese Wall) model',
    sections: [
      {
        type: 'definition',
        heading: 'Brewer and Nash model (Chinese Wall model)',
        text: 'A security model designed to prevent conflict of interest by enforcing access control based on the user\'s previous actions.',
      },
      {
        type: 'text',
        text: 'It was developed by David Brewer and Michael Nash in 1989 specifically to address issues in the financial and consulting industries, where conflicts of interest are a significant concern.',
      },
      {
        type: 'termlist',
        heading: 'Key concepts of the Brewer and Nash model',
        items: [
          { term: 'Conflict of interest classes (COIs)', def: 'Groups of datasets that are in conflict with each other. E.g. in a financial context, if datasets belong to competing companies, the companies will be in the same conflict of interest class.' },
          { term: 'Company datasets (CDs)', def: 'Specific datasets within each conflict of interest class. Each dataset contains information about a particular company.' },
          { term: 'Access restriction', def: 'The model restricts access based on the user\'s previous accesses. If a user has access to a dataset in a particular conflict of interest class, they are restricted from accessing other datasets in the same class.' },
        ],
      },
      {
        type: 'bullets',
        heading: 'Core principles of the Brewer and Nash model',
        items: [
          'Restriction of information flow across conflicts of interest: if the user has accessed information from one dataset within a conflict of interest class, the user cannot access information from another dataset in the same class.',
          'Dynamic access control: unlike other models that use a static access control list, the Brewer and Nash model dynamically adjusts access permissions based on the user\'s activity. This dynamic nature ensures that access decisions are made in real time to prevent conflicts of interest.',
        ],
      },
      {
        type: 'bullets',
        heading: 'Methodology (how the model works)',
        items: [
          'Initial access: when a subject (user) first attempts to access a dataset (object), access is granted if there is no conflict of interest based on their previous activities.',
          'Conflict check: for any subsequent access request, the system checks the conflict of interest class. If the subject has accessed a dataset in a particular class, they are denied access to other datasets in the same class.',
          'Audit/monitoring: the system maintains a history of access attempts and grants to ensure that no conflict of interest arises. This audit trail helps in reviewing and ensuring compliance in security.',
        ],
      },
      {
        type: 'note',
        text: 'On the very first access the subject has no history yet, so there is nothing to conflict with and access is always granted. That is what separates step 1 from step 2.',
      },
      {
        type: 'text',
        heading: 'Challenges of implementation',
        text: 'Implementing the Brewer and Nash model can be challenging due to several factors:',
      },
      {
        type: 'bullets',
        items: [
          'Tracking access history: the system must continuously track which object each user has accessed, to enforce access rules dynamically.',
          'Defining COI classes (conflict of interest classes): clearly defining and maintaining the COI classes is essential. There can be challenges, especially in large and dynamic environments where business relationships and competitive landscapes frequently change.',
          'Performance overhead: evaluating access control decisions in real time based on access history can introduce significant performance overhead, particularly in large systems with numerous users and objects.',
        ],
      },
      {
        type: 'text',
        heading: 'Example scenario',
        text: 'Consider a financial consulting firm where consultants provide advice to multiple clients. Clients A and B are competitors and belong to the same conflict of interest class.',
      },
      {
        type: 'bullets',
        items: [
          'Initial access: a consultant accesses Client A\'s dataset. Since this is the first access, it is granted.',
          'Subsequent access: the same consultant then tries to access Client B\'s dataset. The system checks the conflict of interest class and denies access, because the consultant has already accessed Client A\'s dataset.',
        ],
      },
      {
        type: 'proscons',
        heading: 'Advantages and disadvantages',
        advantages: [
          'Prevention of conflict of interest: by dynamically controlling access based on previous activities, the model effectively prevents conflicts of interest.',
          'Real-time access control: the model\'s dynamic nature allows for real-time decisions on access, enhancing security and compliance.',
          'Flexibility: it can be applied to various industries where conflicts of interest are a concern, such as finance, law and consulting firms.',
        ],
        disadvantages: [
          'Complex implementation: the dynamic nature of the model and the need to maintain access history can make implementation complex.',
          'Performance overhead: continuous monitoring and dynamic decision making can introduce performance overhead.',
          'Limited scope: the model is specifically designed to address conflicts of interest and may not be suitable for other types of security concerns.',
        ],
      },
      {
        type: 'image',
        heading: 'Diagram',
        src: `${IMG}/fig-01.png`,
        width: 1344,
        height: 720,
        alt: 'Two conflict of interest classes. Banking holds Bank A (auditor report, loan records) and Bank B (merger plan, risk report); Oil holds Oil X. Consultant X\'s first access, to Bank A, is granted; access to Bank B is blocked as a competitor of Bank A; a second access, to Oil X, is granted because it is a different class. Sanitized public data such as annual reports stays open to everyone.',
        caption: 'A competing bank scenario: once Bank A is read, Bank B is walled off. Redrawn from the hand sketch in class; the Oil X class was added as an extra example.',
      },
    ],
  },

  // ─────────────────────────────────────────────────────────────────
  //  TOPIC 2 — ADDED EXPLANATIONS (NOT FROM CLASS)
  // ─────────────────────────────────────────────────────────────────
  {
    number: '2',
    title: 'The Brewer and Nash model explained further',
    sections: [
      {
        type: 'note',
        text: 'Everything in this topic was added to help you understand the class notes in topic 1. It is not from the lecture. It adds points the class notes did not cover, such as the two formal rules and sanitized information, both of which often appear in exams.',
      },
      {
        type: 'text',
        heading: 'Why "Chinese Wall"?',
        text: 'In finance, a "Chinese wall" is an information barrier inside a firm. For example, the team advising a company on a merger must not share what it knows with the firm\'s stock traders. The model turns that business rule into a computer rule. The original paper is "The Chinese Wall Security Policy" by David F. C. Brewer and Michael J. Nash (IEEE Symposium on Security and Privacy, 1989). Its main security goal is confidentiality: stopping one person from holding secrets from two competitors at once.',
      },
      {
        type: 'text',
        text: 'The idea in one line: you are free to choose which company\'s data you see first, but once you choose, a wall goes up around that company\'s competitors.',
      },
      {
        type: 'table',
        heading: 'Three levels of data',
        headers: ['Level', 'What it is', 'Example'],
        rows: [
          ['Object', 'One piece of information, such as one file, report or record', 'Bank A\'s risk report'],
          ['Company dataset (CD)', 'All the objects about one company', 'Everything the firm holds on Bank A'],
          ['Conflict of interest (COI) class', 'Company datasets of companies that compete, grouped together', 'Banking: Bank A, Bank B. Oil: Oil X, Oil Y'],
        ],
      },
      {
        type: 'termlist',
        heading: 'Two more terms',
        items: [
          { term: 'Subject', def: 'The user or process asking for access, such as a consultant or an analyst.' },
          { term: 'Sanitized (public) information', def: 'Data with the sensitive details removed, such as published annual reports. Anyone may read it, because it cannot create a conflict. It is part of the original model, though the class notes do not mention it.' },
        ],
      },
      {
        type: 'text',
        text: 'Companies in different COI classes do not conflict. A consultant who works on Bank A can still work on Oil Company X.',
      },
      {
        type: 'text',
        heading: 'Rule 1: the simple security rule (read rule)',
        text: 'The 1989 paper states the model as two formal rules, and most exam questions use their names. Under the simple security rule, a subject S may read an object O only if one of these is true:',
      },
      {
        type: 'bullets',
        items: [
          'O is in a company dataset S has already accessed (the same side of the wall), or',
          'O belongs to a COI class S has never accessed (no wall yet), or',
          'O is sanitized (public) information.',
        ],
      },
      {
        type: 'text',
        heading: 'Rule 2: the *-property, said "star property" (write rule)',
        text: 'A subject S may write to an object O only if both of these are true:',
      },
      {
        type: 'bullets',
        items: [
          'S is allowed to read O under Rule 1, and',
          'S cannot read any unsanitized object from a different company dataset.',
        ],
      },
      {
        type: 'text',
        heading: 'Why the write rule matters',
        text: 'Without it, information could leak indirectly. Suppose Alice reads Bank A and Oil X, and Bob reads Bank B and Oil X. Alice copies Bank A\'s secrets into an Oil X file, and Bob reads them there. Bob now knows Bank A\'s secrets even though he never touched Bank A directly. The *-property stops Alice from writing anywhere that could carry data across the wall.',
      },
      {
        type: 'text',
        heading: 'The check in pseudocode',
        text: 'The same logic as the three steps of the methodology, useful for practicals. history[user] is the set of company datasets the user has already accessed.',
      },
      {
        type: 'code',
        language: 'python',
        code: `# history[user] = set of company datasets the user has accessed
def can_read(user, dataset, coi_class_of, history):
    if dataset.is_sanitized:
        return True
    for seen in history[user]:
        same_class = coi_class_of[seen] == coi_class_of[dataset]
        if same_class and seen != dataset:
            return False  # wall: a competitor was already accessed
    return True

def read(user, dataset, coi_class_of, history, log):
    allowed = can_read(user, dataset, coi_class_of, history)
    log.append((user, dataset, allowed))  # audit trail
    if allowed:
        history[user].add(dataset)  # the wall moves with the user
    return allowed`,
      },
      {
        type: 'table',
        heading: 'Worked example: a financial consulting firm',
        headers: ['Step', 'Consultant requests', 'Earlier access', 'Result', 'Why'],
        rows: [
          ['1', 'Bank A\'s dataset', 'None', 'Granted', 'First access, no wall yet'],
          ['2', 'Bank A\'s risk report', 'Bank A', 'Granted', 'Same company dataset'],
          ['3', 'Bank B\'s dataset', 'Bank A', 'Denied', 'Bank B competes with Bank A'],
          ['4', 'Oil X\'s dataset', 'Bank A', 'Granted', 'Different COI class, no conflict'],
          ['5', 'Oil Y\'s dataset', 'Bank A, Oil X', 'Denied', 'Oil Y competes with Oil X'],
          ['6', 'Bank B\'s annual report (public)', 'Bank A, Oil X', 'Granted', 'Sanitized data is open to all'],
        ],
      },
      {
        type: 'text',
        text: 'Bank A and Bank B sit in the Banking COI class; Oil X and Oil Y sit in a separate Oil class. Notice two things. A different consultant who has never touched Bank A can still be assigned to Bank B. And in the basic model the wall is permanent for that consultant: it does not expire.',
      },
      {
        type: 'bullets',
        heading: 'Two more points for advantages and disadvantages',
        items: [
          'Advantage — free first choice: unlike fixed models, users are not locked out of anything at the start. The restriction only appears after a choice is made.',
          'Disadvantage — walls never come down: in the basic model, once a user picks a side the restriction is permanent, even after the project ends. Real systems often add time limits or admin overrides.',
        ],
      },
      {
        type: 'table',
        heading: 'Comparison with other security models',
        headers: ['Model', 'Year', 'Main goal', 'How access is decided', 'Typical use'],
        rows: [
          ['Bell-LaPadula', '1973', 'Confidentiality', 'Fixed clearance levels: no read up, no write down', 'Military, government'],
          ['Biba', '1977', 'Integrity', 'Fixed integrity levels: no read down, no write up', 'Systems where data must not be corrupted'],
          ['Clark-Wilson', '1987', 'Integrity', 'Well-formed transactions and separation of duties', 'Banking, commercial records'],
          ['Brewer and Nash', '1989', 'Confidentiality (conflict of interest)', 'Dynamic: based on what the user has already accessed', 'Consulting, finance, law, auditing'],
        ],
      },
      {
        type: 'text',
        text: 'Brewer and Nash is the only one of these four classic models where permissions depend on the user\'s own history. Where you meet it today: audit and law firms keep "ethical walls" between teams serving rival clients, cloud providers use the same idea to keep competing customers\' workloads apart, and some data-sharing platforms apply history-based rules to analysts.',
      },
      {
        type: 'bullets',
        heading: 'Five points to remember',
        items: [
          'Brewer and Nash (1989) = the Chinese Wall model, built to stop conflicts of interest.',
          'Data is grouped as objects → company datasets → conflict of interest classes.',
          'Once you access one company in a COI class, every competitor in that class is blocked for you.',
          'Read rule = simple security rule; write rule = *-property, which stops indirect leaks.',
          'It is dynamic and history-based, unlike Bell-LaPadula\'s fixed levels.',
        ],
      },
      {
        type: 'bullets',
        heading: 'Practice questions',
        items: [
          '1. What does COI stand for, and what does a COI class contain?',
          '2. A consultant has read Bank A\'s data. May they read Oil X\'s data? Why?',
          '3. Why is the model called "dynamic"?',
          '4. What problem does the *-property solve?',
          '5. Give two disadvantages of the model.',
        ],
      },
      {
        type: 'bullets',
        heading: 'Answers',
        items: [
          '1. Conflict of interest. A COI class contains the company datasets of companies that compete with each other.',
          '2. Yes. Oil X is in a different COI class, so there is no conflict.',
          '3. Permissions change based on each user\'s access history, instead of being fixed in advance in an access control list.',
          '4. Indirect leaks. It stops a user who can read two company datasets from copying one company\'s secrets into a place where a competitor\'s consultant could read them.',
          '5. Any two of: complex implementation, performance overhead, limited scope (conflict of interest only), walls that never expire.',
        ],
      },
    ],
  },
];
