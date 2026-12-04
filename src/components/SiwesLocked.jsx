import { Link } from 'react-router-dom';

/** Shown on the SIWES pages to anyone who is not a 300 Level Cybersecurity student. */
export default function SiwesLocked({ title }) {
  return (
    <div className="mx-auto max-w-2xl px-4 py-16 text-center sm:px-6">
      <h1 className="display-heading text-3xl text-ink">{title}</h1>
      <p className="mt-3 text-coffee-700">
        This is for 300 Level Cybersecurity students. You can change your
        department or level any time in your profile.
      </p>
      <Link to="/profile" className="mt-5 inline-block text-sm font-semibold text-ember underline">
        Open my profile
      </Link>
    </div>
  );
}
