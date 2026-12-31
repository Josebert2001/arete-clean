import { useEffect, useState } from 'react';
import { useLocation, useParams, useSearchParams } from 'react-router-dom';
import CoursePreview from '../components/CoursePreview';
import CourseIndexPreview from '../components/CourseIndexPreview';
import {
  loadPublicCourses,
  courseTitle,
  courseDescription,
  indexTitle,
  indexDescription,
  groupByLevel,
} from '../data/publicCatalogue';
import { loadPublicNotes } from '../data/publicNotes';
import { usePageMeta } from '../utils/usePageTitle';
import { courseMatches } from '../utils/courseSearch';

// What a signed-out visitor sees at /courses and /courses/:slug. The same two
// components are rendered into static HTML at build time by
// scripts/prerender.mjs, so this page's job on the client is only to reproduce
// what the crawler already got — which is why it must not diverge from the
// prerendered output.
//
// Resolves against every authored catalogue rather than through useCatalogue:
// that hook keys off the signed-in student's profile department, and there is
// no profile here. A Data Science-only course would 404 for a visitor who has
// never signed in — exactly the visitor this page exists for.

export default function CoursePublic() {
  const { slug } = useParams();
  const [entries, setEntries] = useState(null);
  const [failed, setFailed] = useState(false);
  const { hash } = useLocation();
  const [searchParams] = useSearchParams();
  // ?q= is how the home page's search box arrives here.
  const [query, setQuery] = useState(() => searchParams.get('q') ?? '');

  useEffect(() => {
    let active = true;
    loadPublicCourses()
      .then((list) => { if (active) setEntries(list); })
      // A failed dynamic import (stale chunk after a deploy, offline) must not
      // leave the page on its skeleton forever.
      .catch(() => { if (active) setFailed(true); });
    return () => { active = false; };
  }, []);

  const entry = slug && entries ? entries.find((e) => e.course.slug === slug) : null;

  // The public note slice, fetched after the course resolves. The prerendered
  // file already has it in its bytes; this reproduces it once React takes over,
  // and for a client-side navigation that never touched the static file.
  //
  // Deliberately a second, later load rather than part of the first: the note
  // chunk is the heaviest thing on the page (ENT 221 alone is ~583 kB) and the
  // outline, textbooks and FAQ should not wait behind it. A failure here leaves
  // `notes` null, which renders the page exactly as a course with no notes —
  // the same graceful degradation the rest of the app uses.
  // Stored with the slug it belongs to, and read back only on a match. Holding
  // a bare `notes` would need a synchronous reset in the effect, and until that
  // reset landed a client-side navigation from one noted course to another
  // would render the previous course's glossary under the new course's title.
  const [noteState, setNoteState] = useState({ slug: null, notes: null });
  useEffect(() => {
    if (!entry) return undefined;
    let active = true;
    const { slug: forSlug } = entry.course;
    loadPublicNotes(entry.course)
      .then((n) => { if (active) setNoteState({ slug: forSlug, notes: n }); })
      .catch(() => { if (active) setNoteState({ slug: forSlug, notes: null }); });
    return () => { active = false; };
  }, [entry]);
  const notes = entry && noteState.slug === entry.course.slug ? noteState.notes : null;

  // The home page's level links are fragments (/courses#level-200). The browser
  // resolves one only on a full page load, and the list is not there yet then.
  useEffect(() => {
    if (slug || !entries || !/^#level-\d+$/.test(hash)) return;
    document.getElementById(hash.slice(1))?.scrollIntoView();
  }, [slug, entries, hash]);

  // Must match what scripts/prerender.mjs baked into this page's head, or the
  // crawl and the render pass disagree about the title. Both read the strings
  // from publicCatalogue.js for that reason.
  usePageMeta(
    slug ? (entry ? courseTitle(entry.course) : null) : indexTitle(),
    slug ? (entry ? courseDescription(entry.course) : undefined) : indexDescription(entries?.length ?? 0),
    slug ? `/courses/${slug}` : '/courses',
  );

  if (failed) {
    return (
      <div className="max-w-3xl mx-auto px-6 py-24 text-center">
        <p className="text-coffee-800 mb-6">Course data could not be loaded.</p>
        <button onClick={() => window.location.reload()} className="btn-primary text-sm">
          Reload page
        </button>
      </div>
    );
  }

  if (!entries) return <PreviewSkeleton />;

  if (slug) {
    if (!entry) return <CourseNotFound />;
    const siblings = entries
      .filter((e) => e.course.level === entry.course.level)
      .map((e) => e.course);
    return (
      <CoursePreview
        course={entry.course}
        department={entry.department}
        siblings={siblings}
        notes={notes}
      />
    );
  }

  return (
    <CourseIndexPreview
      groups={groupByLevel(entries.filter((e) => courseMatches(e.course, query)))}
      total={entries.length}
      query={query}
      onQueryChange={setQuery}
    />
  );
}

function CourseNotFound() {
  return (
    <div className="max-w-3xl mx-auto px-6 py-24 text-center">
      <p className="text-xs font-mono uppercase tracking-widest text-coffee-500 mb-3">404</p>
      <h1 className="display-heading text-3xl text-ink mb-3">Course not found</h1>
      <p className="text-coffee-700 mb-8">
        No course on Areté uses that code. Browse the full outline instead.
      </p>
      <a href="/courses" className="btn-primary text-sm">All courses</a>
    </div>
  );
}

function PreviewSkeleton() {
  return (
    <div className="max-w-3xl mx-auto px-6 py-12 animate-pulse" role="status" aria-label="Loading course">
      <div className="h-4 w-40 bg-coffee-100 rounded mb-6" />
      <div className="h-10 w-2/3 bg-coffee-100 rounded mb-4" />
      <div className="h-4 w-full bg-coffee-100 rounded mb-2" />
      <div className="h-4 w-5/6 bg-coffee-100 rounded mb-10" />
      <div className="h-40 bg-coffee-100 rounded-xl" />
      <span className="sr-only">Loading…</span>
    </div>
  );
}
