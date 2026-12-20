import { ArrowRight, GraduationCap, ShieldCheck, LogIn } from 'lucide-react';
import { trackMeta } from '../data/trackMeta';
import { SITE_FAQS } from '../data/siteFaqs';
import { SECURITY_SIGN_IN } from '../utils/learningEntry';
import AnyLink from './AnyLink';

// The signed-out home page: ONE page, rendered twice.
//
//   * Home.jsx renders it live, with react-router's <Link>.
//   * HomePreview renders it at build time into dist/index.html, with <a>.
//
// They used to be two different pages. A visitor arriving from Google (and
// anyone on a slow connection, for the seconds before the JavaScript loads) saw
// a long text-only page with no navigation bar, which then turned into the
// two-door page below, and a signed-in student then got their dashboard: three
// "home pages". Sharing one component is what keeps the crawler's copy and the
// student's copy from drifting apart again.
//
// So: no hooks, no context, no router here — the same rules as every *Preview.
// Links go through `LinkAs`, which is <a> by default and react-router's Link
// when Home passes it in.

// The two doors. Each says who it is for in its own words, so nobody has to
// decode the other audience's vocabulary (levels, SIWES, capture-the-flag).
const HOME_DOORS = [
  {
    key: 'student',
    icon: GraduationCap,
    eyebrow: 'University of Uyo',
    title: "I'm a UniUyo student",
    body: 'Your courses, 100L to 400L, with what you need for the exam.',
    points: [
      'Outlines, textbooks and study tips for every course on Areté',
      'Lecture notes and practice questions for a growing set of courses',
      'Java, Python and C tracks for your programming courses',
    ],
    to: '/courses',
    cta: 'Find my courses',
    signIn: '/signin',
  },
  {
    key: 'independent',
    icon: ShieldCheck,
    eyebrow: 'Learning on my own',
    title: "I'm learning cybersecurity or coding",
    body: 'No university needed. Start in your browser, at your own pace.',
    points: [
      `${trackMeta.security.moduleCount} hands-on security rooms, each ending in a flag to capture`,
      'Guided Java, Python and C paths with code you run in the browser',
      'An AI tutor that gives hints, not just answers',
    ],
    to: '/cybersecurity',
    cta: 'Try a free exercise',
    signIn: SECURITY_SIGN_IN,
  },
];

