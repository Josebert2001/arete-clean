// Site identity and the home page's head text.
//
// A leaf module on purpose: no imports at all. publicCatalogue.js re-exports
// everything here, so nothing that already reads SITE_URL from there has to
// change — but src/utils/usePageTitle.js, which almost every page imports, can
// reach the home title without dragging the department registry and the note
// registry into its module graph.
//
// The home text lives here rather than as literals in usePageTitle.js because
// "/" is prerendered: scripts/prerender.mjs bakes these exact strings into
// dist/index.html, and usePageMeta restores them on unmount. Two copies would
// mean a client-side navigation back to "/" replaced the title a crawler was
// served with a different one.

export const SITE_URL = 'https://www.aretecyb.tech';
export const SITE_NAME = 'Areté';
export const INSTITUTION = 'University of Uyo';
// The form students actually type. "University of Uyo" does not contain the
// token "uniuyo", which is the single most common way this school is searched —
// so the short form is not merely an abbreviation to fall back on when a title
// runs long, it is the better match for the query. See courseTitle().
export const INSTITUTION_SHORT = 'UniUyo';

// Students search "uniuyo …" far more than "University of Uyo …", and search
// for "lecture notes" rather than "outlines" — the title carries both forms and
// leads with the brand, for the students who have been told its name.
export function homeTitle() {
  return `Areté — ${INSTITUTION} (${INSTITUTION_SHORT}) lecture notes & course outlines`;
}

// "every course from 100 Level to Final Year" was the claim here, and it is not
// true: a Microbiology student's 300 Level specialist courses are not on Areté
// and will not be until that catalogue is authored. The body copy on the page
// always said so correctly — this is the sentence Google and every answer
// engine actually quote, and a headline that contradicts the page beneath it is
// the cheapest possible way to lose the trust the rest of this file exists to
// earn.
//
// No course count here on purpose: this file imports nothing (see the note at
// the top), so it cannot count the catalogue, and a hardcoded number is wrong
// the day a department is added.
export function homeDescription() {
  return (
    `Areté is a free study site for ${INSTITUTION} (${INSTITUTION_SHORT}) students: course ` +
    `outlines, textbooks and study tips for foundation courses taken across programmes and the ` +
    `full Cybersecurity and Data Science catalogues, with lecture notes, past-paper practice, ` +
    `Java, Python and C tracks and an AI tutor.`
  );
}

// The two legal pages. Prerendered like the rest of the public surface: they
// are in the sitemap, and before they had files of their own Vercel answered
// them with dist/index.html — the home page's title and a canonical pointing
// at "/", which told Google both were duplicates of the home page.
export const PRIVACY_PAGE = {
  path: '/privacy',
  title: 'Privacy Policy · Areté',
  description:
    'What Areté collects — account, progress, attendance and uploaded materials — which services ' +
    'process it, how long it is kept, and how to download or delete your data. No ads, no ' +
    'trackers, and your data is not sold.',
};

export const TERMS_PAGE = {
  path: '/terms',
  title: 'Terms of Service · Areté',
  description:
    'The terms for using Areté, an independent, student-built study platform that is not an ' +
    'official University of Uyo service: accounts, acceptable use, uploads, AI answers and ' +
    'fair use. Areté is free.',
};
