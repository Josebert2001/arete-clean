import { useState, useMemo, useRef } from 'react';
import { useParams, Link } from 'react-router-dom';
import { ArrowLeft, ArrowRight, BookOpen, ExternalLink, Search, Lightbulb, CheckCircle2, Sparkles, FileText, GraduationCap, PenLine, Terminal } from 'lucide-react';
import { useCatalogue } from '../data/useCatalogue';
import { materialsDepartmentFor } from '../data/departments';
import LectureNotes from '../components/LectureNotes';
import { explainedKeyFor } from '../data/lectureNotes/explained';
import CodeWalkthrough from '../components/CodeWalkthrough';
import { useExplanations } from '../components/useExplanations';
import { useApiAvailability } from '../utils/apiClient';
import { topicsWithCode } from '../utils/explainCode';
import { useLectureNotes } from '../components/useLectureNotes';
import { noteTopicCount } from '../data/lectureNotes/index.js';
import { useReadingProgress } from '../components/useReadingProgress';
import { quizCount, examPrepCount, practiceCountForTopic } from '../data/lectureNotes/banks.js';
import { useCourseBank } from '../components/useCourseBank';
import CourseQuiz from '../components/CourseQuiz';
import CourseExamPrep from '../components/CourseExamPrep';
import CourseMaterials from '../components/CourseMaterials';
import ClassNotes from '../components/ClassNotes';
import CourseAIChat from '../components/CourseAIChat';
import SaveOfflineButton from '../components/SaveOfflineButton';
import NoNotesYet from '../components/NoNotesYet';
import ExplainSelection from '../components/ExplainSelection';
import Breadcrumbs from '../components/Breadcrumbs';
import { usePageTitle } from '../utils/usePageTitle';

// Last tab viewed per course, so returning to a course you had open — after
// switching tabs, minimizing, or a background reload — lands you back where
// you were instead of always resetting to Study Resources.
const TAB_STORAGE_KEY = 'arete-course-tab';

function getStoredTabMap() {
  try {
    return JSON.parse(localStorage.getItem(TAB_STORAGE_KEY)) || {};
  } catch {
    return {};
  }
}

function getStoredTab(slug, course) {
  const stored = getStoredTabMap()[slug];
  const hasNotes = noteTopicCount(course) > 0;
  const hasQuiz = quizCount(course) > 0;
  const hasExamPrep = examPrepCount(course) > 0;
  if (stored === 'notes' && hasNotes) return 'notes';
  // Whether this course actually has listings is only knowable once the notes
  // chunk has loaded, so hasNotes is the closest test available here. The tab
  // body handles the loading window itself.
  if (stored === 'walkthrough' && hasNotes) return 'walkthrough';
  if (stored === 'quiz' && hasQuiz) return 'quiz';
  if (stored === 'exam' && hasExamPrep) return 'exam';
  if (stored === 'materials') return 'materials';
  if (stored === 'resources') return 'resources';
  // Nothing remembered: a course with lecture notes opens on them — that is
  // what a student came to study. The outline is one tap away.
  return hasNotes ? 'notes' : 'resources';
}

// Three top-level tabs over the six views a course can have. A student opens a
// course to learn it, to practise for the paper, or to find its resources — six
// tabs split those three jobs by how the code is organised instead. The views
// keep their old keys, so a tab remembered under the six-tab layout (and
// CodeWalkthrough's jump to the exam questions) still lands in the right place.
const VIEW_GROUP = {
  notes: 'learn',
  walkthrough: 'learn',
  quiz: 'practice',
  exam: 'practice',
  resources: 'about',
  materials: 'about',
};

function setStoredTab(slug, tab) {
  try {
    const map = getStoredTabMap();
    map[slug] = tab;
    localStorage.setItem(TAB_STORAGE_KEY, JSON.stringify(map));
  } catch { /* private mode — tab just resets next visit */ }
}

