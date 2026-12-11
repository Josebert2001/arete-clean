import { ArrowRight, ShieldCheck, Search, Wrench, FileText, AlertTriangle, Scale } from 'lucide-react';
import { SECUREBUILD_SIGN_IN } from '../../utils/learningEntry';

export const SECUREBUILD_TITLE = 'SecureBuild — a free security check for Nigerian builders | Areté';
export const SECUREBUILD_DESCRIPTION = 'Check your web app, API or IoT project for common security mistakes, get plain-English fixes, and work through an NDPA readiness checklist. Free, owner-verified, passive checks only.';

// Every figure here carries its source and date. Nothing from the synthetic
// research dataset is published (decision of 5 Dec 2026): a percentage drawn
// from made-up records would read as a finding. Add a figure only with a
// source a reader can open.
const LANDING_FACTS = [
  {
    figure: '4,906',
    text: 'attempted cyberattacks per Nigerian organisation per week in August 2026 — more than twice the global average of 2,422.',
    source: 'Check Point Research, via Nairametrics (Sep 2026)',
    href: 'https://nairametrics.com/2026/09/12/nigeria-records-4906-weekly-cyberattacks-as-threats-rise-45/',
  },
  {
    figure: '₦766.2m',
    text: 'fine the Nigeria Data Protection Commission imposed on MultiChoice Nigeria for breaching the NDPA, including unlawful cross-border transfers.',
    source: 'Nairametrics (Jul 2025)',
    href: 'https://nairametrics.com/2025/07/06/ndpc-fines-multichoice-nigeria-n766-2-million-for-violating-ndp-act/',
  },
  {
    figure: '1,369',
    text: 'organisations the NDPC put under investigation for NDPA compliance — most of them banks, insurers, pension firms and gaming operators.',
    source: 'Nairametrics (Aug 2025)',
    href: 'https://nairametrics.com/2025/08/25/ndpc-launches-probe-into-1369-nigerian-companies-over-data-privacy-violations',
  },
  {
    figure: '~846,000',
    text: 'people whose data was reportedly exposed by one unsecured MongoDB database behind the iCredit loan app — a basic misconfiguration.',
    source: 'Cybernews research, reported by Technext (Oct 2024)',
    href: 'https://technext24.com/2024/10/14/bestfin-data-leak-breach-of-data-privacy/',
  },
];

const STEPS = [
  [ShieldCheck, 'Prove it is yours', 'Add a DNS record or a small file to your site. We never check a site its owner has not verified.'],
  [Search, 'Run the free checks', 'HTTPS and certificate, security headers, cookie flags, exposed files like .env and .git, vulnerable dependencies and leaked keys in your code.'],
  [Wrench, 'Fix it, step by step', 'Every finding explains the risk in plain English and shows the fix for React, Node/Express, Django, Laravel and Flutter.'],
  [FileText, 'Check NDPA readiness', 'A plain-English checklist for the Nigeria Data Protection Act 2023, with templates, and a PDF report you can share.'],
];

