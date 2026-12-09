import { Component, lazy, Suspense, useEffect } from 'react';
import { Routes, Route, Navigate, Link, useLocation, useNavigate, useParams as useRouteParams } from 'react-router-dom';
import * as Sentry from '@sentry/react';
import Navbar from './components/Navbar';
import CareerAssessmentGate from './components/CareerAssessmentGate';
import Footer from './components/Footer';
import FloatingHelp from './components/FloatingHelp';
import FeedbackPrompt from './components/FeedbackPrompt';
import PWAUpdatePrompt from './components/PWAUpdatePrompt';
import UpgradeToast from './components/UpgradeToast';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { StudyDaysProvider, useStudyDays } from './context/StudyDaysContext';
import { PlanProvider } from './context/PlanContext';
import { recordLocation, readLastLocation } from './utils/lastLocation';
import { hasSecurityEntry, clearSecurityEntry, SECURITY_START, hasCareerEntry, CAREER_START, CAREER_SIGN_IN, hasSecureBuildEntry, SECUREBUILD_START, SECUREBUILD_SIGN_IN } from './utils/learningEntry';
const Home = lazy(() => import('./pages/Home'));
const Cybersecurity = lazy(() => import('./pages/Cybersecurity'));
const Careers = lazy(() => import('./pages/Careers'));
const CareerQuiz = lazy(() => import('./pages/CareerQuiz'));
const CareerDashboard = lazy(() => import('./pages/CareerDashboard'));
const CareerPractice = lazy(() => import('./pages/CareerPractice'));
const BlueInvestigation = lazy(() => import('./pages/BlueInvestigation'));
const CareerReviews = lazy(() => import('./pages/CareerReviews'));
const Courses = lazy(() => import('./pages/Courses'));
const CourseDetail = lazy(() => import('./pages/CourseDetail'));
const CoursePublic = lazy(() => import('./pages/CoursePublic'));
const CodeLab = lazy(() => import('./pages/CodeLab'));
const TrackModules = lazy(() => import('./pages/TrackModules'));
const TrackModuleDetail = lazy(() => import('./pages/TrackModuleDetail'));
const Install = lazy(() => import('./pages/Install'));
const AITutor = lazy(() => import('./pages/AITutor'));
const CodeExplainer = lazy(() => import('./pages/CodeExplainer'));
const Cheatsheet = lazy(() => import('./pages/Cheatsheet'));
const Planner = lazy(() => import('./pages/Planner'));
const Review = lazy(() => import('./pages/Review'));
const CampusMapPage = lazy(() => import('./pages/CampusMapPage'));
const SignIn = lazy(() => import('./pages/SignIn'));
const SetupProfile = lazy(() => import('./pages/SetupProfile'));
const ProfileSettings = lazy(() => import('./pages/ProfileSettings'));
const Welcome = lazy(() => import('./pages/Welcome'));
const About = lazy(() => import('./pages/About'));
const SecureBuild = lazy(() => import('./pages/securebuild/SecureBuild'));
const SecureBuildStart = lazy(() => import('./pages/securebuild/SecureBuildStart'));
const SecureBuildProjects = lazy(() => import('./pages/securebuild/SecureBuildProjects'));
const SecureBuildProject = lazy(() => import('./pages/securebuild/SecureBuildProject'));
const SecureBuildNdpa = lazy(() => import('./pages/securebuild/SecureBuildNdpa'));
const SecureBuildPayments = lazy(() => import('./pages/securebuild/SecureBuildPayments'));
const SecureBuildAudit = lazy(() => import('./pages/securebuild/SecureBuildAudit'));
const SecureBuildIot = lazy(() => import('./pages/securebuild/SecureBuildIot'));
const SecureBuildAdvisor = lazy(() => import('./pages/securebuild/SecureBuildAdvisor'));
const SecureBuildAuditors = lazy(() => import('./pages/securebuild/SecureBuildAuditors'));
const SecureBuildReviewWorkspace = lazy(() => import('./pages/securebuild/SecureBuildReviewWorkspace'));
const SecureBuildIncident = lazy(() => import('./pages/securebuild/SecureBuildIncident'));
const SecureBuildVerify = lazy(() => import('./pages/securebuild/SecureBuildVerify'));
const SecureBuildAdmin = lazy(() => import('./pages/securebuild/SecureBuildAdmin'));
const Privacy = lazy(() => import('./pages/Privacy'));
const Terms = lazy(() => import('./pages/Terms'));
const CheckIn = lazy(() => import('./pages/CheckIn'));
const MyAttendance = lazy(() => import('./pages/MyAttendance'));
const Timetable = lazy(() => import('./pages/Timetable'));
const Siwes = lazy(() => import('./pages/Siwes'));
const SiwesProjects = lazy(() => import('./pages/SiwesProjects'));
const SiwesProjectKit = lazy(() => import('./pages/SiwesProjectKit'));
const TeachSession = lazy(() => import('./pages/TeachSession'));
const Register = lazy(() => import('./pages/Register'));
const Admin = lazy(() => import('./pages/Admin'));
const CourseRep = lazy(() => import('./pages/CourseRep'));
const AcademicAide = lazy(() => import('./pages/AcademicAide'));
const Invitations = lazy(() => import('./pages/Invitations'));
const Premium = lazy(() => import('./pages/Premium'));

