import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Loader2, Lock } from 'lucide-react';
import { useLecturer } from '../components/useLecturer';
import ClassNoteReview from '../components/ClassNoteReview';
import { getDepartment } from '../data/departments';

/**
 * /aide — an academic aide's console for their own class's notes. Uploads made
 * on a course page carry the aide badge and land in the review queue here; the
 * aide fixes their text and publishes them as class notes, then edits,
 * withdraws or reopens them.
 *
 * The gate here only decides what the UI shows. The database scopes every
 * read and write to the aide's department + level for the current academic
 * session (can_curate_class_notes(), migration 20261203050000), and the admin
 * sees and can undo everything an aide publishes.
 */
export default function AcademicAide() {
  const { status, aideScope, aideError } = useLecturer();

  if (status === 'loading') {
    return <Centered><Loader2 className="h-5 w-5 animate-spin text-coffee-500" /></Centered>;
  }
  if (status === 'error' || aideError) {
    return <Centered><p className="text-coffee-700">Could not check your access. Please reload the page.</p></Centered>;
  }
  if (!aideScope) {
    return (
      <Centered>
        <Lock className="mb-3 h-6 w-6 text-coffee-400" />
        <h1 className="display-heading mb-2 text-2xl text-ink">Academic aides only</h1>
        <p className="text-coffee-700">This page is for a class&apos;s academic aide to publish its notes.</p>
      </Centered>
    );
  }
  if (aideScope.active === false) {
    return (
      <Centered>
        <p className="text-coffee-700">
          Your academic aide term for {aideScope.academic_session} has ended. Ask the admin to renew it. The notes you
          published stay up.
        </p>
      </Centered>
    );
  }

  const department = getDepartment(aideScope.department);
  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
      <header className="mb-8">
        <p className="mb-2 font-mono text-xs uppercase tracking-widest text-coffee-500">Academic aide</p>
        <h1 className="display-heading text-3xl text-ink sm:text-4xl">{department.name} · {aideScope.level}</h1>
        <p className="mt-2 text-coffee-700">
          Share photos or a file of a lecture on one of your class&apos;s course pages, under <em>About this
          course</em>. Its text is read automatically (except in a scanned PDF, so share photos of those pages) and waits below, where you correct it and publish it as class
          notes. Students see that the class shared them and an aide checked them, not that a lecturer did. The admin
          can review and undo anything published here.
        </p>
      </header>

      <ClassCourses department={aideScope.department} level={aideScope.level} />
      <ClassNoteReview />
    </div>
  );
}

// The aide's class's courses, as links to where uploads are made. Read from the
// department's own catalogue chunk, the same one its course pages use.
function ClassCourses({ department, level }) {
  const [state, setState] = useState({ status: 'loading', courses: [] });
  const levelNumber = Number.parseInt(level, 10);

  useEffect(() => {
    let active = true;
    getDepartment(department).loadCatalogue()
      .then((catalogue) => {
        if (active) setState({ status: 'ready', courses: catalogue.getCoursesByLevel(levelNumber) });
      })
      .catch(() => { if (active) setState({ status: 'error', courses: [] }); });
    return () => { active = false; };
  }, [department, levelNumber]);

  return (
    <section aria-labelledby="aide-courses-heading" className="rounded-2xl border border-coffee-200 bg-cream p-5 sm:p-6">
      <h2 id="aide-courses-heading" className="font-display text-xl font-bold text-ink">Your class&apos;s courses</h2>
      {state.status === 'loading' && <Loader2 className="mt-3 h-5 w-5 animate-spin text-coffee-500" />}
      {state.status === 'error' && <p role="status" className="mt-2 text-sm text-rust">Could not load the course list. Please reload.</p>}
      {state.status === 'ready' && (state.courses.length === 0
        ? <p className="mt-2 text-sm text-coffee-700">No courses are listed for this level yet.</p>
        : <ul className="mt-3 flex flex-wrap gap-2">
          {state.courses.map((c) => (
            <li key={c.slug}>
              <Link to={`/courses/${c.slug}`} title={c.title}
                className="inline-block rounded-full border border-coffee-300 bg-paper px-3 py-1 text-xs font-medium text-ink hover:border-ink">
                {c.code}
              </Link>
            </li>
          ))}
        </ul>)}
    </section>
  );
}

function Centered({ children }) {
  return (
    <div className="mx-auto flex max-w-2xl flex-col items-center px-6 py-24 text-center">
      {children}
    </div>
  );
}
