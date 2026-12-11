import { Link } from 'react-router-dom';
import TermsOfService from '../components/TermsOfService';
import { usePageMeta } from '../utils/usePageTitle';
import { TERMS_PAGE } from '../data/siteMeta';

const CONTACT_EMAIL = 'robertsunday333@gmail.com';

export default function Terms() {
  usePageMeta(TERMS_PAGE.title, TERMS_PAGE.description, TERMS_PAGE.path);
  return (
    <TermsOfService
      LinkAs={Link}
      contact={<a href={`mailto:${CONTACT_EMAIL}`} className="font-medium text-ink underline hover:text-ember">{CONTACT_EMAIL}</a>}
    />
  );
}
