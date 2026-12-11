import { describe, expect, it } from 'vitest';
import { scanPayments, isClientFile } from '../../api/_lib/securebuild/payments.js';
import { PAYMENT_ITEMS, paymentFixes } from '../data/securebuild/paymentChecks';
import { FINDINGS, findingInfo } from '../data/securebuild/findings';

// Built by concatenation so no real-looking key sits in the repository.
const SK_LIVE = 'sk_' + 'live_' + 'a1B2c3D4e5F6g7H8i9J0k1L2';
const SK_TEST = 'sk_' + 'test_' + 'z9Y8x7W6v5U4t3S2r1Q0p9O8';

const keys = (findings) => findings.map((f) => f.key);
const byKey = (findings, key) => findings.find((f) => f.key === key);

const UNSIGNED_EXPRESS = `
const express = require('express');
app.post('/webhooks/paystack', express.json(), async (req, res) => {
  if (req.body.event === 'charge.success') await creditWallet(req.body.data.metadata.userId);
  res.sendStatus(200);
});
fetch('https://api.paystack.co/transaction/initialize', { method: 'POST' });
`;

describe('scanPayments — webhook signatures', () => {
  it('flags a Paystack webhook that never checks x-paystack-signature', () => {
    const f = scanPayments([{ path: 'server/routes/pay.js', text: UNSIGNED_EXPRESS }]);
    const hit = byKey(f, 'payments.webhook_unsigned');
    expect(hit.location).toBe('server/routes/pay.js:4');
    expect(hit.evidence).toMatch(/no file we scanned checks the x-paystack-signature/);
  });

  it('flags reading the header without computing the HMAC', () => {
    const text = `${UNSIGNED_EXPRESS}\nconst sig = req.get('x-paystack-signature');`;
    expect(byKey(scanPayments([{ path: 'api/pay.js', text }]), 'payments.webhook_unsigned').evidence).toMatch(/no HMAC-SHA512/);
  });

  it('passes the RIGHT example in every language', () => {
    const item = PAYMENT_ITEMS.find((i) => i.key === 'webhook-signature');
    for (const ex of item.examples.filter((e) => e.label.includes('Paystack'))) {
      const ext = { javascript: 'js', php: 'php', python: 'py' }[ex.lang];
      const found = keys(scanPayments([{ path: `server/webhook.${ext}`, text: ex.right }]));
      expect(found, ex.label).not.toContain('payments.webhook_unsigned');
      expect(found, ex.label).not.toContain('payments.unsafe_signature_compare');
    }
  });

  it('catches the WRONG example in every language', () => {
    const item = PAYMENT_ITEMS.find((i) => i.key === 'webhook-signature');
    for (const ex of item.examples.filter((e) => e.label.includes('Paystack'))) {
      const ext = { javascript: 'js', php: 'php', python: 'py' }[ex.lang];
      expect(keys(scanPayments([{ path: `server/webhook.${ext}`, text: ex.wrong }])), ex.label).toContain('payments.webhook_unsigned');
    }
  });

  it('accepts a signature check that lives in another file', () => {
    const middleware = "const ok = crypto.timingSafeEqual(a, b); const h = crypto.createHmac('sha512', key); req.get('x-paystack-signature');";
    const f = scanPayments([{ path: 'server/routes/pay.js', text: UNSIGNED_EXPRESS }, { path: 'server/verifyPaystack.js', text: middleware }]);
    expect(keys(f)).not.toContain('payments.webhook_unsigned');
  });

  it('ignores webhook handlers in tests and docs', () => {
    expect(keys(scanPayments([{ path: 'tests/webhook.test.js', text: UNSIGNED_EXPRESS }]))).not.toContain('payments.webhook_unsigned');
  });

  it('flags a Flutterwave webhook without verif-hash, and passes one with it', () => {
    const wrong = "const Flutterwave = require('flutterwave-node-v3');\nif (req.body.event === 'charge.completed') markPaid();";
    expect(keys(scanPayments([{ path: 'server/flw.js', text: wrong }]))).toContain('payments.flutterwave_unsigned');
    const item = PAYMENT_ITEMS.find((i) => i.key === 'webhook-signature');
    const right = item.examples.find((e) => e.label === 'Node / Express (Flutterwave)').right;
    expect(keys(scanPayments([{ path: 'server/flw.js', text: `require('flutterwave-node-v3');\n${right}` }]))).not.toContain('payments.flutterwave_unsigned');
  });

  it('flags a signature compared with ===', () => {
    const text = "const hash = crypto.createHmac('sha512', key).update(body).digest('hex');\nif (hash !== req.headers['x-paystack-signature']) return res.sendStatus(401);";
    const hit = byKey(scanPayments([{ path: 'server/hook.js', text }]), 'payments.unsafe_signature_compare');
    expect(hit.location).toBe('server/hook.js:2');
    expect(findingInfo(hit.key).severity).toBe('low');
  });
});

describe('scanPayments — server-side verification', () => {
  it('is high when the backend is in the scan and never verifies', () => {
    const hit = byKey(scanPayments([{ path: 'server/pay.js', text: UNSIGNED_EXPRESS }]), 'payments.no_server_verify');
    expect(hit.severity).toBe('high');
    expect(hit.evidence).toMatch(/server code/);
  });

  it('is medium, and says so, when only checkout code was scanned', () => {
    const text = "import { usePaystackPayment } from 'react-paystack';\nconst config = { publicKey: 'pk_test_x' };";
    const hit = byKey(scanPayments([{ path: 'src/Checkout.jsx', text }]), 'payments.no_server_verify');
    expect(hit.severity).toBe('medium');
    expect(hit.evidence).toMatch(/another repository/);
  });

  it('passes when the verify endpoint is called (every RIGHT example)', () => {
    const item = PAYMENT_ITEMS.find((i) => i.key === 'verify-server-side');
    for (const ex of item.examples) {
      const ext = { javascript: 'js', php: 'php', python: 'py' }[ex.lang];
      expect(keys(scanPayments([{ path: `server/a.${ext}`, text: `${UNSIGNED_EXPRESS}\n${ex.right}` }])), ex.label).not.toContain('payments.no_server_verify');
    }
  });

  it('says nothing about a project that only mentions Paystack in a comment', () => {
    expect(scanPayments([{ path: 'src/app.js', text: '// TODO: add paystack later' }])).toEqual([]);
  });
});

