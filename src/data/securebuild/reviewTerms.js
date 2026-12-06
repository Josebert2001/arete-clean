// SecureBuild student reviews: the price, timing, refund and pay rules in one
// leaf module (it imports only plans.js). The builder's request panel, the
// auditor pages, the admin panel and the Terms of Service all read from here,
// so the Terms cannot promise what the product does not do, and the Terms page
// does not pull the SecureBuild catalogues into its chunk.
//
// The refund wording is a default drafted on 6 December 2026 to sit with the
// Federal Competition and Consumer Protection Act 2018 (a "no refunds" term is
// widely read as void under it). It has not been reviewed by a lawyer — see
// docs/securebuild-legal-review.md. The numbers here must match migrations
// 20261208000000 and 20261209000000 (securebuildAuditors.test.jsx checks).

import { SECUREBUILD_REVIEW } from '../plans.js';

export const CLAIM_DAYS = 7;
// An auditor's first reviews wait for an admin before the builder sees them.
export const HELD_FIRST_REVIEWS = 2;
// A paid review not delivered by then can be refunded in full on request.
export const REFUND_UNDELIVERED_DAYS = 21;
// How long a builder has to say a delivered review did not do what was described.
export const REFUND_COMPLAINT_DAYS = 14;

export const REVIEW_DISCLAIMER = 'A student review is one supervised learner’s opinion of the material you chose to share. It is not a penetration test, an audit opinion, a certification or a guarantee of security, and the reviewer has not looked at your live product.';

export const REVIEW_REFUND = `Before a reviewer picks up your request, you can ask us to cancel it and refund you in full. If no review has reached you within ${REFUND_UNDELIVERED_DAYS} days of paying, you can ask for a full refund. If the review you get does not do what is described here — it ignores what you shared, is empty, or is not about your material — tell us within ${REFUND_COMPLAINT_DAYS} days and we will have another reviewer write it or refund you in full. Disagreeing with a reviewer’s opinion is not on its own a reason for a refund, but we read every complaint. Refunds go back through Paystack to how you paid. To ask, email us with your payment reference.`;

/** Free while no price is set; otherwise the amount and currency. */
export function reviewPrice() {
  const { priceKobo, currency } = SECUREBUILD_REVIEW;
  return Number.isInteger(priceKobo) && priceKobo > 0 ? { priceKobo, currency, free: false } : { priceKobo: null, currency, free: true };
}

/**
 * What Areté owes the auditor for a review the builder paid `amountKobo` for:
 * SECUREBUILD_REVIEW.auditorShare of it, rounded to the naira. Null for a free
 * pilot review (nothing was paid) or when no share is set.
 */
export function auditorPayoutKobo(amountKobo) {
  const share = SECUREBUILD_REVIEW.auditorShare;
  if (!Number.isInteger(amountKobo) || amountKobo <= 0) return null;
  if (typeof share !== 'number' || !(share > 0 && share <= 1)) return null;
  return Math.round((amountKobo * share) / 100) * 100;
}

/** The share as a whole percentage, for copy ("60%"). */
export const auditorSharePercent = () => Math.round((SECUREBUILD_REVIEW.auditorShare ?? 0) * 100);
