import { INSTITUTION, SITE_URL } from './siteMeta.js';
import { trackMeta } from './trackMeta.js';

// Its own module, not part of publicCatalogue.js, because the live home page
// renders these too (see HomeLanding) and publicCatalogue pulls the department
// and note registries in with it. publicCatalogue re-exports SITE_FAQS, so the
// FAQPage JSON-LD and the rendered list stay one array.
//
// The site-level questions, for the home page. Deliberately the questions a
// student actually asks a chatbot — "is there a site with UniUyo course notes",
// "is it free" — rather than the ones a brochure answers.
export const SITE_FAQS = [
  {
    q: 'What is Areté?',
    a:
      `Areté is a free web app for ${INSTITUTION} undergraduates in Akwa Ibom State, Nigeria — ` +
      `for students in every department, not one. It carries the outline, recommended textbooks ` +
      `and study tips for the foundation courses taken across the university's programmes and ` +
      `for the full Cybersecurity and Data Science catalogues, 100 Level to Final Year, with ` +
      `transcribed lecture notes and past-paper practice for a growing set of those courses, ` +
      `interactive Java, Python and C tracks, a hands-on capture-the-flag security track, and an ` +
      `AI tutor that has read the curriculum.`,
  },
  {
    q: `Which ${INSTITUTION} departments does Areté cover?`,
    a:
      `All of them, at the foundation level. The GST, MTH, PHY, STA, COS, CSC, ENT and INS ` +
      `courses that undergraduate programmes across the university pass through are on Areté ` +
      `for every student, whatever their department — with the same outlines, textbooks, ` +
      `lecture notes and practice as anyone else. On top of that, ` +
      `Cybersecurity and Data Science have their full departmental catalogues authored. If your ` +
      `department is not one of those two, you sign up in foundation mode, keep all four ` +
      `programming tracks, and tell Areté your department — that is the signal used to decide ` +
      `which catalogue is written next, and your progress carries over when it is.`,
  },
  {
    q: `Is Areté only for Cybersecurity students?`,
    a:
      `No. Areté is built for the whole ${INSTITUTION}. Its two fully authored catalogues are ` +
      `Cybersecurity and Data Science, but the foundation courses taken across programmes — ` +
      `Communication in English (GST 111), Elementary Mathematics (MTH 111/121), General ` +
      `Physics (PHY 111/121), Descriptive Statistics (STA 111), Entrepreneurship (ENT 221) and ` +
      `the rest — are covered for students in every department, and the Java, Python, C and ` +
      `security tracks are open to everyone.`,
  },
  // Asked verbatim by students, and the single most useful thing an answer
  // engine can be told about Areté: what it is NOT. An engine with no
  // disambiguation either guesses — and "unofficial study site" guessed wrong
  // as "the university's LMS" is a claim Areté has no right to — or declines to
  // mention it at all. Saying it plainly is both the honest answer and the one
  // that gets quoted.
  {
    q: `Is Areté the official ${INSTITUTION} learning platform?`,
    a:
      `No. Areté is an independent study companion built by ${INSTITUTION} students, and is not ` +
      `affiliated with or endorsed by the university. The university runs its own official ` +
      `systems for registration, results and lecturer-delivered course material; Areté sits ` +
      `beside them with course outlines, transcribed lecture notes, past-paper practice and an ` +
      `AI tutor. Use both — they answer different questions.`,
  },
  {
    q: 'Who built Areté, and where do the notes come from?',
    a:
      `Areté is built by Josebert (software and hardware) and Barry (academic), students in the ` +
      `Cybersecurity department at the ${INSTITUTION}. Course outlines, units and semesters ` +
      `follow the university's own curriculum; the lecture notes are transcribed from lecturers' ` +
      `workbooks and handouts rather than paraphrased, and where a handout conflicts with the ` +
      `standard definition the notes teach the standard one and name the conflict. More at ` +
      `${SITE_URL}/about.`,
  },
  {
    q: 'Is Areté free?',
    a:
      `Yes, all of it. Course outlines, lecture notes, flashcards, quizzes, exam practice, the ` +
      `coding tracks, every security room and the AI tutor are free, and there is no paid plan. ` +
      `AI help and code runs have a daily fair-use limit per student, because everyone shares ` +
      `them. Sign in with Google or a one-time email link; there is no password.`,
  },
  {
    q: 'Do I need an account to read a course outline?',
    a:
      `No. Every course outline, its recommended textbooks and its study tips are public at ` +
      `${SITE_URL}/courses. An account is only needed for the lecture notes, the question banks, ` +
      `the AI tutor and progress tracking.`,
  },
  {
    q: 'What programming languages does Areté teach?',
    a:
      `Java (13 modules, matching the COS 221 NetBeans labs), Python (12 modules), ` +
      `and C (12 modules) — each with theory, annotated code, an in-browser playground, quizzes ` +
      `and a mini project. An ${trackMeta.security.moduleCount}-room security track teaches capture-the-flag skills: the CIA ` +
      `triad, cryptography, SQL injection, the Linux command line, digital forensics and network ` +
      `defence.`,
  },
];