const subjectStyles = {
  cs:    { codeBg: 'bg-ink',        codeText: 'text-cream' },
  cyb:   { codeBg: 'bg-rust',       codeText: 'text-cream' },
  math:  { codeBg: 'bg-moss',       codeText: 'text-cream' },
  stats: { codeBg: 'bg-ember-500',  codeText: 'text-cream' },
  // Kept in step with the same map in Courses.jsx — see the note there on why
  // Data Science shares the statistics colour.
  dts:   { codeBg: 'bg-ember-500',  codeText: 'text-cream' },
  gst:   { codeBg: 'bg-coffee-700', codeText: 'text-cream' },
  phy:   { codeBg: 'bg-moss',       codeText: 'text-cream' },
  sen:   { codeBg: 'bg-ink',        codeText: 'text-cream' },
  ent:   { codeBg: 'bg-coffee-600', codeText: 'text-cream' },
  ins:   { codeBg: 'bg-ember-500',  codeText: 'text-cream' },
  siwes: { codeBg: 'bg-coffee-700', codeText: 'text-cream' },
  ele:   { codeBg: 'bg-rust',       codeText: 'text-cream' },
};

// A two-way switch inside a tab (all topics / practicals, MCQ / written).
// Buttons with aria-pressed rather than a second row of tabs: one level of
// tabs is enough to keep track of.
function ViewSwitch({ label, value, onChange, options }) {
  return (
    <div role="group" aria-label={label} className="mb-6 inline-flex flex-wrap gap-1 rounded-xl border border-coffee-200 bg-coffee-50 p-1">
      {options.map(({ value: v, label: text, icon: Icon }) => (
        <button
          key={v}
          type="button"
          aria-pressed={value === v}
          onClick={() => onChange(v)}
          className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
            value === v ? 'bg-ink text-cream' : 'text-coffee-700 hover:text-ink'
          }`}
        >
          <Icon size={13} />
          {text}
        </button>
      ))}
    </div>
  );
}

// Shown while a question bank's chunk downloads, or if it fails to.
function BankLoading({ status, what }) {
  if (status === 'error') {
    return (
      <div role="alert" className="py-10 text-center">
        <p className="font-display font-bold text-ink mb-1">Couldn&apos;t load {what}</p>
        <p className="text-sm text-coffee-600 mb-5">
          They download separately from the rest of the page. Check your connection and try again.
        </p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="inline-flex items-center gap-1.5 rounded-lg border border-coffee-300 px-4 py-2 text-sm font-medium text-coffee-700 transition-colors hover:border-ink hover:text-ink"
        >
          Reload
        </button>
      </div>
    );
  }
  return (
    <div role="status" className="space-y-3 animate-pulse">
      <span className="sr-only">Loading {what}…</span>
      {[0, 1, 2].map((i) => <div key={i} className="h-14 rounded-xl bg-coffee-100" />)}
    </div>
  );
}

export default function CourseDetail() {
  const { slug } = useParams();
  const { catalogue, department, status } = useCatalogue();
  const course = catalogue?.getCourseBySlug(slug);
  const [activeTab, setActiveTabState] = useState('resources');
  // Set by "Practise this topic" at the end of a lecture-note topic: Written
  // practice then opens on that topic's questions. Any other way of reaching
  // a view clears it, so the focus never outlives the jump that set it.
  const [practiceTopic, setPracticeTopic] = useState(null);
  const tabBarRef = useRef(null);
  const chatRef = useRef(null);

  const setActiveTab = (tab) => {
    setActiveTabState(tab);
    setStoredTab(slug, tab);
    setPracticeTopic(null);
  };

  // Apply the remembered tab once real course data is available for this slug
  // — the catalogue loads asynchronously, so `course` isn't there on the first
  // render — and again whenever the slug itself changes (prev/next nav).
  const [resolvedFor, setResolvedFor] = useState(null);
  if (course && resolvedFor !== slug) {
    setResolvedFor(slug);
    setActiveTabState(getStoredTab(slug, course));
    setPracticeTopic(null);
  }

  usePageTitle(course ? `${course.code} — ${course.title}` : 'Course not found');

  // Above the early returns below: hooks must run in the same order every
  // render. Safe before `course` resolves — the hook treats a missing course
  // as 'no notes' and issues no request.
  const { status: notesStatus, notes: lectureNotes, hasNotes } = useLectureNotes(course);

  // Owned here, not inside <LectureNotes>, because the tab badge below and the
  // notes' own progress bar have to move together — two useProgress hooks on one
  // storage key would write the same record but never re-render each other.
  //
  // Counted off the loaded topics rather than the stored ids, so the badge can
  // never read 14/13 after a topic was renamed and left a stale mark behind.
  const reading = useReadingProgress(slug);
  const readCount = lectureNotes.filter((t) => reading.isRead(t)).length;

  // The Code Walkthrough tab exists only for courses whose notes carry program
  // listings, and only once those notes have loaded — the practicals live in the
  // lazily-fetched chunk, so the tab appears with them.
  const codeTopics = topicsWithCode(lectureNotes);
  const explanations = useExplanations(explainedKeyFor(course));
  const explainStatus = useApiAvailability(codeTopics.length > 0 ? '/api/explainer' : null);

  // The question banks are their own chunks (data/lectureNotes/banks.js) and
  // are fetched only when their view is opened: a student who came to read
  // the notes downloads none of them.
  const quizBank = useCourseBank(course, 'quiz', activeTab === 'quiz');
  const examBank = useCourseBank(course, 'examPrep', activeTab === 'exam');
  const quizCourse = useMemo(
    () => (course && quizBank.status === 'ready' ? { ...course, quiz: quizBank.bank } : null),
    [course, quizBank.status, quizBank.bank],
  );
  const examCourse = useMemo(
    () => (course && examBank.status === 'ready' ? { ...course, examPrep: examBank.bank } : null),
    [course, examBank.status, examBank.bank],
  );

  if (status === 'error') {
    return (
      <div className="max-w-6xl mx-auto px-6 py-24 text-center">
        <p className="text-coffee-700 mb-6">
          The course catalogue didn't download — check your connection and try again.
        </p>
        <button onClick={() => window.location.reload()} className="btn-primary text-sm">
          Reload page
        </button>
      </div>
    );
  }

  if (status !== 'ready') {
    return (
      <div className="max-w-6xl mx-auto px-6 py-16 animate-pulse" role="status" aria-label="Loading course">
        <div className="h-4 w-40 bg-coffee-100 rounded mb-6" />
        <div className="h-12 w-2/3 max-w-lg bg-coffee-100 rounded mb-4" />
        <div className="h-4 w-full max-w-xl bg-coffee-100 rounded" />
        <span className="sr-only">Loading…</span>
      </div>
    );
  }

  if (!course) {
    return (
      <div className="max-w-6xl mx-auto px-6 py-24 text-center">
        <p className="text-coffee-700 mb-6">Course not found.</p>
        <Link to="/courses" className="btn-ghost">← Back to All Courses</Link>
      </div>
    );
  }

  const courses = catalogue.courses;

  const style = subjectStyles[course.subject] || subjectStyles.cs;
  const courseIndex = courses.findIndex(c => c.slug === slug);
  const prev = courseIndex > 0 ? courses[courseIndex - 1] : null;
  const next = courseIndex < courses.length - 1 ? courses[courseIndex + 1] : null;
  const quizTotal = quizCount(course);
  const examTotal = examPrepCount(course);
  const hasQuiz = quizTotal > 0;
  const hasExamPrep = examTotal > 0;

  // End of a lecture-note topic → that topic's written questions.
  const practiseTopic = (topic) => {
    setActiveTab('exam');
    setPracticeTopic({ number: String(topic.number), title: topic.title });
    const bar = tabBarRef.current;
    if (bar?.scrollIntoView) bar.scrollIntoView({ block: 'start', behavior: 'smooth' });
  };

  // A remembered view can outlive what it points at (a quiz since removed,
  // notes that turned out to carry no listings): fall back within reason.
  let activeGroup = VIEW_GROUP[activeTab] || 'about';
  if (activeGroup === 'learn' && !hasNotes) activeGroup = 'about';
  if (activeGroup === 'practice' && !hasQuiz && !hasExamPrep) activeGroup = 'about';
  // "Practicals only" needs the notes loaded and at least one listing in them;
  // until then (or if there are none) Learn shows the notes in reading order.
  const showWalkthrough = activeTab === 'walkthrough' && codeTopics.length > 0;

  // One element, rendered in Learn or About (see below) — never both at once.
  const classNotes = (
    <ClassNotes courseSlug={slug} department={materialsDepartmentFor(course, department?.slug)} />
  );

  const tabs = [
    ...(hasNotes ? [{
      key: 'learn',
      view: 'notes',
      label: 'Learn',
      icon: FileText,
      // Once anything has been read the badge switches to a fraction, so the
      // tab shows how far through the notes the student is without opening it.
      badge: !lectureNotes.length ? null
        : readCount > 0 ? `${readCount}/${lectureNotes.length}`
        : `${lectureNotes.length} ${lectureNotes.length === 1 ? 'topic' : 'topics'}`,
    }] : []),
    ...(hasQuiz || hasExamPrep ? [{
      key: 'practice',
      view: hasQuiz ? 'quiz' : 'exam',
      label: 'Practice',
      icon: GraduationCap,
      badge: `${quizTotal + examTotal} Q`,
    }] : []),
    { key: 'about', view: 'resources', label: 'About this course', icon: BookOpen },
  ];

  // Which outline topics the lecture notes actually reach, as 1-based indices
  // into `course.topics`: `covers` (fully) or `partial` (touched only).
  //
  // Those indices belong to the *course*, not to the notes — a note file is
  // shared verbatim between department catalogues (see departments.js) while
  // each department writes its own `topics` array, so one set of indices cannot
  // be right for both. A course whose notes are shared therefore carries its own
  // `noteCoverage` map, keyed by note number; notes used by a single catalogue
  // still declare `covers`/`partial` inline. Declaring neither produces an empty
  // map and renders as it always has.
  const topicCoverage = new Map();
  (lectureNotes || []).forEach((note) => {
    const mark = (n, level) => {
      const entry = topicCoverage.get(n) || { chapters: [], level: 'partial' };
      entry.chapters.push(note.number);
      if (level === 'full') entry.level = 'full';
      topicCoverage.set(n, entry);
    };
    const source = course.noteCoverage?.[note.number] ?? note;
    (source.covers || []).forEach(n => mark(n, 'full'));
    (source.partial || []).forEach(n => mark(n, 'partial'));
  });

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-12">

      <Breadcrumbs items={[
        { label: 'Home', to: '/' },
        { label: 'All Courses', to: '/courses' },
        { label: course.code },
      ]} />

      {/* Hero */}
      <div className="mb-8 sm:mb-12">
        <div className="flex flex-wrap items-center gap-3 mb-4">
          <span className={`px-3 py-1.5 rounded-lg text-sm font-mono font-bold ${style.codeBg} ${style.codeText}`}>
            {course.code}
          </span>
          <span className="text-xs font-mono text-coffee-700 px-2.5 py-1 bg-coffee-100 rounded-full">
            {course.level}L · Semester {course.semester} · {course.units} units
          </span>
          {/* "Study resources" used to fill this slot on every other course —
              a label that told the student nothing they could act on. */}
          {course.hasInteractiveModules && (
            <span className="inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 bg-moss/15 text-moss rounded-full">
              <Sparkles size={11} />
              Interactive track
            </span>
          )}
        </div>

        <h1 className="display-heading text-3xl sm:text-5xl text-ink mb-3 sm:mb-4 leading-tight">
          {course.title}
        </h1>
        <p className="text-base sm:text-lg text-coffee-700 max-w-3xl leading-relaxed">{course.description}</p>
        {course.contentReview && <p className="mt-2 text-xs text-coffee-600">Maintained by {course.contentReview.owner} · last reviewed {course.contentReview.reviewed}</p>}
      </div>

      {/* Interactive track banner */}
      {course.hasInteractiveModules && (
        <div className="mb-10 bg-ink text-cream rounded-2xl p-6 sm:p-8 flex flex-col sm:flex-row gap-6 items-start sm:items-center justify-between">
          <div>
            <div className="text-xs font-mono text-coffee-400 uppercase tracking-wider mb-2">
              {course.interactiveModuleCount || 13} Full Interactive Modules
            </div>
            <h2 className="font-display font-bold text-2xl text-cream mb-1">
              This course has its own learning track on Areté.
            </h2>
            <p className="text-sm text-coffee-400 leading-relaxed max-w-lg">
              Theory, annotated code examples, a runnable {course.interactiveLabel || 'Java'} playground,
              practice quizzes with scoring, and guided mini projects.
            </p>
          </div>
          <div className="flex w-full flex-col gap-2 sm:w-auto shrink-0">
            <Link to={course.interactiveTrackPath || '/lab'} className="btn-primary w-full justify-center sm:w-auto whitespace-nowrap">
              Open Modules <ArrowRight size={15} />
            </Link>
            <Link to="/tutor" className="btn-ghost w-full justify-center sm:w-auto whitespace-nowrap text-center text-sm">
              Ask AI Tutor
            </Link>
          </div>
        </div>
      )}

      {/* Tab bar — Learn · Practice · About this course. A course with nothing
          but an outline shows no bar at all: one tab is a heading, not a choice. */}
      {tabs.length > 1 && (
        <div ref={tabBarRef} className="scroll-mt-20 flex gap-2 mb-6 border-b border-coffee-200 pb-0 overflow-x-auto no-scrollbar">
          {tabs.map(({ key, view, label, icon: Icon, badge }) => {
            const active = activeGroup === key;
            return (
              <button
                key={key}
                type="button"
                aria-pressed={active}
                onClick={() => { if (!active) setActiveTab(view); }}
                className={`inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium rounded-t-lg border-b-2 transition-all -mb-px whitespace-nowrap ${
                  active
                    ? 'border-ink text-ink bg-paper'
                    : 'border-transparent text-coffee-600 hover:text-ink hover:border-coffee-300'
                }`}
              >
                <Icon size={14} />
                {label}
                {badge && (
                  <span className="text-xs font-mono px-1.5 py-0.5 bg-coffee-100 text-coffee-600 rounded-full">{badge}</span>
                )}
              </button>
            );
          })}
        </div>
      )}

      {/* Inside Learn: the notes in reading order, or just the practicals. */}
      {activeGroup === 'learn' && codeTopics.length > 0 && (
        <ViewSwitch
          label="How to read the notes"
          value={showWalkthrough ? 'walkthrough' : 'notes'}
          onChange={setActiveTab}
          options={[
            { value: 'notes', label: 'All topics', icon: FileText },
            { value: 'walkthrough', label: `Practicals only · ${codeTopics.length}`, icon: Terminal },
          ]}
        />
      )}

      {/* Inside Practice: the format, chosen here rather than as two tabs. */}
      {activeGroup === 'practice' && hasQuiz && hasExamPrep && (
        <ViewSwitch
          label="Question format"
          value={activeTab}
          onChange={setActiveTab}
          options={[
            { value: 'quiz', label: `Multiple choice · ${quizTotal}`, icon: GraduationCap },
            { value: 'exam', label: `Written · ${examTotal}`, icon: PenLine },
          ]}
        />
      )}

      {/* Learn → All topics */}
      {/* No card around the notes on a phone: each topic is already its own
          card, and the outer one's border and padding took ~50px from a column
          that is only ~360px wide to begin with. */}
      {activeGroup === 'learn' && !showWalkthrough && !(activeTab === 'walkthrough' && notesStatus === 'loading') && (
        <div className="sm:bg-paper sm:border sm:border-coffee-200 sm:rounded-2xl sm:p-8 mb-8">
          {notesStatus === 'loading' && (
            <div role="status" className="space-y-3 animate-pulse">
              <span className="sr-only">Loading lecture notes…</span>
              {[0, 1, 2].map(i => (
                <div key={i} className="h-14 rounded-xl bg-coffee-100" />
              ))}
            </div>
          )}
          {notesStatus === 'error' && (
            <div role="alert" className="py-10 text-center">
              <p className="font-display font-bold text-ink mb-1">Couldn&apos;t load these notes</p>
              <p className="text-sm text-coffee-600 mb-5">
                They download separately from the rest of the page. Check your connection and try again.
              </p>
              <button
                onClick={() => window.location.reload()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-coffee-300 px-4 py-2 text-sm font-medium text-coffee-700 transition-colors hover:border-ink hover:text-ink"
              >
                Reload
              </button>
            </div>
          )}
          {notesStatus === 'ready' && (
            <ExplainSelection context={{ courseCode: course.code, courseTitle: course.title }}>
              <LectureNotes
                topics={lectureNotes}
                context={{ courseCode: course.code, courseTitle: course.title }}
                reading={reading}
                notesKey={explainedKeyFor(course)}
                map={course.noteMap}
                practiceCountFor={hasExamPrep ? (topic) => practiceCountForTopic(course, topic.number) : undefined}
                onPractise={hasExamPrep ? practiseTopic : undefined}
              />
            </ExplainSelection>
          )}
        </div>
      )}

      {/* Learn → class notes from a course rep, after the lecturer's notes and
          kept visually separate from them. A course without lecture notes has
          no Learn tab, so About carries them there instead. */}
      {activeGroup === 'learn' && !showWalkthrough && hasNotes && classNotes}

      {/* Learn → Practicals only */}
      {activeTab === 'walkthrough' && notesStatus === 'loading' && (
        <div role="status" className="bg-paper border border-coffee-200 rounded-2xl p-6 sm:p-8 mb-8 space-y-3 animate-pulse">
          <span className="sr-only">Loading the practicals…</span>
          {[0, 1, 2].map(i => <div key={i} className="h-14 rounded-xl bg-coffee-100" />)}
        </div>
      )}
      {showWalkthrough && (
        <div className="bg-paper border border-coffee-200 rounded-2xl p-6 sm:p-8 mb-8">
          <CodeWalkthrough
            topics={lectureNotes}
            course={course}
            explainReady={explainStatus === 'ready'}
            explanations={explanations}
            onOpenExam={hasExamPrep ? () => setActiveTab('exam') : undefined}
          />
        </div>
      )}

      {/* Practice → Multiple choice */}
      {activeTab === 'quiz' && hasQuiz && (
        <div className="bg-paper border border-coffee-200 rounded-2xl p-6 sm:p-8 mb-8">
          {quizCourse
            ? <CourseQuiz course={quizCourse} />
            : <BankLoading status={quizBank.status} what="the practice questions" />}
        </div>
      )}

      {/* Practice → Written */}
      {activeTab === 'exam' && hasExamPrep && (
        <div className="bg-paper border border-coffee-200 rounded-2xl p-6 sm:p-8 mb-8">
          {examCourse
            ? (
<CourseExamPrep course={examCourse} focusTopic={practiceTopic} />
            )
            : <BankLoading status={examBank.status} what="the written questions" />}
        </div>
      )}

      {/* About this course: outline and resources, then students' uploads */}
      {activeGroup === 'about' && (
      <>
      {!hasNotes && (
        <NoNotesYet
          key={slug}
          course={course}
          onAskTutor={() => {
            const chat = chatRef.current;
            if (chat?.scrollIntoView) chat.scrollIntoView({ behavior: 'smooth', block: 'center' });
            chat?.querySelector('button')?.focus({ preventScroll: true });
          }}
        />
      )}
      {!hasNotes && classNotes}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">

        {/* Left column — Topics */}
        <div className="lg:col-span-1 space-y-6">

          {/* Topics */}
          <div className="bg-paper border border-coffee-200 rounded-xl p-5">
            <h2 className="font-display font-bold text-ink mb-4 flex items-center gap-2">
              <CheckCircle2 size={16} className="text-moss" />
              Topics Covered
            </h2>
            {topicCoverage.size > 0 && (
              <p className="text-xs text-coffee-500 leading-snug mb-4">
                Course outline, with the lecture-note topic that covers each item.
              </p>
            )}
            <ol className="space-y-2">
              {course.topics.map((topic, i) => {
                const coverage = topicCoverage.get(i + 1);
                return (
                  <li key={i} className="flex gap-3 text-reading-sm">
                    <span className="font-mono text-xs text-coffee-400 tabular-nums mt-1 w-5 shrink-0">
                      {String(i + 1).padStart(2, '0')}
                    </span>
                    <span className="leading-snug">
                      <span className="text-coffee-700">{topic}</span>
                      {topicCoverage.size > 0 && (
                        coverage ? (
                          <button
                            type="button"
                            onClick={() => setActiveTab('notes')}
                            className={`ml-2 align-middle font-mono text-[10px] px-1.5 py-0.5 rounded whitespace-nowrap transition-colors ${
                              coverage.level === 'full'
                                ? 'bg-moss/10 text-moss hover:bg-moss/20'
                                : 'bg-ember-500/10 text-ember-500 hover:bg-ember-500/20'
                            }`}
                            title={`Lecture note ${coverage.chapters.join(', ')}`}
                          >
                            {coverage.level === 'full' ? 'notes' : 'partial'} · {coverage.chapters.join(', ')}
                          </button>
                        ) : (
                          <span className="ml-2 align-middle font-mono text-[10px] px-1.5 py-0.5 rounded whitespace-nowrap bg-coffee-100 text-coffee-400">
                            no notes yet
                          </span>
                        )
                      )}
                    </span>
                  </li>
                );
              })}
            </ol>
          </div>
        </div>

        {/* Right column — Resources */}
        <div className="lg:col-span-2 space-y-6">

          {/* Textbooks */}
          <div className="bg-paper border border-coffee-200 rounded-xl p-5">
            <h2 className="font-display font-bold text-ink mb-4 flex items-center gap-2">
              <BookOpen size={16} className="text-coffee-700" />
              Recommended Textbooks
            </h2>
            <div className="space-y-4">
              {course.textbooks.map((book, i) => (
                <div key={i} className="flex gap-4 pb-4 border-b border-coffee-100 last:border-0 last:pb-0">
                  <span className="font-mono text-xs text-coffee-400 tabular-nums mt-1 w-5 shrink-0">
                    {String(i + 1).padStart(2, '0')}
                  </span>
                  <div>
                    <p className="font-medium text-ink text-reading-sm leading-snug mb-0.5 text-left">{book.title}</p>
                    <p className="text-sm text-coffee-700">{book.authors}</p>
                    {book.note && (
                      <p className="text-sm text-coffee-500 mt-1 italic">{book.note}</p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Search terms */}
          <div className="bg-paper border border-coffee-200 rounded-xl p-5">
            <h2 className="font-display font-bold text-ink mb-1 flex items-center gap-2">
              <Search size={16} className="text-coffee-700" />
              What to Search
            </h2>
            <p className="text-xs text-coffee-600 mb-4">
              Paste any of these into YouTube or Google for free, quality resources.
            </p>
            <div className="space-y-2">
              {course.searchTerms.map((term, i) => (
                <div
                  key={i}
                  className="flex items-center gap-3 px-4 py-2.5 bg-coffee-50 border border-coffee-100 rounded-lg group"
                >
                  <ExternalLink size={12} className="text-coffee-400 shrink-0" />
                  <span className="text-sm text-ink font-mono">{term}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Study tips */}
          <div className="bg-paper border border-coffee-200 rounded-xl p-5">
            <h2 className="font-display font-bold text-ink mb-4 flex items-center gap-2">
              <Lightbulb size={16} className="text-ember-500" />
              Study Tips
            </h2>
            <ul className="space-y-3">
              {course.studyTips.map((tip, i) => (
                <li key={i} className="flex gap-3 text-reading-sm">
                  <span className="w-5 h-5 rounded-full bg-ember-500/10 text-ember-500 flex items-center justify-center shrink-0 mt-0.5 text-xs font-bold">
                    {i + 1}
                  </span>
                  <span className="text-coffee-700">{tip}</span>
                </li>
              ))}
            </ul>
          </div>

        </div>
      </div>
      <div className="bg-paper border border-coffee-200 rounded-2xl p-6 sm:p-8 mt-8">
        <CourseMaterials
          courseCode={course.code}
          courseSlug={slug}
          department={materialsDepartmentFor(course, department?.slug)}
        />
      </div>
      </>
      )}

      {/* AI course assistant */}
      <div ref={chatRef} className="mt-10 scroll-mt-24">
        <CourseAIChat course={course} />
      </div>

      {(hasNotes || hasQuiz || hasExamPrep) && <SaveOfflineButton key={slug} course={course} />}

      {/* Bottom nav */}
      <div className="mt-12 pt-8 border-t border-coffee-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        {prev ? (
          <Link
            to={`/courses/${prev.slug}`}
            className="flex items-center gap-2 text-sm font-medium text-coffee-700 hover:text-ink transition-colors group sm:max-w-[40%]"
          >
            <ArrowLeft size={15} className="group-hover:-translate-x-0.5 transition-transform" />
            <span>
              <span className="block text-xs text-coffee-500 font-normal">Previous</span>
              {prev.code} · {prev.title}
            </span>
          </Link>
        ) : <div />}

        <Link to="/courses" className="text-sm text-coffee-700 hover:text-ink transition-colors self-start sm:self-auto">
          All Courses
        </Link>

        {next ? (
          <Link
            to={`/courses/${next.slug}`}
            className="flex items-center gap-2 text-sm font-medium text-coffee-700 hover:text-ink transition-colors group text-right sm:max-w-[40%] sm:justify-end"
          >
            <span>
              <span className="block text-xs text-coffee-500 font-normal">Next</span>
              {next.code} · {next.title}
            </span>
            <ArrowRight size={15} className="group-hover:translate-x-0.5 transition-transform" />
          </Link>
        ) : <div />}
      </div>
    </div>
  );
}
