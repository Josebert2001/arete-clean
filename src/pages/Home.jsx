import { Link, useNavigate } from 'react-router-dom';
import ProgressDashboard from '../components/ProgressDashboard';
import StudentDashboard from '../components/StudentDashboard';
import { useAuth } from '../context/AuthContext';
import IndependentLearningHome from '../components/IndependentLearningHome';
import HomeLanding from '../components/HomeLanding';

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function Home() {
  const { user, profile, authEnabled, authLoading } = useAuth();
  const navigate = useNavigate();

  // With auth configured, a visitor needs an account to study; without it
  // (local/keyless) the account links would lead to a disabled sign-in page.
  const signedOut = authEnabled && !user;

  // Signed-in students get their daily dashboard, not the marketing page.
  // Wait out the session restore so the landing page never flashes first.
  if (authLoading) return null;
  if (authEnabled && user) return profile?.learning_mode === 'independent'
    ? <IndependentLearningHome profile={profile} /> : <StudentDashboard />;

  const searchCourses = (event) => {
    event.preventDefault();
    const q = String(new FormData(event.currentTarget).get('q') ?? '').trim();
    navigate(q ? `/courses?q=${encodeURIComponent(q)}` : '/courses');
  };

  // The same component the build prerenders into dist/index.html (HomePreview),
  // so the page Google shows and the page a visitor lands on are one page.
  return (
    <HomeLanding LinkAs={Link} signedOut={signedOut} onSearch={searchCourses}>
      {/* Shows only once this browser has track progress (keyless/local use). */}
      <ProgressDashboard />
    </HomeLanding>
  );
}
