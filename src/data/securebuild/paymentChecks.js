// SecureBuild payment checks — Paystack and Flutterwave, the way Nigerian
// products actually take money. Each item: what to check, why it matters in
// plain English, and a WRONG and a RIGHT example in Node/Express,
// PHP/Laravel and Python/Django. The scanner's payment findings
// (findings.js) reuse the RIGHT examples as their fixes, so the two never
// disagree.
//
// `key`s are stored in sb_checklist_answers (checklist 'payments') — add new
// ones, never rename. Placeholder keys are written `sk_live_...` so no example
// can be mistaken for, or flagged as, a real key.
//
// Provider facts used here (check them against the provider's docs when you
// change an example): Paystack signs webhooks with x-paystack-signature, the
// HMAC-SHA512 of the raw request body keyed with your secret key, and
// verifies a payment at GET https://api.paystack.co/transaction/verify/:reference
// (amount in kobo). Flutterwave's v3 webhooks carry verif-hash, the secret
// hash you set in its dashboard, and verify a payment at
// GET https://api.flutterwave.com/v3/transactions/:id/verify.

export const PAYMENT_ITEMS = [
  {
    key: 'secret-server-only',
    weight: 3,
    title: 'Secret keys live only on your server',
    question: 'Are your Paystack/Flutterwave secret keys used only by server code — never in the website\'s JavaScript, a mobile app, or a VITE_ / NEXT_PUBLIC_ / REACT_APP_ variable?',
    explain: 'A secret key (sk_live_…, FLWSECK-…) can refund, transfer and read every transaction on your account. Anything in a website\'s JavaScript or a mobile app can be read by anyone who opens it, and bundlers copy every VITE_, NEXT_PUBLIC_ and REACT_APP_ variable into the code visitors download. The browser or app should only ever hold the public key (pk_…, FLWPUBK-…) and talk to your server.',
    examples: [
      {
        label: 'Node / Express',
        lang: 'javascript',
        wrong: `// React component — this key is now in every visitor's browser
const res = await fetch('https://api.paystack.co/transaction/initialize', {
  method: 'POST',
  headers: { Authorization: 'Bearer sk_live_...', 'Content-Type': 'application/json' },
  body: JSON.stringify({ email, amount: price * 100 }),
});`,
        right: `// Server: the only place the secret key is used.
// The price comes from your database, never from the browser.
app.post('/api/checkout', requireUser, async (req, res) => {
  const order = await Order.createPending(req.user.id, req.body.planId);
  const r = await fetch('https://api.paystack.co/transaction/initialize', {
    method: 'POST',
    headers: {
      Authorization: \`Bearer \${process.env.PAYSTACK_SECRET_KEY}\`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ email: req.user.email, amount: order.amountKobo, reference: order.reference }),
  });
  if (!r.ok) return res.status(502).json({ error: 'Could not start the payment' });
  const { data } = await r.json();
  res.json({ authorizationUrl: data.authorization_url }); // the browser redirects here
});`,
      },
      {
        label: 'PHP / Laravel',
        lang: 'php',
        wrong: `// resources/js/checkout.js (or a Blade view) — shipped to the browser
const key = "{{ config('services.paystack.secret') }}";`,
        right: `// routes/web.php → CheckoutController@store (server only)
public function store(Request $request)
{
    $order = Order::createPending($request->user(), $request->input('plan_id'));

    $data = Http::withToken(config('services.paystack.secret'))
        ->post('https://api.paystack.co/transaction/initialize', [
            'email' => $request->user()->email,
            'amount' => $order->amount_kobo,
            'reference' => $order->reference,
        ])
        ->throw()
        ->json('data');

    return redirect()->away($data['authorization_url']);
}`,
      },
      {
        label: 'Python / Django',
        lang: 'python',
        wrong: `# A template that renders the secret into the page
<script>const PAYSTACK_KEY = "{{ settings.PAYSTACK_SECRET_KEY }}";</script>`,
        right: `# views.py — server only
@login_required
@require_POST
def checkout(request):
    order = Order.create_pending(request.user, request.POST["plan_id"])
    resp = requests.post(
        "https://api.paystack.co/transaction/initialize",
        headers={"Authorization": f"Bearer {settings.PAYSTACK_SECRET_KEY}"},
        json={"email": request.user.email, "amount": order.amount_kobo, "reference": order.reference},
        timeout=15,
    )
    resp.raise_for_status()
    return redirect(resp.json()["data"]["authorization_url"])`,
      },
    ],
  },
  {
    key: 'webhook-signature',
    weight: 3,
    title: 'Every webhook is checked before you trust it',
    question: 'Does your webhook endpoint reject any request whose signature does not match — Paystack\'s x-paystack-signature (HMAC-SHA512) or Flutterwave\'s verif-hash?',
    explain: 'Your webhook URL is just a public address. Without a signature check, anyone can send it a fake "charge.success" and get credited for free. Paystack signs the raw request body with your secret key (HMAC-SHA512) in the x-paystack-signature header; Flutterwave sends the secret hash you set in its dashboard in verif-hash. Compute or compare it on your server with a constant-time comparison, and reject anything that does not match. (Flutterwave accounts on its newer API version sign webhooks differently — follow its webhook docs for your version.)',
    examples: [
      {
        label: 'Node / Express (Paystack)',
        lang: 'javascript',
        wrong: `app.post('/webhooks/paystack', express.json(), async (req, res) => {
  const event = req.body; // anyone can send this
  if (event.event === 'charge.success') {
    await creditWallet(event.data.metadata.userId, event.data.amount);
  }
  res.sendStatus(200);
});`,
        right: `const crypto = require('crypto');

// express.raw: the HMAC is over the exact bytes Paystack sent
app.post('/webhooks/paystack', express.raw({ type: 'application/json' }), async (req, res) => {
  const signature = req.get('x-paystack-signature') || '';
  const expected = crypto
    .createHmac('sha512', process.env.PAYSTACK_SECRET_KEY)
    .update(req.body)
    .digest('hex');
  const valid = signature.length === expected.length &&
    crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expected));
  if (!valid) return res.sendStatus(401);

  const event = JSON.parse(req.body.toString('utf8'));
  res.sendStatus(200); // acknowledge quickly; Paystack retries slow endpoints
  if (event.event === 'charge.success') {
    await settlePayment(event.data.reference); // verifies with Paystack first
  }
});`,
      },
      {
        label: 'PHP / Laravel (Paystack)',
        lang: 'php',
        wrong: `public function handle(Request $request)
{
    if ($request->input('event') === 'charge.success') {
        Wallet::credit($request->input('data.metadata.user_id'), $request->input('data.amount'));
    }
    return response('', 200);
}`,
        right: `// Exclude this route from CSRF in your middleware config (it has no session).
public function handle(Request $request)
{
    $signature = (string) $request->header('x-paystack-signature');
    $expected = hash_hmac('sha512', $request->getContent(), config('services.paystack.secret'));

    if (! hash_equals($expected, $signature)) {
        abort(401);
    }

    if ($request->input('event') === 'charge.success') {
        SettlePayment::dispatch($request->input('data.reference')); // verifies with Paystack first
    }

    return response('', 200);
}`,
      },
      {
        label: 'Python / Django (Paystack)',
        lang: 'python',
        wrong: `@csrf_exempt
def paystack_webhook(request):
    event = json.loads(request.body)
    if event["event"] == "charge.success":
        credit_wallet(event["data"]["metadata"]["user_id"], event["data"]["amount"])
    return HttpResponse(status=200)`,
        right: `import hashlib, hmac, json
from django.conf import settings

@csrf_exempt
@require_POST
def paystack_webhook(request):
    signature = request.headers.get("x-paystack-signature", "")
    expected = hmac.new(
        settings.PAYSTACK_SECRET_KEY.encode(), request.body, hashlib.sha512
    ).hexdigest()
    if not hmac.compare_digest(expected, signature):
        return HttpResponse(status=401)

    event = json.loads(request.body)
    if event.get("event") == "charge.success":
        settle_payment(event["data"]["reference"])  # verifies with Paystack first
    return HttpResponse(status=200)`,
      },
      {
        label: 'Node / Express (Flutterwave)',
        lang: 'javascript',
        wrong: `app.post('/webhooks/flutterwave', express.json(), async (req, res) => {
  if (req.body.data.status === 'successful') await markPaid(req.body.data.tx_ref);
  res.sendStatus(200);
});`,
        right: `const crypto = require('crypto');

app.post('/webhooks/flutterwave', express.json(), async (req, res) => {
  const received = req.get('verif-hash') || '';
  const expected = process.env.FLW_SECRET_HASH || ''; // the hash you set in the dashboard
  const valid = expected.length > 0 && received.length === expected.length &&
    crypto.timingSafeEqual(Buffer.from(received), Buffer.from(expected));
  if (!valid) return res.sendStatus(401);

  res.sendStatus(200);
  if (req.body.event === 'charge.completed') {
    await settleFlutterwave(req.body.data.id); // verifies by transaction id first
  }
});`,
      },
      {
        label: 'PHP / Laravel (Flutterwave)',
        lang: 'php',
        wrong: `if ($request->input('data.status') === 'successful') {
    Order::where('reference', $request->input('data.tx_ref'))->update(['paid' => true]);
}`,
        right: `$received = (string) $request->header('verif-hash');
$expected = (string) config('services.flutterwave.secret_hash');

if ($expected === '' || ! hash_equals($expected, $received)) {
    abort(401);
}

if ($request->input('event') === 'charge.completed') {
    SettleFlutterwave::dispatch($request->input('data.id')); // verifies by id first
}
return response('', 200);`,
      },
      {
        label: 'Python / Django (Flutterwave)',
        lang: 'python',
        wrong: `if payload["data"]["status"] == "successful":
    Order.objects.filter(reference=payload["data"]["tx_ref"]).update(paid=True)`,
        right: `received = request.headers.get("verif-hash", "")
expected = settings.FLW_SECRET_HASH
if not expected or not hmac.compare_digest(expected, received):
    return HttpResponse(status=401)

payload = json.loads(request.body)
if payload.get("event") == "charge.completed":
    settle_flutterwave(payload["data"]["id"])  # verifies by id first
return HttpResponse(status=200)`,
      },
    ],
  },
  {
    key: 'verify-server-side',
    weight: 3,
    title: 'Payment is verified with the provider before you give value',
    question: 'Before you credit a wallet, ship an order or unlock a feature, does your server ask Paystack/Flutterwave\'s verify endpoint whether the payment really succeeded?',
    explain: 'The redirect back to your site and the popup\'s onSuccess callback happen in the user\'s browser, which they control: anyone can call your "payment done" endpoint with a made-up reference. Only your server asking the provider directly — Paystack\'s transaction/verify, Flutterwave\'s transactions/:id/verify — tells you the truth. Do it on the webhook and on the redirect, then settle once.',
    examples: [
      {
        label: 'Node / Express',
        lang: 'javascript',
        wrong: `// Frontend popup
onSuccess: (tx) => fetch('/api/orders/mark-paid', {
  method: 'POST',
  body: JSON.stringify({ orderId, reference: tx.reference }),
});

// Backend — trusts whatever the browser says
app.post('/api/orders/mark-paid', async (req, res) => {
  await Order.updateOne({ _id: req.body.orderId }, { paid: true });
  res.json({ ok: true });
});`,
        right: `async function settlePayment(reference) {
  const r = await fetch(
    \`https://api.paystack.co/transaction/verify/\${encodeURIComponent(reference)}\`,
    { headers: { Authorization: \`Bearer \${process.env.PAYSTACK_SECRET_KEY}\` } },
  );
  if (!r.ok) throw new Error(\`Paystack verify failed: \${r.status}\`);
  const { data } = await r.json();
  if (data.status !== 'success') return;          // not paid (yet)

  const order = await Order.findOne({ reference });
  if (!order) return;                              // not one of ours
  if (data.amount !== order.amountKobo || data.currency !== order.currency) {
    return flagForReview(order, data);            // see "amount and currency"
  }
  await grantValueOnce(order);                     // see "settle once"
}`,
      },
      {
        label: 'PHP / Laravel',
        lang: 'php',
        wrong: `// PaymentController@callback
public function callback(Request $request)
{
    Order::where('reference', $request->query('reference'))->update(['status' => 'paid']);
    return redirect('/thank-you');
}`,
        right: `public function settle(string $reference): void
{
    $data = Http::withToken(config('services.paystack.secret'))
        ->get('https://api.paystack.co/transaction/verify/'.rawurlencode($reference))
        ->throw()
        ->json('data');

    if ($data['status'] !== 'success') {
        return;
    }

    $order = Order::where('reference', $reference)->first();
    if (! $order) {
        return;
    }
    if ((int) $data['amount'] !== $order->amount_kobo || $data['currency'] !== $order->currency) {
        report(new PaymentMismatch($order, $data));
        return;
    }
    $order->settleOnce();
}`,
      },
      {
        label: 'Python / Django',
        lang: 'python',
        wrong: `def payment_callback(request):
    Order.objects.filter(reference=request.GET["reference"]).update(status="paid")
    return redirect("thank-you")`,
        right: `from urllib.parse import quote

def settle_payment(reference):
    resp = requests.get(
        f"https://api.paystack.co/transaction/verify/{quote(reference)}",
        headers={"Authorization": f"Bearer {settings.PAYSTACK_SECRET_KEY}"},
        timeout=15,
    )
    resp.raise_for_status()
    data = resp.json()["data"]
    if data["status"] != "success":
        return

    order = Order.objects.filter(reference=reference).first()
    if order is None:
        return
    if data["amount"] != order.amount_kobo or data["currency"] != order.currency:
        log_mismatch(order, data)
        return
    settle_once(order)`,
      },
    ],
  },
  {
    key: 'amount-currency',
    weight: 2,
    title: 'Amount and currency are checked against your own order',
    question: 'When you verify a payment, do you compare the amount (in kobo) and the currency the provider reports with the order in your database?',
    explain: 'A "successful" payment is not proof of a correct one. If the browser chooses the price, someone pays ₦100 for a ₦100,000 plan and the verify call still says success. Set the price on your server, store it on the order, and compare it — and the currency — with what the provider reports. Paystack amounts are in kobo (₦2,500 = 250000).',
    examples: [
      {
        label: 'Node / Express',
        lang: 'javascript',
        wrong: `// The amount comes from the request body
const amount = req.body.amount;
await initializePayment({ email, amount });
// ...and later only status is checked
if (data.status === 'success') await grantPlan(user);`,
        right: `const PRICES_KOBO = { semester: 250000 }; // server-side price list

const order = await Order.create({
  userId: user.id, plan: 'semester',
  amountKobo: PRICES_KOBO.semester, currency: 'NGN', reference: newReference(),
});

// after verify:
const paidInFull = data.status === 'success' &&
  data.amount === order.amountKobo &&
  data.currency === order.currency;
if (!paidInFull) return flagForReview(order, data);`,
      },
      {
        label: 'PHP / Laravel',
        lang: 'php',
        wrong: `$amount = $request->input('amount'); // chosen by the browser`,
        right: `$paidInFull = $data['status'] === 'success'
    && (int) $data['amount'] === $order->amount_kobo
    && $data['currency'] === $order->currency;

if (! $paidInFull) {
    report(new PaymentMismatch($order, $data));
    return;
}`,
      },
      {
        label: 'Python / Django',
        lang: 'python',
        wrong: `amount = int(request.POST["amount"])  # chosen by the browser`,
        right: `paid_in_full = (
    data["status"] == "success"
    and data["amount"] == order.amount_kobo
    and data["currency"] == order.currency
)
if not paid_in_full:
    log_mismatch(order, data)
    return`,
      },
    ],
  },
  {
    key: 'idempotency',
    weight: 3,
    title: 'Each payment is settled exactly once',
    question: 'If the same payment arrives twice — the webhook retries, and the redirect also fires — is the customer credited only once?',
    explain: 'Providers retry webhooks until you answer 200, and the redirect and the webhook usually both arrive. Code that credits on every event pays out twice, three times, or more. Make the payment reference unique in your database and settle in one transaction that only moves an order from "pending" to "paid" once.',
    examples: [
      {
        label: 'Node / Express',
        lang: 'javascript',
        wrong: `if (event.event === 'charge.success') {
  // runs again on every retry, and again on the redirect
  await Wallet.increment(userId, event.data.amount);
}`,
        right: `// orders.reference is UNIQUE. One transaction: flip pending → paid, then credit.
async function grantValueOnce(order) {
  await db.transaction(async (tx) => {
    const { rowCount } = await tx.query(
      "UPDATE orders SET status = 'paid', paid_at = now() WHERE id = $1 AND status = 'pending'",
      [order.id],
    );
    if (rowCount === 0) return; // already settled
    await tx.query(
      'UPDATE wallets SET balance = balance + $1 WHERE user_id = $2',
      [order.amountKobo, order.userId],
    );
  });
}`,
      },
      {
        label: 'PHP / Laravel',
        lang: 'php',
        wrong: `if ($event === 'charge.success') {
    $user->wallet()->increment('balance', $amount); // every retry credits again
}`,
        right: `DB::transaction(function () use ($order) {
    $updated = Order::whereKey($order->id)
        ->where('status', 'pending')
        ->update(['status' => 'paid', 'paid_at' => now()]);

    if ($updated === 0) {
        return; // already settled
    }

    $order->user->wallet()->increment('balance', $order->amount_kobo);
});`,
      },
      {
        label: 'Python / Django',
        lang: 'python',
        wrong: `if event["event"] == "charge.success":
    wallet.balance += event["data"]["amount"]  # every retry credits again
    wallet.save()`,
        right: `from django.db import transaction
from django.db.models import F
from django.utils import timezone

def settle_once(order):
    with transaction.atomic():
        updated = Order.objects.filter(pk=order.pk, status="pending").update(
            status="paid", paid_at=timezone.now()
        )
        if updated == 0:
            return  # already settled
        Wallet.objects.filter(user=order.user).update(balance=F("balance") + order.amount_kobo)`,
      },
    ],
  },
  {
    key: 'test-live-separation',
    weight: 2,
    title: 'Test keys and live keys never mix',
    question: 'Do your development and staging environments use only test keys, production use only live keys, and does the app refuse to start with the wrong kind?',
    explain: 'A live key on a laptop or staging server is one more place it can leak from; a test key in production silently "accepts" payments that never happen. Keep each key in its own environment\'s settings and check at start-up that the key matches the environment.',
    examples: [
      {
        label: 'Node / Express',
        lang: 'javascript',
        wrong: `// config.js, committed and used everywhere
module.exports = { paystackSecret: 'sk_live_...' };`,
        right: `const key = process.env.PAYSTACK_SECRET_KEY || '';
const expected = process.env.NODE_ENV === 'production' ? 'sk_live_' : 'sk_test_';
if (!key.startsWith(expected)) {
  throw new Error(\`PAYSTACK_SECRET_KEY must be a \${expected} key when NODE_ENV=\${process.env.NODE_ENV}\`);
}`,
      },
      {
        label: 'PHP / Laravel',
        lang: 'php',
        wrong: `// config/services.php
'paystack' => ['secret' => 'sk_live_...'],`,
        right: `// AppServiceProvider::boot()
$key = (string) config('services.paystack.secret');
$expected = app()->isProduction() ? 'sk_live_' : 'sk_test_';

if (! str_starts_with($key, $expected)) {
    throw new RuntimeException("The Paystack key must start with {$expected} in this environment.");
}`,
      },
      {
        label: 'Python / Django',
        lang: 'python',
        wrong: `# settings.py
PAYSTACK_SECRET_KEY = "sk_live_..."`,
        right: `import os
from django.core.exceptions import ImproperlyConfigured

PAYSTACK_SECRET_KEY = os.environ["PAYSTACK_SECRET_KEY"]
_expected = "sk_test_" if DEBUG else "sk_live_"
if not PAYSTACK_SECRET_KEY.startswith(_expected):
    raise ImproperlyConfigured(f"PAYSTACK_SECRET_KEY must start with {_expected} here")`,
      },
    ],
  },
];