describe('scanPayments — secrets where they do not belong', () => {
  it('flags a payment secret behind a public env prefix, even in .env', () => {
    const f = scanPayments([{ path: '.env', text: 'VITE_PAYSTACK_SECRET_KEY=whatever\nVITE_PAYSTACK_PUBLIC_KEY=pk_test_x' }]);
    const hit = byKey(f, 'payments.secret_env_public');
    expect(hit.evidence).toMatch(/VITE_PAYSTACK_SECRET_KEY/);
    expect(keys(f).filter((k) => k === 'payments.secret_env_public')).toHaveLength(1);
  });

  it('flags a secret key in client code, masked', () => {
    const f = scanPayments([{ path: 'src/components/Pay.jsx', text: `const key = '${SK_TEST}';` }]);
    const hit = byKey(f, 'payments.secret_in_client');
    expect(hit.evidence).not.toContain(SK_TEST);
    expect(hit.evidence).toMatch(/sk_test_••••••O8/);
  });

  it('does not call server code client code', () => {
    expect(isClientFile('server/pay.js', 'const x = 1')).toBe(false);
    expect(isClientFile('src/pay.js', "import PaystackPop from '@paystack/inline-js'")).toBe(true);
    expect(isClientFile('lib/main.dart')).toBe(true);
    expect(keys(scanPayments([{ path: 'server/pay.js', text: `const key = '${SK_TEST}';` }]))).not.toContain('payments.secret_in_client');
  });

  it('flags test keys in production config and live keys in example files, never the key itself', () => {
    const f = scanPayments([
      { path: 'config/production.js', text: `module.exports = { key: '${SK_TEST}' };` },
      { path: '.env.example', text: `PAYSTACK_SECRET_KEY=${SK_LIVE}` },
    ]);
    const hits = f.filter((x) => x.key === 'payments.key_environment_mismatch');
    expect(hits.map((h) => h.location)).toEqual(['config/production.js:1', '.env.example:1']);
    for (const h of hits) expect(h.evidence).not.toMatch(new RegExp(`${SK_LIVE}|${SK_TEST}`));
  });

  it('passes the RIGHT test/live example and placeholders in the WRONG ones', () => {
    for (const item of PAYMENT_ITEMS) {
      for (const ex of item.examples) {
        for (const text of [ex.right, ex.wrong]) {
          const found = keys(scanPayments([{ path: 'config/production.js', text }]));
          expect(found, `${item.key} ${ex.label}`).not.toContain('payments.key_environment_mismatch');
          expect(found).not.toContain('payments.secret_in_client');
        }
      }
    }
  });
});

describe('scanPayments — robustness', () => {
  it('handles empty, odd and huge input without throwing', () => {
    expect(scanPayments(undefined)).toEqual([]);
    expect(scanPayments([null, { path: 'a.js' }, { path: 'b.js', text: '' }])).toEqual([]);
    const many = Array.from({ length: 80 }, (_, i) => ({ path: `src/c${i}.jsx`, text: `x='${SK_TEST}'` }));
    expect(scanPayments(many).length).toBeLessThanOrEqual(30);
  });
});

describe('payment checklist content', () => {
  it('has unique stored keys, weights, and a wrong and right example in Node, Laravel and Django', () => {
    const k = PAYMENT_ITEMS.map((i) => i.key);
    expect(new Set(k).size).toBe(k.length);
    for (const item of PAYMENT_ITEMS) {
      expect(item.key).toMatch(/^[a-z0-9-]{1,40}$/);
      expect(item.weight).toBeGreaterThan(0);
      const labels = item.examples.map((e) => e.label).join(' ');
      for (const stack of ['Node / Express', 'PHP / Laravel', 'Python / Django']) expect(labels, item.key).toContain(stack);
      for (const ex of item.examples) {
        expect(ex.wrong.length, `${item.key} ${ex.label}`).toBeGreaterThan(20);
        expect(ex.right.length).toBeGreaterThan(20);
        expect(ex.wrong).not.toBe(ex.right);
      }
    }
  });

  it('covers the brief: server-only keys, signatures, server verify, amount, idempotency, test/live', () => {
    expect(PAYMENT_ITEMS.map((i) => i.key)).toEqual(['secret-server-only', 'webhook-signature', 'verify-server-side', 'amount-currency', 'idempotency', 'test-live-separation']);
  });

  it('every RIGHT signature example uses a constant-time comparison', () => {
    const item = PAYMENT_ITEMS.find((i) => i.key === 'webhook-signature');
    for (const ex of item.examples) expect(ex.right, ex.label).toMatch(/timingSafeEqual|hash_equals|compare_digest/);
  });

  it('every payment finding has fixes drawn from the checklist', () => {
    const paymentKeys = Object.keys(FINDINGS).filter((k) => k.startsWith('payments.'));
    expect(paymentKeys.length).toBe(7);
    for (const k of paymentKeys) expect(FINDINGS[k].fixes.length, k).toBeGreaterThanOrEqual(3);
    expect(paymentFixes('nope')).toEqual([]);
  });
});
