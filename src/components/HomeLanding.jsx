import { ArrowRight, ChevronDown, Search, ShieldCheck } from 'lucide-react';
import { trackMeta } from '../data/trackMeta';
import { HOME_COURSES } from '../data/homeCourses';
import { SITE_FAQS } from '../data/siteFaqs';
import { SECURITY_SIGN_IN } from '../utils/learningEntry';
import AnyLink from './AnyLink';

// The signed-out home page: ONE page, rendered twice.
//
//   * Home.jsx renders it live, with react-router's <Link>.
//   * HomePreview renders it at build time into dist/index.html, with <a>.
//
// They used to be two different pages, which students met one after the other.
// Sharing one component keeps the crawler's copy and the student's copy from
// drifting apart again. So: no hooks, no context, no router here — the same
// rules as every *Preview. Links go through `LinkAs`, which is <a> by default
// and react-router's Link when Home passes it in; the search is a plain GET
// form, so it works before the JavaScript loads, and Home passes `onSearch` to
// keep it inside the app once it has.
//
// The page opens on the thing a student came to do — find a course — rather
// than on a question about who they are. Someone who is not a student has their
// own panel beside it, which names no level and no course code.

const LEVELS = [
  { level: 100, year: '1st year' },
  { level: 200, year: '2nd year' },
  { level: 300, year: '3rd year' },
  { level: 400, year: 'Final year' },
];

const ROOMS = trackMeta.security.moduleCount;

