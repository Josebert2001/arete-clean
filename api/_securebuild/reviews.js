// ============================================================================
//  POST /api/securebuild/reviews
//    { op: 'request', projectId, shares, consent: true } → { status, requestId, authorizationUrl? }
//    { op: 'pay', requestId }                             → { authorizationUrl }
//    { op: 'verify', reference }                          → { status }
//
//  Creating a review request goes through the server because only the server
//  knows the price (src/data/plans.js → SECUREBUILD_REVIEW). While the price is
//  unset a request is a free pilot review and goes straight to 'open'; nothing
//  can be charged. Everything an auditor does is a database function
//  (20261208000000), scoped by their own token.
// ============================================================================

import { guard, loadOwnProject, audit, UUID_RE } from './common.js';
import { billingEnabled } from '../_lib/plan.js';
import { initializeTransaction } from '../_lib/paystack.js';
import { newReviewReference, reviewCallbackUrl, settleReviewPayment } from '../_lib/securebuild/reviewPayments.js';
import { reviewPrice, cleanShares, sharesSomething } from '../../src/data/securebuild/auditorProgramme.js';

const IP_LIMIT = { namespace: 'sb-reviews', limit: 12, windowMs: 10 * 60 * 1000 };
const USER_LIMIT = { namespace: 'sb-reviews', limit: 20, windowMs: 60 * 60 * 1000 };

const notSetUp = (e) => ['PGRST205', '42P01', 'PGRST204', '42703'].includes(e?.code);

async function startCheckout(svc, student, request) {
  const email = student.user.email;
  if (!email) return { status: 400, body: { error: 'Your account has no email address, which Paystack needs for the receipt.' } };
  const reference = newReviewReference();
  const { error } = await svc.from('sb_review_requests')
    .update({ payment_reference: reference })
    .eq('id', request.id)
    .eq('status', 'awaiting_payment');
  if (error) throw new Error(`securebuild review: could not record checkout: ${error.message}`);
  const { authorizationUrl } = await initializeTransaction({
    email,
    amountKobo: request.amount_kobo,
    currency: request.currency,
    reference,
    callbackUrl: reviewCallbackUrl(request.project_id),
    metadata: { kind: 'sb_review', request_id: request.id },
  });
  return { status: 200, body: { status: 'awaiting_payment', requestId: request.id, authorizationUrl } };
}

export default async function handler(req, res) {
  const ctx = await guard(req, res, { route: 'securebuild/reviews', ipLimit: IP_LIMIT, userLimit: USER_LIMIT });
  if (!ctx) return;
  const { student, svc } = ctx;
  res.setHeader('Cache-Control', 'no-store');
  const body = req.body ?? {};

  try {
    if (body.op === 'request') {
      const loaded = await loadOwnProject(student, body.projectId);
      if (loaded.error) return res.status(loaded.status).json({ error: loaded.error });
      const shares = cleanShares(body.shares);
      if (!sharesSomething(shares)) return res.status(400).json({ error: 'Choose at least one thing to share.' });
      if (body.consent !== true) return res.status(400).json({ error: 'Tick the box to agree to share it with a student auditor.' });

      const price = reviewPrice();
      if (!price.free && !billingEnabled()) {
        return res.status(503).json({ error: 'Paid reviews are not switched on yet.', kind: 'not_configured' });
      }
      const { data: request, error } = await svc.from('sb_review_requests').insert({
        project_id: loaded.project.id,
        owner_id: student.user.id,
        status: price.free ? 'open' : 'awaiting_payment',
        ...shares,
        consented_at: new Date().toISOString(),
        amount_kobo: price.priceKobo,
        currency: price.free ? null : price.currency,
      }).select('id, project_id, amount_kobo, currency').single();
      if (error) {
        if (error.code === '23505') return res.status(409).json({ error: 'This project already has a review in progress.' });
        if (notSetUp(error)) return res.status(503).json({ error: 'The Student Auditor programme is not set up on the database yet.', kind: 'not_set_up' });
        throw new Error(`securebuild review: insert failed: ${error.message}`);
      }
      await audit(svc, { userId: student.user.id, projectId: loaded.project.id, action: 'review_request', outcome: price.free ? 'open' : 'awaiting_payment' });
      if (price.free) return res.status(200).json({ status: 'open', requestId: request.id });
      const out = await startCheckout(svc, student, request);
      return res.status(out.status).json(out.body);
    }

    if (body.op === 'pay') {
      if (typeof body.requestId !== 'string' || !UUID_RE.test(body.requestId)) return res.status(400).json({ error: 'Unknown request.' });
      if (!billingEnabled()) return res.status(503).json({ error: 'Paid reviews are not switched on yet.', kind: 'not_configured' });
      const { data: request, error } = await svc.from('sb_review_requests')
        .select('id, project_id, amount_kobo, currency, status, owner_id')
        .eq('id', body.requestId)
        .maybeSingle();
      if (error) throw new Error(`securebuild review: lookup failed: ${error.message}`);
      if (!request || request.owner_id !== student.user.id || request.status !== 'awaiting_payment' || !request.amount_kobo) {
        return res.status(404).json({ error: 'Unknown request.' });
      }
      const out = await startCheckout(svc, student, request);
      return res.status(out.status).json(out.body);
    }

    if (body.op === 'verify') {
      if (!billingEnabled()) return res.status(503).json({ error: 'Paid reviews are not switched on yet.', kind: 'not_configured' });
      const outcome = await settleReviewPayment(body.reference, { expectedUserId: student.user.id });
      return res.status(200).json({ status: outcome.status });
    }

    return res.status(400).json({ error: 'Unknown request.' });
  } catch (err) {
    console.error('SecureBuild reviews failed:', err?.message);
    return res.status(502).json({ error: 'Could not reach the payment service. Please try again in a moment.' });
  }
}