export class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, locationKey: props.locationKey };
  }

  static getDerivedStateFromProps(props, state) {
    if (props.locationKey !== state.locationKey) {
      return { hasError: false, locationKey: props.locationKey };
    }
    return null;
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  // Report the crash to Sentry (no-op when Sentry isn't configured) while still
  // showing the friendly fallback UI below.
  componentDidCatch(error, info) {
    Sentry.captureException(error, {
      contexts: { react: { componentStack: info?.componentStack } },
    });
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="max-w-3xl mx-auto px-6 py-24 text-center">
          <p className="text-lg font-semibold text-coffee-800 mb-2">Something went wrong.</p>
          <p className="text-sm text-coffee-600 mb-6">Try reloading the page. If the problem persists, contact support.</p>
          <button
            onClick={() => window.location.reload()}
            className="text-sm font-semibold text-ember-500 hover:underline"
          >
            Reload page
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

function JavaModuleRedirect() {
  const { id } = useRouteParams();
  return <Navigate to={`/tracks/java/${id}`} replace />;
}

// react-router keeps the scroll position across navigations; reset it so a
// click deep in a long list never opens the next page mid-scroll.
function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

// Records the current study page so a returning user can resume it next login,
// and marks today as a study day for the dashboard's streak counter.
function LastLocationTracker() {
  const { pathname } = useLocation();
  const { recordToday } = useStudyDays();
  useEffect(() => {
    recordLocation(pathname);
    recordToday(pathname);
  }, [pathname, recordToday]);
  return null;
}

const AUTH_PAGES = ['/signin', '/setup-profile', '/welcome'];

// After a fresh sign-in, sends returning users back to where they left off
// (instead of the landing page); also forces profile setup when incomplete.
function AuthStateWatcher() {
  const { user, profileComplete, authLoading, profileLoading } = useAuth();
  const navigate  = useNavigate();
  const { pathname, search } = useLocation();

  useEffect(() => {
    if (authLoading || profileLoading) return;

    // One-shot resume after a real sign-in (flag set in AuthContext). Only act
    // when the user landed on the home/sign-in page so a spurious SIGNED_IN
    // while reading a page can never yank them away mid-study.
    let justSignedIn = false;
    try { justSignedIn = sessionStorage.getItem('arete-just-signed-in') === '1'; } catch { /* ignore */ }
    if (justSignedIn) {
      try { sessionStorage.removeItem('arete-just-signed-in'); } catch { /* ignore */ }
      if (user && profileComplete && (pathname === '/' || pathname === '/signin')) {
        const requestedEntry = new URLSearchParams(search).get('learn');
        if (requestedEntry === 'career' || (!requestedEntry && hasCareerEntry())) {
          clearSecurityEntry();
          navigate(CAREER_START, { replace: true });
          return;
        }
        if (requestedEntry === 'securebuild' || (!requestedEntry && hasSecureBuildEntry())) {
          clearSecurityEntry();
          navigate(SECUREBUILD_START, { replace: true });
          return;
        }
        if (hasSecurityEntry() || new URLSearchParams(search).get('learn') === 'cybersecurity') {
          clearSecurityEntry();
          navigate(SECURITY_START, { replace: true });
          return;
        }
        const target = readLastLocation();
        if (target && target !== pathname) {
          navigate(target, { replace: true });
          return;
        }
      }
    }

    if (user && !profileComplete && !AUTH_PAGES.includes(pathname)) {
      navigate('/setup-profile', { replace: true });
    }
  }, [user, profileComplete, authLoading, profileLoading, pathname, search, navigate]);

  return null;
}

// Hard auth gate for study pages: every active learner must be a signed-in,
// known user. The landing page stays public as the marketing front door. When
// Supabase isn't configured (authEnabled false) the gate stands down — locking
// the app behind a sign-in that can't work would brick local/keyless deploys.
// LastLocationTracker records the attempted page before this redirect commits,
// so AuthStateWatcher returns the user to it right after they sign in.
function RequireAuth({ children }) {
  const { user, authLoading, authEnabled } = useAuth();
  const { pathname } = useLocation();
  if (authLoading) return <RouteLoading />;
  if (authEnabled && !user) {
    const signIn = pathname.startsWith('/securebuild') ? SECUREBUILD_SIGN_IN
      : pathname === '/career' || pathname === '/career-quiz' || pathname.startsWith('/career/') ? CAREER_SIGN_IN
        : '/signin';
    return <Navigate to={signIn} replace />;
  }
  return children;
}

// The two course routes are the only study pages a signed-out visitor may
// open, and they show a different page rather than the real one: the outline,
// the set texts and the study tips (CoursePreview), with the lecture notes,
// question banks, tutor and progress tracking still behind the gate.
//
// They are open because they are the whole of Areté's search presence. Every
// other route redirects a crawler to /signin, which robots.txt disallows, so
// without these the site has exactly one indexable page — and students look
// for their courses by code ("cyb 224 uniuyo"), not by the name of a study
// app they have never heard of. scripts/prerender.mjs bakes each of these
// into static HTML so the text is in the served bytes, not just after
// hydration.
function PublicOrGated({ children }) {
  const { user, authLoading, authEnabled } = useAuth();
  if (authLoading) return <RouteLoading />;
  if (!authEnabled || user) return children;
  return <CoursePublic />;
}

function NotFound() {
  return (
    <div className="max-w-3xl mx-auto px-6 py-24 text-center">
      <p className="text-xs font-mono uppercase tracking-widest text-coffee-500 mb-3">404</p>
      <h1 className="display-heading text-4xl text-ink mb-3">Page not found</h1>
      <p className="text-coffee-700 mb-8">
        That page doesn't exist — it may have moved, or the link has a typo.
      </p>
      <div className="flex flex-wrap items-center justify-center gap-3">
        <Link to="/" className="btn-primary text-sm">Go home</Link>
        <Link to="/courses" className="btn-ghost text-sm">Browse courses</Link>
      </div>
    </div>
  );
}

function RouteLoading() {
  return (
    <div className="max-w-6xl mx-auto px-6 py-16 animate-pulse" role="status" aria-label="Loading page">
      <div className="h-4 w-48 bg-coffee-100 rounded mb-6" />
      <div className="h-12 w-2/3 max-w-md bg-coffee-100 rounded mb-4" />
      <div className="h-4 w-full max-w-xl bg-coffee-100 rounded mb-2" />
      <div className="h-4 w-3/4 max-w-lg bg-coffee-100 rounded mb-10" />
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {[0, 1, 2].map(i => (
          <div key={i} className="h-40 bg-coffee-100 rounded-xl" />
        ))}
      </div>
      <span className="sr-only">Loading…</span>
    </div>
  );
}

export default function App() {
  // The tutor chat owns the full viewport below the navbar — the footer and
  // floating help chip would sit under (or overlap) its pinned composer.
  const { pathname, key: locationKey } = useLocation();
  const isChatPage = pathname === '/tutor';
  const isCoursePage = /^\/courses\/[^/]+/.test(pathname);

  return (
    <ThemeProvider>
    <AuthProvider>
    <PlanProvider>
    <StudyDaysProvider>
    <div className="min-h-screen flex flex-col paper-texture">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[60] focus:rounded-md focus:bg-ink focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-cream"
      >
        Skip to content
      </a>
      <ScrollToTop />
      <LastLocationTracker />
      <AuthStateWatcher />
      <Navbar />
      <main id="main" className="flex-1 relative z-10">
        <ErrorBoundary locationKey={locationKey}>
        <Suspense fallback={<RouteLoading />}>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/cybersecurity" element={<Cybersecurity />} />
            <Route path="/careers" element={<Careers />} />
            <Route path="/securebuild" element={<SecureBuild />} />
            <Route path="/securebuild/start" element={<RequireAuth><SecureBuildStart /></RequireAuth>} />
            <Route path="/securebuild/projects" element={<RequireAuth><SecureBuildProjects /></RequireAuth>} />
            <Route path="/securebuild/projects/:id" element={<RequireAuth><SecureBuildProject /></RequireAuth>} />
            <Route path="/securebuild/projects/:id/ndpa" element={<RequireAuth><SecureBuildNdpa /></RequireAuth>} />
            <Route path="/securebuild/projects/:id/payments" element={<RequireAuth><SecureBuildPayments /></RequireAuth>} />
            <Route path="/securebuild/projects/:id/audit" element={<RequireAuth><SecureBuildAudit /></RequireAuth>} />
            <Route path="/securebuild/projects/:id/iot" element={<RequireAuth><SecureBuildIot /></RequireAuth>} />
            <Route path="/securebuild/projects/:id/advisor" element={<RequireAuth><SecureBuildAdvisor /></RequireAuth>} />
            <Route path="/securebuild/incident" element={<SecureBuildIncident />} />
            <Route path="/securebuild/auditors" element={<RequireAuth><SecureBuildAuditors /></RequireAuth>} />
            <Route path="/securebuild/auditors/reviews/:id" element={<RequireAuth><SecureBuildReviewWorkspace /></RequireAuth>} />
            <Route path="/securebuild/verify/:id" element={<SecureBuildVerify />} />
            <Route path="/securebuild/admin" element={<RequireAuth><SecureBuildAdmin /></RequireAuth>} />
            <Route path="/career-quiz" element={<RequireAuth><CareerQuiz /></RequireAuth>} />
            <Route path="/career" element={<RequireAuth><CareerDashboard /></RequireAuth>} />
            <Route path="/career/practice/:path" element={<CareerPractice />} />
            <Route
              path="/career/investigation"
              element={
                <RequireAuth>
                  <CareerAssessmentGate>
                    <BlueInvestigation />
                  </CareerAssessmentGate>
                </RequireAuth>
              }
            />
            <Route
              path="/career/reviews"
              element={
                <RequireAuth>
                  <CareerAssessmentGate>
                    <CareerReviews />
                  </CareerAssessmentGate>
                </RequireAuth>
              }
            />
            <Route path="/courses" element={<PublicOrGated><Courses /></PublicOrGated>} />
            <Route path="/courses/:slug" element={<PublicOrGated><CourseDetail /></PublicOrGated>} />
            <Route path="/lab" element={<RequireAuth><CodeLab /></RequireAuth>} />
            <Route path="/tracks" element={<Navigate to="/lab" replace />} />
            <Route path="/tracks/:lang" element={<RequireAuth><TrackModules /></RequireAuth>} />
            <Route path="/tracks/:lang/:id" element={<RequireAuth><TrackModuleDetail /></RequireAuth>} />
            <Route path="/modules" element={<Navigate to="/tracks/java" replace />} />
            <Route path="/modules/:id" element={<JavaModuleRedirect />} />
            <Route path="/install" element={<Install />} />
            <Route path="/tutor" element={<RequireAuth><AITutor /></RequireAuth>} />
            <Route path="/explainer" element={<RequireAuth><CodeExplainer /></RequireAuth>} />
            <Route path="/cheatsheet" element={<RequireAuth><Cheatsheet /></RequireAuth>} />
            <Route path="/planner" element={<RequireAuth><Planner /></RequireAuth>} />
            <Route path="/review" element={<RequireAuth><Review /></RequireAuth>} />
            <Route path="/campus-map" element={<CampusMapPage />} />
            <Route path="/signin" element={<SignIn />} />
            <Route path="/setup-profile" element={<SetupProfile />} />
            <Route path="/profile" element={<RequireAuth><ProfileSettings /></RequireAuth>} />
            <Route path="/attendance" element={<RequireAuth><CheckIn /></RequireAuth>} />
            <Route path="/my-attendance" element={<RequireAuth><MyAttendance /></RequireAuth>} />
            <Route path="/timetable" element={<RequireAuth><Timetable /></RequireAuth>} />
            <Route path="/siwes" element={<RequireAuth><Siwes /></RequireAuth>} />
            <Route path="/siwes/projects" element={<RequireAuth><SiwesProjects /></RequireAuth>} />
            <Route path="/siwes/projects/:kitId" element={<RequireAuth><SiwesProjectKit /></RequireAuth>} />
            <Route path="/teach" element={<RequireAuth><TeachSession /></RequireAuth>} />
            <Route path="/register" element={<RequireAuth><Register /></RequireAuth>} />
            <Route path="/admin" element={<RequireAuth><Admin /></RequireAuth>} />
            <Route path="/rep" element={<RequireAuth><CourseRep /></RequireAuth>} />
            <Route path="/aide" element={<RequireAuth><AcademicAide /></RequireAuth>} />
            <Route path="/invitations" element={<RequireAuth><Invitations /></RequireAuth>} />
            <Route path="/welcome" element={<Welcome />} />
            {/* Public, like /install and /courses — it is prerendered, listed
                in the sitemap, and is the page the author entity in
                index.html's structured data points at. Behind the gate it
                would be a canonical URL that answers a crawler with /signin. */}
            <Route path="/about" element={<About />} />
            <Route path="/privacy" element={<Privacy />} />
            <Route path="/terms" element={<Terms />} />
            {/* Public so a signed-out student can see the price; checkout itself needs sign-in. */}
            <Route path="/premium" element={<Premium />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </Suspense>
        </ErrorBoundary>
      </main>
      {!isChatPage && <Footer />}
      {/* On a course page below lg the floating button sat on top of the lecture
          text, and the page already carries its own "Ask AI about <course>". */}
      {!isChatPage && (
        <div className={isCoursePage ? 'hidden lg:block' : undefined}>
          <FloatingHelp />
        </div>
      )}
      {!isChatPage && <FeedbackPrompt />}
      {/* Campus Places launcher (CampusMapFloatingButton) is paused until the
          places have real coordinates — re-add the import and this line then. */}
      <PWAUpdatePrompt />
      <UpgradeToast />
    </div>
    </StudyDaysProvider>
    </PlanProvider>
    </AuthProvider>
    </ThemeProvider>
  );
}