export default function HomeLanding({ LinkAs = 'a', signedOut = true, children = null }) {
  return (
    <div className="max-w-5xl mx-auto px-6 pt-16 pb-20">

      {/* ── ONE QUESTION ──────────────────────────────────────────────
          Two audiences arrive here: University of Uyo students, and people
          learning cybersecurity or coding on their own. Everything else sits
          behind the answer, or below the fold. */}
      <section className="animate-fade-up text-center">
        <div className="flex items-end justify-center gap-3 mb-4">
          <h1 className="display-heading text-5xl sm:text-7xl text-ink tracking-tight">Areté</h1>
          <span className="font-display text-lg text-coffee-600 italic hidden sm:inline mb-2">ἀρετή</span>
        </div>
        <p className="display-heading text-2xl sm:text-3xl text-coffee-700 leading-snug mb-2">
          Learn it properly, one step at a time.
        </p>
        {/* The one line that says what this is, in the words students search
            with. Without it the first screen named neither "UniUyo" nor
            "lecture notes", and the snippet Google builds from the page's
            opening text had nothing to match. */}
        <p className="text-base text-coffee-700 max-w-2xl mx-auto">
          Free lecture notes, course outlines and practice questions for University of Uyo
          (UniUyo) students, plus cybersecurity and coding you can learn on your own.
        </p>
        {/* Account links come before the doors. On a phone the doors start
            below the first screen, so with these lower down a visitor saw no
            way to sign up or sign in at all. */}
        {signedOut && (
          <div className="mt-6 flex flex-wrap items-center justify-center gap-x-5 gap-y-3">
            {/* Sign-up depends on the door: a non-student's goes through
                ?learn=cybersecurity so the sign-in return lands on the security
                track. So this button does not sign anyone up itself; it takes
                the visitor down to the two doors, each with its own sign-up.
                A plain fragment link, which works the same with or without the
                router. */}
            <a href="#home-doors" className="btn-primary text-sm inline-flex items-center gap-1.5">
              Create a free account <ArrowRight size={14} />
            </a>
            <AnyLink as={LinkAs} to="/signin" className="inline-flex items-center gap-1 text-sm font-medium text-ink underline underline-offset-4">
              <LogIn size={13} aria-hidden="true" /> Sign in
            </AnyLink>
          </div>
        )}
        <p className="text-base text-coffee-600 mt-6">Which describes you?</p>
      </section>

      <section id="home-doors" className="mt-10 scroll-mt-24 grid grid-cols-1 md:grid-cols-2 gap-4 animate-fade-up" style={{ animationDelay: '100ms' }}>
        {HOME_DOORS.map(({ key, icon: Icon, eyebrow, title, body, points, to, cta, signIn }) => (
          <div key={key} className="flex flex-col rounded-2xl border border-coffee-200 bg-paper p-6 sm:p-8">
            <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-widest text-coffee-600 mb-4">
              <Icon size={14} /> {eyebrow}
            </div>
            <h2 className="display-heading text-2xl sm:text-3xl text-ink mb-3">{title}</h2>
            <p className="text-coffee-700 leading-relaxed mb-4">{body}</p>
            <ul className="space-y-1.5 text-sm text-coffee-700 mb-8">
              {points.map(point => (
                <li key={point} className="flex gap-2">
                  <ArrowRight size={14} className="mt-0.5 shrink-0 text-ember-500" />
                  <span>{point}</span>
                </li>
              ))}
            </ul>
            <div className="mt-auto flex flex-wrap items-center gap-x-4 gap-y-2">
              <AnyLink as={LinkAs} to={to} className="btn-primary text-sm inline-flex items-center gap-1.5">
                {cta} <ArrowRight size={14} />
              </AnyLink>
              {signedOut && (
                <AnyLink as={LinkAs} to={signIn} className="text-sm font-medium text-coffee-700 underline underline-offset-4 hover:text-ink">
                  Create a free account
                </AnyLink>
              )}
            </div>
          </div>
        ))}
      </section>

      {children}

      {/* Below the fold, on the live page and the crawler's copy alike. These
          answers are also the FAQPage JSON-LD on "/", and Google treats FAQ
          markup whose answers are not on the page as a violation — so they are
          rendered, in full, for everyone. The first answer is the definitional
          sentence an answer engine lifts for "what is Areté"; the fourth says
          Areté is not the university's official platform. */}
      <section className="mt-20 border-t border-coffee-200 pt-12" aria-labelledby="home-faq">
        <h2 id="home-faq" className="display-heading text-2xl text-ink mb-6">Questions students ask</h2>
        <dl className="grid grid-cols-1 md:grid-cols-2 gap-x-10 gap-y-6">
          {SITE_FAQS.map(({ q, a }) => (
            <div key={q}>
              <dt className="font-semibold text-ink mb-1.5">{q}</dt>
              <dd className="text-sm text-coffee-700 leading-relaxed">{a}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-8 text-sm text-coffee-700">
          <AnyLink as={LinkAs} to="/courses" className="underline underline-offset-4 hover:text-ink">All course outlines</AnyLink>
          <span className="mx-2 opacity-50" aria-hidden="true">·</span>
          <AnyLink as={LinkAs} to="/about" className="underline underline-offset-4 hover:text-ink">Who builds Areté</AnyLink>
          <span className="mx-2 opacity-50" aria-hidden="true">·</span>
          <AnyLink as={LinkAs} to="/install" className="underline underline-offset-4 hover:text-ink">Set up Java, Python and C</AnyLink>
        </p>
      </section>
    </div>
  );
}