export function paymentItem(key) {
  return PAYMENT_ITEMS.find((i) => i.key === key) ?? null;
}

/** The RIGHT examples of one item, shaped as finding fixes. */
export function paymentFixes(key) {
  return (paymentItem(key)?.examples ?? []).map(({ label, lang, right }) => ({ label, lang, code: right }));
}

/** Which checklist item each scanner payment finding is evidence against. */
export const FINDING_ITEM = {
  'payments.webhook_unsigned': 'webhook-signature',
  'payments.flutterwave_unsigned': 'webhook-signature',
  'payments.unsafe_signature_compare': 'webhook-signature',
  'payments.no_server_verify': 'verify-server-side',
  'payments.secret_env_public': 'secret-server-only',
  'payments.secret_in_client': 'secret-server-only',
  'payments.key_environment_mismatch': 'test-live-separation',
};

const ANSWERED = ['yes', 'no', 'not_sure'];
const obj = (a) => (a && typeof a === 'object' ? a : {});

/**
 * How much of the checklist is in place: items answered Yes, counted and
 * weighted. "No", "Not sure" and unanswered all count as not in place.
 * @param {Record<string, string>} answers  item key → 'yes' | 'no' | 'not_sure'
 */
export function paymentScore(answers) {
  const a = obj(answers);
  const total = PAYMENT_ITEMS.reduce((s, i) => s + i.weight, 0);
  const got = PAYMENT_ITEMS.reduce((s, i) => s + (a[i.key] === 'yes' ? i.weight : 0), 0);
  return {
    inPlace: PAYMENT_ITEMS.filter((i) => a[i.key] === 'yes').length,
    answered: PAYMENT_ITEMS.filter((i) => ANSWERED.includes(a[i.key])).length,
    total: PAYMENT_ITEMS.length,
    score: Math.round((100 * got) / total),
  };
}

/**
 * What to fix first: a known "No" before a "Not sure" before an unanswered
 * item, heaviest first within each.
 */
export function paymentGaps(answers) {
  const a = obj(answers);
  const rank = (k) => ({ no: 0, not_sure: 1 }[a[k]] ?? 2);
  return PAYMENT_ITEMS
    .filter((i) => a[i.key] !== 'yes')
    .sort((x, y) => rank(x.key) - rank(y.key) || y.weight - x.weight);
}
