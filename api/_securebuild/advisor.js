// ============================================================================
//  POST /api/securebuild/advisor  { projectId, question }
//  → { answer, citations[], related, refused?, secretRemoved?, notice? }
//
//  The Security Advisor: retrieval over SecureBuild's own content
//  (api/_lib/securebuild/advisor.js), answered by the shared model chain with
//  citations. Signed-in, on the caller's own project (read through their RLS
//  client — no service role). Degrades in two steps: no model key, or every
//  provider failing, still returns the most relevant SecureBuild sections.
//  The question is never logged or stored.
// ============================================================================

import { guard, loadOwnProject } from './common.js';
import { buildModelChain, generateTextWithFallback } from '../_lib/model.js';
import {
  cleanQuestion, isOffensiveRequest, REFUSAL, stripSecrets, retrieve, buildPrompt, resolveCitations,
  publicSource, SYSTEM_PROMPT,
} from '../_lib/securebuild/advisor.js';

const IP_LIMIT = { namespace: 'sb-advisor', limit: 8, windowMs: 10 * 60 * 1000 };
const USER_LIMIT = { namespace: 'sb-advisor', limit: 20, windowMs: 60 * 60 * 1000 };
const MAX_OUTPUT_TOKENS = 900;

let generate = generateTextWithFallback;
let chainFor = () => buildModelChain('light');
/** Tests swap the model call for a fake; production never calls this. */
export function setAdvisorModelForTests({ generator, chain } = {}) {
  generate = generator ?? generateTextWithFallback;
  chainFor = chain ?? (() => buildModelChain('light'));
}

const UNAVAILABLE = 'The AI advisor is not available right now. These are the SecureBuild sections that match your question.';

export default async function handler(req, res) {
  const ctx = await guard(req, res, { route: 'securebuild/advisor', ipLimit: IP_LIMIT, userLimit: USER_LIMIT, needsServiceRole: false });
  if (!ctx) return;
  res.setHeader('Cache-Control', 'no-store');

  const { projectId, question: raw } = req.body ?? {};
  const loaded = await loadOwnProject(ctx.student, projectId);
  if (loaded.error) return res.status(loaded.status).json({ error: loaded.error });

  const cleaned = cleanQuestion(raw);
  if (cleaned.length < 3) return res.status(400).json({ error: 'Type a question first.' });
  const { text: question, removed } = stripSecrets(cleaned);
  const secretRemoved = removed > 0;

  if (isOffensiveRequest(question)) {
    return res.status(200).json({ answer: REFUSAL, citations: [], related: false, refused: true, secretRemoved });
  }

  const docs = retrieve(question);
  const fallback = (notice) => res.status(200).json({
    answer: null, citations: docs.slice(0, 3).map((d, i) => publicSource(d, i + 1)), related: true, secretRemoved, notice,
  });

  const chain = chainFor();
  if (chain.length === 0) return fallback(UNAVAILABLE);

  const result = await generate({
    chain,
    system: SYSTEM_PROMPT,
    prompt: buildPrompt(question, docs, loaded.project),
    maxOutputTokens: MAX_OUTPUT_TOKENS,
    temperature: 0.3,
  });
  if (!result.text) {
    console.error('SecureBuild advisor: every provider failed:', result.error?.message ?? 'no text');
    return fallback(UNAVAILABLE);
  }
  if (docs.length === 0) {
    return res.status(200).json({ answer: result.text, citations: [], related: false, secretRemoved, notice: 'SecureBuild’s guides do not cover this question, so this answer is general advice with no sources. Check it before you act.' });
  }
  return res.status(200).json({ ...resolveCitations(result.text, docs), secretRemoved });
}
