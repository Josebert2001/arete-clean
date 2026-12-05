// Download a PUBLIC GitHub repository's default branch as a zip, for the code
// checks. Only github.com/<owner>/<repo> is accepted, and only GitHub's own
// API and codeload hosts are ever contacted — never a user-supplied host.
// Unauthenticated: GitHub allows 60 API calls per hour per IP, which is plenty
// for 5 scans per project per day but can be hit on shared egress.

const REPO_RE = /^https:\/\/github\.com\/([A-Za-z0-9_.-]{1,100})\/([A-Za-z0-9_.-]{1,100}?)(?:\.git)?\/?$/;
const MAX_BYTES = 20 * 1024 * 1024;

let fetchImpl = (...args) => fetch(...args);
export function setGithubFetchForTests(fn) { fetchImpl = fn ?? ((...args) => fetch(...args)); }

export class RepoError extends Error {
  constructor(message) {
    super(message);
    this.name = 'RepoError';
  }
}

export function parseRepoUrl(url) {
  const m = String(url ?? '').match(REPO_RE);
  if (!m || m[1] === '.' || m[1] === '..' || m[2] === '.' || m[2] === '..') return null;
  return { owner: m[1], repo: m[2] };
}

async function readCapped(res, max) {
  const reader = res.body.getReader();
  const chunks = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > max) {
      await reader.cancel();
      throw new RepoError('The repository download is larger than 20 MB. Upload a zip of just your source code instead.');
    }
    chunks.push(value);
  }
  return Buffer.concat(chunks.map((c) => Buffer.from(c)));
}

export async function downloadPublicRepo(repoUrl) {
  const parsed = parseRepoUrl(repoUrl);
  if (!parsed) throw new RepoError('Use a public GitHub address like https://github.com/you/your-repo.');
  const { owner, repo } = parsed;
  const headers = { Accept: 'application/vnd.github+json', 'User-Agent': 'AreteSecureBuild' };

  const meta = await fetchImpl(`https://api.github.com/repos/${owner}/${repo}`, { headers, signal: AbortSignal.timeout(8000) });
  if (meta.status === 404) throw new RepoError('That repository was not found, or it is private. Only public repositories can be fetched; upload a zip for a private one.');
  if (meta.status === 403 || meta.status === 429) throw new RepoError('GitHub is limiting requests right now. Try again later, or upload a zip.');
  if (!meta.ok) throw new RepoError(`GitHub answered ${meta.status}.`);
  const info = await meta.json();
  if (info.private) throw new RepoError('That repository is private. Upload a zip instead.');
  if (Number(info.size) > 200 * 1024) throw new RepoError('That repository is too large to fetch. Upload a zip of just your source code instead.');
  const branch = String(info.default_branch || 'main');
  if (!/^[A-Za-z0-9._/-]{1,100}$/.test(branch)) throw new RepoError('Unexpected branch name.');

  const zip = await fetchImpl(`https://codeload.github.com/${owner}/${repo}/zip/refs/heads/${branch}`, {
    headers: { 'User-Agent': 'AreteSecureBuild' },
    signal: AbortSignal.timeout(20000),
    redirect: 'error',
  });
  if (!zip.ok) throw new RepoError(`Could not download the repository (GitHub answered ${zip.status}).`);
  return { buffer: await readCapped(zip, MAX_BYTES), name: `${repo}.zip`, label: `github.com/${owner}/${repo}@${branch}` };
}
