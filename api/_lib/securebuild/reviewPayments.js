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

// → { status: 'paid' | 'pending' | 'failed' | 'unknown' | 'mismatch' | 'cancelled', projectId? }
// Throws only when Paystack or the database is unreachable.
export async function settleReviewPayment(reference, { expectedUserId } = {}) {
  if (typeof reference !== 'string' || !REVIEW_REFERENCE_PATTERN.test(reference)) return { status: 'unknown' };
  const db = serviceRoleClient();
  if (!db) throw new Error('securebuild review: service role is not configured');

  const { data: row, error } = await db
    .from('sb_review_requests')
    .select('id, owner_id, project_id, status, amount_kobo, currency, paid_at')
    .eq('payment_reference', reference)
    .maybeSingle();
  if (error) throw new Error(`securebuild review: could not read request: ${error.message}`);
  if (!row || (expectedUserId && row.owner_id !== expectedUserId)) return { status: 'unknown' };
  if (row.paid_at) return { status: 'paid', projectId: row.project_id };

  const tx = await verifyTransaction(reference);
  if (tx.status !== 'success') {
    return { status: FAILED.has(tx.status) ? 'failed' : 'pending', projectId: row.project_id };
  }
  if (tx.reference !== reference || tx.currency !== row.currency || !(tx.amountKobo >= row.amount_kobo)) {
    console.error('securebuild review: Paystack record does not match request', JSON.stringify({
      reference, paidAmount: tx.amountKobo, paidCurrency: tx.currency, expected: row.amount_kobo,
    }));
    return { status: 'mismatch', projectId: row.project_id };
  }

  if (row.status !== 'awaiting_payment') {
    // Paid for a request that was cancelled meanwhile: a person must refund it.
    const err = new Error('securebuild review: payment received for a request that is no longer awaiting payment');
    console.error(err.message, { reference, status: row.status });
    await captureApiError(err, { route: 'securebuild-review-payment', reference });
    return { status: 'cancelled', projectId: row.project_id };
  }

  const { error: updateError } = await db
    .from('sb_review_requests')
    .update({ status: 'open', paid_at: new Date().toISOString(), provider_transaction_id: tx.transactionId ?? null })
    .eq('id', row.id)
    .eq('status', 'awaiting_payment')
    .eq('payment_reference', reference);
  if (updateError) throw new Error(`securebuild review: could not mark paid: ${updateError.message}`);
  return { status: 'paid', projectId: row.project_id };
}
