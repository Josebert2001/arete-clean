import SecureBuildLanding, { SECUREBUILD_TITLE, SECUREBUILD_DESCRIPTION } from '../../components/securebuild/SecureBuildLanding';
import { usePageMeta } from '../../utils/usePageTitle';
import { useAuth } from '../../context/AuthContext';

// /securebuild — public. Signed-in builders go straight to their projects
// (which sends a first-timer through the five questions first).
export default function SecureBuild() {
  usePageMeta(SECUREBUILD_TITLE, SECUREBUILD_DESCRIPTION, '/securebuild');
  const { user } = useAuth();
  return <SecureBuildLanding startHref={user ? '/securebuild/projects' : undefined} />;
}
