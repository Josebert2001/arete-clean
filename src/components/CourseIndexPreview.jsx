import { Search } from 'lucide-react';
import { noteTopicCount } from '../data/lectureNotes/index.js';

// The public course index — every course Areté covers, grouped by level, as
// plain links. Its job is link equity: without a crawlable hub page, the
// prerendered course pages are reachable only through the sitemap, which
// Google treats as a hint rather than a structure.
//
// Same constraints as CoursePreview: no hooks, no router, no browser. Rendered
// by the SPA for signed-out visitors and by scripts/prerender.mjs at build.
// CoursePublic owns the search: it passes the text, a change handler and the
// matching groups. The static copy gets none of those and shows every course.

const LEVEL_LABELS = {
  100: 'First Year',
  200: 'Second Year',
  300: 'Third Year',
  400: 'Final Year',
};

export default function CourseIndexPreview({ groups = [], total, query = '', onQueryChange }) {
  const shown = groups.reduce((n, g) => n + g.courses.length, 0);
  const all = total ?? shown;
  const searching = query.trim() !== '';

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8 sm:py-12">
      <header className="mb-8">
        <h1 className="display-heading text-3xl sm:text-4xl text-ink mb-3">
          University of Uyo course outlines
        </h1>
        <p className="text-coffee-800 leading-relaxed max-w-2xl">
          {all} courses with their outline, textbooks and study tips. The GST, MTH, PHY, STA, COS,
          CSC, ENT and INS foundation courses are taken across the university&rsquo;s programmes.
          Cybersecurity and Data Science have their full catalogues; more departments follow.
        </p>

        <form
          action="/courses"
          method="get"
          role="search"
          onSubmit={onQueryChange ? (event) => event.preventDefault() : undefined}
          className="relative mt-6 max-w-xl"
        >
          <label htmlFor="course-index-search" className="block text-sm font-semibold text-ink mb-2">
            Course code or title
          </label>
          <Search size={17} className="absolute left-3.5 bottom-3.5 text-coffee-600" aria-hidden="true" />
          <input
            id="course-index-search"
            type="search"
            name="q"
            autoComplete="off"
            placeholder="e.g. GST 121 or calculus"
            {...(onQueryChange ? { value: query, onChange: (event) => onQueryChange(event.target.value) } : {})}
            className="w-full rounded-md border border-coffee-400 bg-paper py-3 pl-11 pr-4 text-base text-ink placeholder:text-coffee-500 focus:border-ink"
          />
        </form>

        <div aria-live="polite">
          {searching && (
            <p className="mt-4 text-sm text-coffee-700">
              {shown === 0
                ? `No course matches “${query.trim()}”. Try the code on its own, or one word from the title.`
                : `${shown} ${shown === 1 ? 'course matches' : 'courses match'} “${query.trim()}”.`}
            </p>
          )}
        </div>

        {!searching && (
          <nav aria-label="Jump to a level" className="mt-5 flex flex-wrap gap-2">
            {groups.map((group) => (
              <a
                key={group.level}
                href={`#level-${group.level}`}
                className="rounded-md border border-coffee-200 bg-paper px-4 py-2 text-sm font-semibold text-ink hover:border-ink hover:bg-coffee-100 transition-colors"
              >
                {group.level}L
              </a>
            ))}
          </nav>
        )}

        <p className="mt-5 text-sm text-coffee-700">
          Full notes, quizzes and the AI tutor need an account, which is free.{' '}
          <a href="/signin" className="font-semibold text-ink underline underline-offset-4">Sign in to study</a>
        </p>
      </header>

      {/* id, not a ?level= query: the level breadcrumb on every course page
          points here, and a fragment resolves inside the bytes that were
          actually sent — a query string promises a filtered page the static
          file cannot produce. */}
      {groups.map((group) => (
        <section key={group.level} id={`level-${group.level}`} className="mb-10 scroll-mt-24">
          <div className="flex flex-wrap items-baseline gap-x-3 mb-3">
            <h2 className="display-heading text-2xl text-ink">
              {group.level} Level
            </h2>
            <span className="text-sm text-coffee-700">
              {LEVEL_LABELS[group.level]}, {group.courses.length} {group.courses.length === 1 ? 'course' : 'courses'}
            </span>
          </div>
          <ul className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 border-t border-coffee-200">
            {group.courses.map((course) => (
              <li key={course.slug} className="border-b border-coffee-200">
                <a
                  href={`/courses/${course.slug}`}
                  className="group flex gap-3 py-3 text-sm text-ink"
                >
                  <span className="font-mono text-xs text-rust pt-0.5 w-24 shrink-0">
                    {course.code}
                  </span>
                  <span className="min-w-0">
                    <span className="group-hover:underline underline-offset-4">{course.title}</span>
                    {noteTopicCount(course) > 0 && (
                      <span className="ml-2 whitespace-nowrap text-xs font-semibold text-moss">Notes</span>
                    )}
                  </span>
                </a>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
