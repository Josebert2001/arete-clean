// The public SecureBuild badge: embed code and the exact claim it makes.
// Wording rule: the badge records that automated passive checks passed on a
// date. It never says "secure", "secured" or "certified" (securebuildBadge.test).

export const BADGE_CLAIM = 'Passed SecureBuild’s automated passive checks';

export const BADGE_MEANS = [
  'The website was checked from the outside on the date shown: HTTPS and its certificate, security headers, cookie settings, and well-known files that should never be public.',
  'The owner proved they control the website before it was checked.',
  'The result was grade A or B (75 or more out of 100).',
];

export const BADGE_DOES_NOT_MEAN = [
  'It is not a penetration test. Nobody tried to break in, and the checks cannot see inside the application.',
  'It is not a certification or a guarantee. Weaknesses the checks cannot see may exist, and new ones appear as the product changes.',
  'It is not a statement about data protection compliance under the NDPA 2023.',
  'Areté is independent and is not run or endorsed by the University of Uyo.',
];

export function badgeEmbed(siteUrl, badgeId) {
  const page = `${siteUrl}/securebuild/verify/${badgeId}`;
  const img = `${siteUrl}/api/securebuild/badge?id=${badgeId}`;
  const alt = `SecureBuild: ${BADGE_CLAIM.replace('’', "'")}`;
  return {
    page,
    img,
    html: `<a href="${page}"><img src="${img}" alt="${alt}" height="20"></a>`,
    markdown: `[![${alt}](${img})](${page})`,
  };
}

export const BADGE_ID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
