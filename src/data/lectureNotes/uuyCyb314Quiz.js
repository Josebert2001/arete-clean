// UUY-CYB 314 — Practice quiz bank, drawn lesson by lesson from
// src/data/lectureNotes/uuyCyb314.js. Every question carries the `chapter` of
// the topic it came from, so CourseQuiz offers a per-lesson picker. Topic 2 is
// the notes' added explanation, not the lecture itself; its label says so.
// CourseQuiz draws a fresh sample and Quiz shuffles options per attempt; no
// answer depends on position.

const T1 = 'Topic 1 · Class notes';
const T2 = 'Topic 2 · Explained further';

export const uuyCyb314Quiz = [
  // ── Topic 1 · Class notes ─────────────────────────────────────────
  {
    chapter: T1,
    question: 'The Brewer and Nash model is also known as the:',
    options: ['Chinese Wall model', 'Bell-LaPadula model', 'Biba integrity model', 'Take-Grant model'],
    correctIndex: 0,
    explanation: 'Topic 1 — definition: the Brewer and Nash model is known as the Chinese Wall model.',
  },
  {
    chapter: T1,
    question: 'What is the Brewer and Nash model mainly designed to prevent?',
    options: ['Conflicts of interest', 'Corruption of stored data', 'Loss of system availability', 'Reading above one\'s clearance'],
    correctIndex: 0,
    explanation: 'Topic 1 — definition: it prevents conflict of interest by basing access control on the user\'s previous actions.',
  },
  {
    chapter: T1,
    question: 'Who developed the Chinese Wall model, and when?',
    options: ['David Brewer and Michael Nash, 1989', 'David Bell and Leonard LaPadula, 1973', 'Kenneth Biba, 1977', 'David Clark and David Wilson, 1987'],
    correctIndex: 0,
    explanation: 'Topic 1: it was developed by David Brewer and Michael Nash in 1989.',
  },
  {
    chapter: T1,
    question: 'Which industries was the model specifically developed for?',
    options: ['Financial and consulting', 'Military and government', 'Healthcare and pharmacy', 'Manufacturing and retail'],
    correctIndex: 0,
    explanation: 'Topic 1: it addresses issues in the financial and consulting industries, where conflicts of interest are a significant concern.',
  },
  {
    chapter: T1,
    question: 'What is a conflict of interest (COI) class?',
    options: [
      'A group of datasets that conflict, such as those of competing companies',
      'All the objects that belong to one particular company',
      'A list of users who are allowed to read every dataset',
      'A record of every access attempt made by a user',
    ],
    correctIndex: 0,
    explanation: 'Topic 1 — key concepts: COI classes are groups of datasets in conflict with each other, e.g. competing companies.',
  },
  {
    chapter: T1,
    question: 'In the Brewer and Nash model, a company dataset (CD) is:',
    options: [
      'A dataset holding information about one particular company',
      'A group of competing companies placed together in the same class',
      'Public information with the sensitive details removed',
      'The audit log of every access the system has granted',
    ],
    correctIndex: 0,
    explanation: 'Topic 1 — key concepts: each company dataset contains information about a particular company, within a COI class.',
  },
  {
    chapter: T1,
    question: 'On what does the Brewer and Nash model base its access decisions?',
    options: [
      'The user\'s previous accesses',
      'The user\'s fixed clearance level',
      'The data owner\'s discretion alone',
      'The time of day of the request',
    ],
    correctIndex: 0,
    explanation: 'Topic 1 — access restriction: the model restricts access based on the user\'s previous accesses.',
  },
  {
    chapter: T1,
    question: 'Unlike models that use a static access control list, the Brewer and Nash model is:',
    options: ['Dynamic', 'Discretionary', 'Hierarchical', 'Role-based'],
    correctIndex: 0,
    explanation: 'Topic 1 — core principles: it dynamically adjusts access permissions in real time based on the user\'s activity.',
  },
  {
    chapter: T1,
    question: 'A consultant with no access history asks to open Client A\'s dataset. What happens?',
    options: [
      'Access is granted, since there is nothing to conflict with',
      'Access is denied until an administrator approves it',
      'Access is granted only to Client A\'s public reports',
      'Access is denied because Client A has competitors',
    ],
    correctIndex: 0,
    explanation: 'Topic 1 — methodology step 1 and example: the first access is granted because there is no previous activity to conflict with.',
  },
  {
    chapter: T1,
    question: 'Clients A and B are competitors in the same COI class. A consultant has read Client A\'s dataset and now requests Client B\'s. The result is:',
    options: [
      'Denied, because a competitor in that class was already accessed',
      'Granted, because each client has its own company dataset',
      'Granted, because the consultant already has an existing access history',
      'Denied, because a consultant may only ever open one dataset',
    ],
    correctIndex: 0,
    explanation: 'Topic 1 — example scenario: the conflict check denies Client B because Client A, in the same class, was already accessed.',
  },
  {
    chapter: T1,
    question: 'What does the audit/monitoring step of the methodology maintain?',
    options: [
      'A history of access attempts and grants',
      'A fixed list of each user\'s clearance levels',
      'Copies of every company\'s datasets',
      'The passwords of every consultant',
    ],
    correctIndex: 0,
    explanation: 'Topic 1 — methodology step 3: the system keeps a history of access attempts and grants, an audit trail for compliance.',
  },
  {
    chapter: T1,
    question: 'Which is listed in the notes as a challenge of implementing the model?',
    options: [
      'Defining and maintaining COI classes as markets change',
      'Training every user to choose stronger passwords each year',
      'Encrypting every company dataset held by the firm',
      'Replacing the firm\'s computers every few years',
    ],
    correctIndex: 0,
    explanation: 'Topic 1 — challenges: tracking access history, defining COI classes in changing environments, and performance overhead.',
  },
  {
    chapter: T1,
    question: 'Why can the model introduce performance overhead?',
    options: [
      'Every request is checked in real time against access history',
      'It encrypts each dataset again every time it is opened',
      'It requires all users to sign in twice for each request',
      'It copies every dataset to a backup server on each read',
    ],
    correctIndex: 0,
    explanation: 'Topic 1 — challenges and disadvantages: real-time decisions based on access history add overhead in large systems.',
  },
  {
    chapter: T1,
    question: 'Which is a disadvantage of the Brewer and Nash model?',
    options: [
      'Limited scope: it addresses conflicts of interest only',
      'It cannot make access decisions in real time at all',
      'It can only ever be used by military and government bodies',
      'It never keeps any record of what a user accessed',
    ],
    correctIndex: 0,
    explanation: 'Topic 1 — disadvantages: complex implementation, performance overhead, and limited scope.',
  },
  {
    chapter: T1,
    question: 'Which is an advantage of the Brewer and Nash model?',
    options: [
      'Flexibility across finance, law and consulting firms',
      'It needs no record of who accessed which dataset',
      'It protects data integrity better than any other model',
      'It sets each user\'s permissions once and never again',
    ],
    correctIndex: 0,
    explanation: 'Topic 1 — advantages: prevention of conflict of interest, real-time access control, and flexibility across industries.',
  },

  // ── Topic 2 · Explained further ──────────────────────────────────
  {
    chapter: T2,
    question: 'From smallest to largest, how does the model group data?',
    options: [
      'Objects → company datasets → COI classes',
      'COI classes → company datasets → objects',
      'Company datasets → objects → COI classes',
      'Objects → COI classes → company datasets',
    ],
    correctIndex: 0,
    explanation: 'Topic 2 — three levels of data: an object, then all objects about one company, then competing companies grouped together.',
  },
  {
    chapter: T2,
    question: 'What is sanitized information in the Brewer and Nash model?',
    options: [
      'Public data with sensitive details removed, open to anyone',
      'Data that only one named consultant may ever be allowed to read',
      'Data deleted after a project ends to bring the wall down',
      'Encrypted data that only administrators can ever decrypt',
    ],
    correctIndex: 0,
    explanation: 'Topic 2 — two more terms: sanitized data (e.g. annual reports) has sensitive details removed and cannot create a conflict.',
  },
  {
    chapter: T2,
    question: 'The read rule of the Brewer and Nash model is called the:',
    options: ['Simple security rule', '*-property', 'Strong tranquillity rule', 'Separation of duty rule'],
    correctIndex: 0,
    explanation: 'Topic 2 — Rule 1: the simple security rule is the read rule; the *-property is the write rule.',
  },
  {
    chapter: T2,
    question: 'The write rule of the Brewer and Nash model is called the:',
    options: ['*-property (star property)', 'Simple security rule', 'Discretionary security rule', 'Least privilege rule'],
    correctIndex: 0,
    explanation: 'Topic 2 — Rule 2: the *-property, said "star property", is the write rule.',
  },
  {
    chapter: T2,
    question: 'A consultant has read Bank A\'s data. May they read Oil X\'s data?',
    options: [
      'Yes, because Oil X is in a different COI class',
      'No, because they already hold a company dataset',
      'Only if Oil X\'s data has first been sanitized',
      'No, because each consultant may serve one client',
    ],
    correctIndex: 0,
    explanation: 'Topic 2 — Rule 1 and the worked example: an object in a COI class the subject has never accessed may be read.',
  },
  {
    chapter: T2,
    question: 'What problem does the *-property solve?',
    options: [
      'Indirect leaks of one company\'s data to a competitor',
      'Users forgetting which datasets they have already read',
      'Slow access checks in very large consulting firms',
      'Datasets being placed in the wrong COI class',
    ],
    correctIndex: 0,
    explanation: 'Topic 2 — why the write rule matters: it stops a user copying one company\'s secrets where a competitor\'s consultant could read them.',
  },
  {
    chapter: T2,
    question: 'Under the *-property, a subject may write to an object only if it may read that object and:',
    options: [
      'it cannot read unsanitized data from a different company dataset',
      'it has never read any sanitized or public information before',
      'the object belongs to a COI class with no other companies',
      'an administrator has approved the write in advance',
    ],
    correctIndex: 0,
    explanation: 'Topic 2 — Rule 2: write is allowed only if read is allowed and the subject cannot read any unsanitized object from a different company dataset.',
  },
  {
    chapter: T2,
    question: 'A consultant\'s history is Bank A and Oil X. They request Oil Y\'s dataset, a competitor of Oil X. The result is:',
    options: [
      'Denied, because Oil Y competes with Oil X',
      'Granted, because Oil Y is not a bank',
      'Granted, because Oil Y is a new company',
      'Denied, because they already accessed two classes',
    ],
    correctIndex: 0,
    explanation: 'Topic 2 — worked example step 5: Oil Y is in the same Oil class as Oil X, which the consultant has already accessed.',
  },
  {
    chapter: T2,
    question: 'After reading Bank A, a consultant requests Bank B\'s published annual report. The result is:',
    options: [
      'Granted, because sanitized public data is open to all',
      'Denied, because Bank B competes with Bank A',
      'Denied, because a bank\'s annual reports are part of its company dataset',
      'Granted, but only after Bank A\'s wall is removed',
    ],
    correctIndex: 0,
    explanation: 'Topic 2 — worked example step 6: sanitized (public) data is open to every subject.',
  },
  {
    chapter: T2,
    question: 'What is the main security goal of the Brewer and Nash model?',
    options: ['Confidentiality', 'Integrity', 'Availability', 'Non-repudiation'],
    correctIndex: 0,
    explanation: 'Topic 2 — at a glance: confidentiality, by stopping one person holding secrets from two competitors at once.',
  },
  {
    chapter: T2,
    question: 'Among the four classic models compared, which is the only one where permissions depend on the user\'s own access history?',
    options: ['Brewer and Nash', 'Bell-LaPadula', 'Biba', 'Clark-Wilson'],
    correctIndex: 0,
    explanation: 'Topic 2 — comparison: Bell-LaPadula and Biba use fixed levels, Clark-Wilson well-formed transactions; only Brewer and Nash is history-based.',
  },
  {
    chapter: T2,
    question: 'Which classic model protects integrity through well-formed transactions and separation of duties?',
    options: ['Clark-Wilson', 'Brewer and Nash', 'Bell-LaPadula', 'Chinese Wall'],
    correctIndex: 0,
    explanation: 'Topic 2 — comparison table: Clark-Wilson (1987) targets integrity with well-formed transactions and separation of duties.',
  },
  {
    chapter: T2,
    question: 'In the basic model, how long does a wall last once a user has picked a side?',
    options: [
      'It is permanent and does not expire',
      'It lasts only until the project ends',
      'It expires after one working day',
      'It lasts until the user signs out',
    ],
    correctIndex: 0,
    explanation: 'Topic 2 — worked example and disadvantages: in the basic model the wall is permanent; real systems may add time limits or overrides.',
  },
  {
    chapter: T2,
    question: 'Why is the "Chinese Wall" model given that name?',
    options: [
      'After the information barriers firms keep between teams',
      'After the first country in which the model was ever put to use',
      'After the firewall product that first implemented it',
      'After the wall diagram in Bell and LaPadula\'s paper',
    ],
    correctIndex: 0,
    explanation: 'Topic 2 — why "Chinese Wall": in finance, a Chinese wall is an information barrier inside a firm; the model turns that rule into a computer rule.',
  },
];
