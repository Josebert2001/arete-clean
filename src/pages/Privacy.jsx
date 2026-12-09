import PrivacyPolicy from '../components/PrivacyPolicy';
import { usePageMeta } from '../utils/usePageTitle';
import { PRIVACY_PAGE } from '../data/siteMeta';

const CONTACT_EMAIL = 'robertsunday333@gmail.com';

// usePageMeta, not usePageTitle: the description and canonical have to be this
// page's after a client-side navigation too, not the home page's.
export default function Privacy() {
  usePageMeta(PRIVACY_PAGE.title, PRIVACY_PAGE.description, PRIVACY_PAGE.path);
  return (
    <PrivacyPolicy
      contact={<a href={`mailto:${CONTACT_EMAIL}`} className="font-medium text-ink underline hover:text-ember">{CONTACT_EMAIL}</a>}
    />
  );
}
