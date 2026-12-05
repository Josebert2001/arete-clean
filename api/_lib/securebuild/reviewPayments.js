// ============================================================================
//  SecureBuild — paying for a student review.
//
//  The builder pays Areté through the same Paystack account as Premium; Areté
//  pays the auditor by hand (recorded on /securebuild/admin). Shared by the
//  `reviews` action (browser return trip) and api/paystack-webhook.js.
//
//  Same trust rules as api/_lib/billing.js: a reference we minted (sbrev_ +
//  32 hex, never mistaken for a Premium arete_ reference), then Paystack's
//  verify API decides — never a redirect or a webhook body. Idempotent: the
//  update only moves a row that is still awaiting payment.
// ============================================================================

import crypto from 'node:crypto';
import { serviceRoleClient } from '../serviceRole.js';
import { verifyTransaction } from '../paystack.js';
import { callbackUrl } from '../billing.js';
import { captureApiError } from '../sentry.js';

export const REVIEW_REFERENCE_PATTERN = /^sbrev_[a-f0-9]{32}$/;

export function newReviewReference() {
  return `sbrev_${crypto.randomUUID().replace(/-/g, '')}`;
}

// Back to the project page, where the panel finishes the verify.
export function reviewCallbackUrl(projectId) {
  return `${new URL(callbackUrl()).origin}/securebuild/projects/${projectId}`;
}

const FAILED = new Set(['failed', 'abandoned', 'reversed']);
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ROW_FIELDS = 'id, owner_id, project_id, status, amount_kobo, currency, paid_at, payment_reference';

async function needsRefund(message, context) {
  const err = new Error(`securebuild review: ${message}`);
  console.error(err.message, context);
  await captureApiError(err, { route: 'securebuild-review-payment', ...context });
}

// → { status: 'paid' | 'pending' | 'failed' | 'unknown' | 'mismatch' | 'cancelled', projectId? }
// Throws only when Paystack or the database is unreachable.
//
// A builder who clicks "Pay now" twice gets two checkouts, and the request
// row keeps only the newest reference. An older reference that is paid later
// is still settled: Paystack's own record of it (read with our secret key,
// never a webhook body) names the request it was opened for.
export async function settleReviewPayment(reference, { expectedUserId } = {}) {
  if (typeof reference !== 'string' || !REVIEW_REFERENCE_PATTERN.test(reference)) return { status: 'unknown' };
  const db = serviceRoleClient();
  if (!db) throw new Error('securebuild review: service role is not configured');

  const { data: byRef, error } = await db
    .from('sb_review_requests')
    .select(ROW_FIELDS)
    .eq('payment_reference', reference)
    .maybeSingle();
  if (error) throw new Error(`securebuild review: could not read request: ${error.message}`);
  if (byRef && expectedUserId && byRef.owner_id !== expectedUserId) return { status: 'unknown' };
  if (byRef?.paid_at) return { status: 'paid', projectId: byRef.project_id };

  const tx = await verifyTransaction(reference);
  let row = byRef;
  if (!row) {
    // A superseded checkout: find its request through Paystack's record.
    const requestId = tx.metadata?.kind === 'sb_review' ? tx.metadata.request_id : null;
    if (typeof requestId !== 'string' || !UUID_RE.test(requestId)) return { status: 'unknown' };
    const { data, error: idError } = await db.from('sb_review_requests').select(ROW_FIELDS).eq('id', requestId).maybeSingle();
    if (idError) throw new Error(`securebuild review: could not read request: ${idError.message}`);
    row = data;
  }
  if (!row || (expectedUserId && row.owner_id !== expectedUserId)) return { status: 'unknown' };

  if (tx.status !== 'success') {
    return { status: FAILED.has(tx.status) ? 'failed' : 'pending', projectId: row.project_id };
  }
  if (tx.reference !== reference || tx.currency !== row.currency || !(tx.amountKobo >= row.amount_kobo)) {
    console.error('securebuild review: Paystack record does not match request', JSON.stringify({
      reference, paidAmount: tx.amountKobo, paidCurrency: tx.currency, expected: row.amount_kobo,
    }));
    return { status: 'mismatch', projectId: row.project_id };
  }

  if (row.paid_at) {
    // Both checkouts were paid: the request is open once, the second charge goes back.
    await needsRefund('a second checkout was paid for a request that is already paid', { reference, requestId: row.id });
    return { status: 'paid', projectId: row.project_id };
  }
  if (row.status !== 'awaiting_payment') {
    await needsRefund('payment received for a request that is no longer awaiting payment', { reference, status: row.status });
    return { status: 'cancelled', projectId: row.project_id };
  }

  const { data: updated, error: updateError } = await db
    .from('sb_review_requests')
    .update({ status: 'open', paid_at: new Date().toISOString(), payment_reference: reference, provider_transaction_id: tx.transactionId ?? null })
    .eq('id', row.id)
    .eq('status', 'awaiting_payment')
    .is('paid_at', null)
    .select('id');
  if (updateError) throw new Error(`securebuild review: could not mark paid: ${updateError.message}`);
  if (Array.isArray(updated) && updated.length === 1) return { status: 'paid', projectId: row.project_id };

  // The row moved between the read and the update: the browser return and the
  // webhook settling the same payment at once, or an admin cancelling it.
  const { data: now, error: rereadError } = await db.from('sb_review_requests').select(ROW_FIELDS).eq('id', row.id).maybeSingle();
  if (rereadError) throw new Error(`securebuild review: could not re-read request: ${rereadError.message}`);
  if (now?.paid_at && now.payment_reference === reference) return { status: 'paid', projectId: row.project_id };
  if (now?.paid_at) {
    await needsRefund('a second checkout was paid for a request that is already paid', { reference, requestId: row.id });
    return { status: 'paid', projectId: row.project_id };
  }
  await needsRefund('payment received for a request that is no longer awaiting payment', { reference, status: now?.status ?? 'missing' });
  return { status: 'cancelled', projectId: row.project_id };
}
