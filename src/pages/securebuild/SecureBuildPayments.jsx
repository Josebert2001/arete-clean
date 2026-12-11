import { CreditCard } from 'lucide-react';
import { PAYMENT_ITEMS, FINDING_ITEM } from '../../data/securebuild/paymentChecks';
import ChecklistPage from '../../components/securebuild/ChecklistPage';

const COPY = {
  eyebrow: 'Paystack · Flutterwave',
  title: 'Payment checks',
  intro: (project, total) => `The ${total} mistakes that most often cost Nigerian products real money: leaked secret keys, fake webhooks, payments trusted from the browser, wrong amounts, double credits and test keys in production. Answer for ${project.name}; open any check for wrong and right code in Node/Express, Laravel and Django. Answers save as you go.`,
  noScan: 'Upload your code or connect a GitHub repo on the project page, and the scan will check your payment code too.',
  clean: 'Your latest code scan found no payment problems in the code it was given. Your answers still matter: a backend in another repository is invisible to it.',
  footnote: 'Provider details were checked against Paystack’s and Flutterwave’s public documentation. Check their current docs before you ship a change.',
  Icon: CreditCard,
};

// /securebuild/projects/:id/payments — the Paystack / Flutterwave checklist.
export default function SecureBuildPayments() {
  return <ChecklistPage checklist="payments" checkType="payments" items={PAYMENT_ITEMS} findingItem={FINDING_ITEM} idPrefix="sb-pay" copy={COPY} />;
}