export default function HomeLanding({ LinkAs = 'a', signedOut = true, onSearch, children = null }) {
  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-8 sm:pt-14 pb-16">

      {/* No entrance animation: the static copy would play it, then the app
          would replace it and play it again, so the page blinked. */}
      <section className="grid grid-cols-1 lg:grid-cols-[1.7fr_1fr] gap-10 lg:gap-14">

        {/* ── UniUyo students: find a course ── */}
        <div>
          <h1 className="display-heading text-4xl sm:text-6xl text-ink">
            Find your course.<br />Start studying.
          </h1>
          {/* The one line that says what this is, in the words students search
              with; Google builds its snippet from the page's opening text. */}
          <p className="mt-4 text-base sm:text-lg text-coffee-700 max-w-xl leading-relaxed">
            Free lecture notes, course outlines and practice questions for University of Uyo
            (UniUyo) students.
          </p>

          <form action="/courses" method="get" role="search" onSubmit={onSearch} className="mt-6 max-w-xl">
            <label htmlFor="home-course-search" className="block text-sm font-semibold text-ink mb-2">
              Course code or title
            </label>
            <div className="flex gap-2">
              <input
                id="home-course-search"
                type="search"
                name="q"
                autoComplete="off"
                placeholder="e.g. GST 121"
                className="min-w-0 flex-1 rounded-md border border-coffee-400 bg-paper px-4 py-3 text-base text-ink placeholder:text-coffee-500 focus:border-ink"
              />
              <button type="submit" className="btn-primary shrink-0">
                <Search size={17} aria-hidden="true" /> Search
              </button>
            </div>
          </form>

          <nav aria-label="Courses by level" className="mt-6 max-w-xl">
            <p className="text-sm font-semibold text-ink mb-2">Or go to your level</p>
            <ul className="grid grid-cols-4 gap-2">
              {LEVELS.map(({ level, year }) => (
                <li key={level}>
                  <AnyLink
                    as={LinkAs}
                    to={`/courses#level-${level}`}
                    className="block rounded-md border border-coffee-200 bg-paper px-2 py-3 text-center hover:border-ink hover:bg-coffee-100 transition-colors"
                  >
                    <span className="block font-display text-xl sm:text-2xl font-bold text-ink">{level}L</span>
                    <span className="block text-xs text-coffee-700">{year}</span>
                  </AnyLink>
                </li>
              ))}
            </ul>
          </nav>

          {signedOut && (
            <p className="mt-6 text-sm text-coffee-700 max-w-xl leading-relaxed">
              Outlines are open to everyone.{' '}
              <AnyLink as={LinkAs} to="/signin" className="font-semibold text-ink underline underline-offset-4">
                Create a free account
              </AnyLink>{' '}
              for the full notes, quizzes and AI tutor.
            </p>
          )}
        </div>

        {/* ── Everyone else ── */}
        <section
          aria-labelledby="home-independent"
          className="self-start rounded-2xl bg-coffee-100 p-6 sm:p-8 lg:mt-2"
        >
          <ShieldCheck size={22} className="text-rust mb-4" aria-hidden="true" />
          <h2 id="home-independent" className="display-heading text-2xl sm:text-3xl text-ink">
            Not a UniUyo student?
          </h2>
          <p className="mt-3 text-coffee-700 leading-relaxed">
            Learn cybersecurity or coding on your own, in your browser: {ROOMS} security rooms with
            a flag to capture in each, and Java, Python and C from the first line.
          </p>
          <AnyLink as={LinkAs} to="/cybersecurity" className="btn-primary mt-6 text-sm">
            Try a security exercise <ArrowRight size={15} aria-hidden="true" />
          </AnyLink>
          {/* Its own sign-up link: ?learn=cybersecurity is what lands a
              non-student on the security track instead of the course hub. */}
          {signedOut && (
            <AnyLink
              as={LinkAs}
              to={SECURITY_SIGN_IN}
              className="mt-4 block text-sm font-semibold text-ink underline underline-offset-4"
            >
              Create a free learner account
            </AnyLink>
          )}
        </section>
      </section>

      {children}

      {/* ── Real courses, one tap away ── */}
      <section className="mt-16 sm:mt-20" aria-labelledby="home-ready">
        <h2 id="home-ready" className="display-heading text-2xl sm:text-3xl text-ink">Ready to study now</h2>
        <p className="mt-2 text-coffee-700">These have lecture notes and practice questions.</p>
        <ul className="mt-5 grid grid-cols-1 md:grid-cols-2 gap-x-10 border-t border-coffee-200">
          {HOME_COURSES.map(({ slug, code, title, topics, questions }) => (
            <li key={slug} className="border-b border-coffee-200">
              <AnyLink as={LinkAs} to={`/courses/${slug}`} className="group flex items-center gap-4 py-4">
                <span className="w-[4.5rem] shrink-0 font-mono text-sm font-semibold text-rust">{code}</span>
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold text-ink group-hover:underline underline-offset-4">{title}</span>
                  <span className="block text-sm text-coffee-700">{topics} note topics, {questions} questions</span>
                </span>
                <ArrowRight size={16} className="shrink-0 text-coffee-500 group-hover:text-ink transition-colors" aria-hidden="true" />
              </AnyLink>
            </li>
          ))}
        </ul>
        <AnyLink as={LinkAs} to="/courses" className="mt-5 inline-block text-sm font-semibold text-ink underline underline-offset-4">
          See all courses
        </AnyLink>
      </section>

      {/* ── Free ── The fair-use line is part of the claim: api/_lib/plan.js
          still caps AI requests and code runs per student per day. */}
      <section className="mt-16 sm:mt-20 rounded-2xl bg-ink text-cream p-6 sm:p-10 grid grid-cols-1 md:grid-cols-[auto_1fr] gap-4 md:gap-12 md:items-center" aria-labelledby="home-free">
        <h2 id="home-free" className="display-heading text-3xl sm:text-4xl">All of it is free.</h2>
        <p className="leading-relaxed max-w-2xl">
          Every note, quiz, exam question, security room and coding track. There is no paid plan
          and we never ask for a card. AI help and code runs have a daily limit per student, so
          that there is enough for everyone.
        </p>
      </section>

      {/* These answers are also the FAQPage JSON-LD on "/", so they are all in
          the page for everyone, in both copies. Each folds behind its question:
          written out, they were six phone screens of text. The first answer is
          the sentence an answer engine lifts for "what is Areté"; the fourth
          says Areté is not the university's official platform. */}
      <section className="mt-16 sm:mt-20 max-w-3xl" aria-labelledby="home-faq">
        <h2 id="home-faq" className="display-heading text-2xl sm:text-3xl text-ink mb-5">Questions students ask</h2>
        <div className="border-t border-coffee-200">
          {SITE_FAQS.map(({ q, a }) => (
            <details key={q} className="group border-b border-coffee-200">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-4 font-semibold text-ink [&::-webkit-details-marker]:hidden">
                <span>{q}</span>
                <ChevronDown size={17} className="shrink-0 text-coffee-600 transition-transform group-open:rotate-180" aria-hidden="true" />
              </summary>
              <p className="pb-5 text-coffee-700 leading-relaxed">{a}</p>
            </details>
          ))}
        </div>
        <p className="mt-6 flex flex-wrap gap-x-6 gap-y-2 text-sm text-coffee-700">
          <AnyLink as={LinkAs} to="/about" className="underline underline-offset-4 hover:text-ink">Who builds Areté</AnyLink>
          <AnyLink as={LinkAs} to="/install" className="underline underline-offset-4 hover:text-ink">Set up Java, Python and C</AnyLink>
        </p>
      </section>
    </div>
  );
}