// Also rendered at build time (scripts/prerender.mjs): no hooks, no context,
// no router — plain <a>. The live page passes `startHref` for a signed-in user.
export default function SecureBuildLanding({ startHref = SECUREBUILD_SIGN_IN }) {
  return (
    <div className="max-w-6xl mx-auto px-5 sm:px-6">
      <section className="py-12 sm:py-20 max-w-3xl">
        <p className="flex items-center gap-2 text-xs font-mono uppercase tracking-widest text-rust mb-5"><ShieldCheck size={16} /> Areté · SecureBuild</p>
        <h1 className="display-heading text-4xl sm:text-6xl text-ink leading-tight mb-5">Build it. Break it.<br /><span className="text-rust">Secure it.</span></h1>
        <p className="text-lg text-coffee-700 leading-relaxed mb-7">
          Most Nigerian startups, freelancers and hardware makers ship without a security check — not because they don’t care,
          but because nobody showed them the steps and a professional test is out of reach. SecureBuild runs the common checks
          for free and tells you exactly how to fix what it finds.
        </p>
        <div className="flex flex-wrap gap-3">
          <a href={startHref} className="btn-primary">Start a free audit <ArrowRight size={16} /></a>
          <a href="#how" className="btn-ghost">How it works</a>
        </div>
        <p className="text-xs text-coffee-600 mt-4">Google or email sign-in · No card needed</p>
        <p className="text-sm text-coffee-700 mt-6 flex items-start gap-2">
          <AlertTriangle size={16} className="text-rust shrink-0 mt-0.5" aria-hidden="true" />
          <span>Already hacked, or leaked a key? <a href="/securebuild/incident" className="underline underline-offset-2 font-medium text-ink">Open the incident playbook</a> — no sign-in needed.</span>
        </p>
        <p className="text-sm text-coffee-700 mt-2">
          Studying security on Areté? <a href="/securebuild/auditors" className="underline underline-offset-2 font-medium text-ink">Become a SecureBuild student auditor</a>.
        </p>
      </section>

      <section aria-labelledby="sb-facts" className="pb-12 sm:pb-16">
        <h2 id="sb-facts" className="sr-only">Why it matters</h2>
        <div className="grid sm:grid-cols-2 gap-4">
          {LANDING_FACTS.map((f) => (
            <figure key={f.figure} className="bg-paper border border-coffee-200 rounded-xl p-5">
              <p className="font-display text-3xl font-bold text-ink mb-2">{f.figure}</p>
              <p className="text-coffee-700 leading-relaxed text-sm mb-3">{f.text}</p>
              <figcaption className="text-xs text-coffee-600">
                Source: <a href={f.href} rel="noopener noreferrer" target="_blank" className="underline underline-offset-2">{f.source}</a>
              </figcaption>
            </figure>
          ))}
        </div>
      </section>

      <section id="how" className="pb-12 sm:pb-16 scroll-mt-24">
        <h2 className="display-heading text-3xl sm:text-4xl text-ink mb-6">How it works</h2>
        <ol className="border-t border-coffee-200">
          {STEPS.map(([Icon, title, body], i) => (
            <li key={title} className="grid grid-cols-[2.5rem_1fr] gap-3 py-6 border-b border-coffee-200">
              <span className="font-mono text-sm text-rust pt-1">0{i + 1}</span>
              <div>
                <h3 className="font-display text-xl font-bold text-ink mb-1 flex items-center gap-2"><Icon size={18} className="text-moss" /> {title}</h3>
                <p className="text-coffee-700 leading-relaxed">{body}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section className="grid md:grid-cols-2 gap-5 pb-14 sm:pb-20">
        <div className="bg-rust/5 border border-rust/30 rounded-2xl p-6">
          <h2 className="font-display text-xl font-bold text-ink mb-3 flex items-center gap-2"><Scale size={18} className="text-rust" /> Only check what you own</h2>
          <p className="text-coffee-700 leading-relaxed text-sm">
            Probing a computer system without the owner’s permission can be a criminal offence under Nigeria’s
            Cybercrimes (Prohibition, Prevention, etc.) Act 2015, as amended in 2024. That is why SecureBuild only
            checks a site after you prove you control it, and why its checks are passive: it reads what your site
            already shows any visitor and never tries to break in.
          </p>
        </div>
        <div className="bg-paper border border-coffee-200 rounded-2xl p-6">
          <h2 className="font-display text-xl font-bold text-ink mb-3 flex items-center gap-2"><AlertTriangle size={18} className="text-ember" /> What a free scan is not</h2>
          <p className="text-coffee-700 leading-relaxed text-sm">
            Automated checks catch common, costly mistakes. They are not a penetration test and cannot prove a product
            is secure. The NDPA checklist is guidance, not legal advice. SecureBuild is part of Areté, an independent
            learning project; it is not run or endorsed by the University of Uyo or any regulator.
          </p>
        </div>
      </section>
    </div>
  );
}
