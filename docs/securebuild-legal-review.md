# SecureBuild legal review — 6 December 2026

> **Update, 9 December 2026:** student reviews launch **free** (a pilot) until the business is registered, Paystack is live and the Terms have had a legal read. The ₦7,000 / 60% plan is recorded as `plannedPriceKobo` in `src/data/plans.js`. While reviews are free, the consumer-law, refund and auditor-tax questions below matter only once charging starts. Items 4 and 5 of section 4 are now done in code.

This is a non-lawyer review of every piece of legal wording in SecureBuild,
done before paid student reviews (₦7,000, 60% to the auditor) go on sale. It
checks the wording against the law as far as public sources allow, fixes what
could be fixed in the code, and lists what still needs a qualified Nigerian
lawyer. **It is not legal advice and does not replace that lawyer's review.**

Primary statute texts (on cert.gov.ng, ndpc.gov.ng and fccpc.gov.ng) could not
be opened from the build environment, so each point below was checked against
at least two independent secondary sources (law-firm notes and commentary). The
sources are listed at the end. Where they disagree, this file says so.

## 1. Statute references checked

| Where | Claim | Result |
|---|---|---|
| NDPA checklist, playbook | NDPA 2023 s.40: notify the NDPC within 72 hours of becoming aware of a breach likely to risk people's rights and freedoms; tell affected people when the risk is high | **Confirmed** (s.40(2), s.40(3)) |
| NDPA checklist | s.25 lawful bases (consent, contract, legal obligation, vital interests, public interest, legitimate interests) | **Confirmed** |
| NDPA checklist | s.26 consent: freely given, informed, silence is not consent, withdrawal explained before consent | **Confirmed** |
| NDPA checklist | s.27 privacy notice before collection | **Confirmed** |
| NDPA checklist | s.28 impact assessment before high-risk processing | **Confirmed**. One compliance guide wrongly calls it s.29 |
| NDPA checklist | s.29 processors under a written agreement | **Confirmed** (s.29(2)) |
| NDPA checklist | s.30 sensitive personal data | **Confirmed** |
| NDPA checklist | s.31 children: a parent's or guardian's consent, and age verification | **Confirmed**, but the age is disputed. Commentators say under 18 (Child Rights Act); one guide and the older Implementation Framework use 13. **Wording changed** so it no longer says "the NDPA treats anyone under 18 as a child". It now advises treating under-18s as children, citing the Child Rights Act |
| NDPA checklist | s.39 security measures | **Confirmed** |
| NDPA checklist | ss.41–43 cross-border transfers | **Confirmed**. Some guides say ss.41–42; the GAID's own checklist says ss.41–43 |
| NDPA checklist | s.48 fines: the greater of ₦10m or 2% of turnover for controllers of major importance; ₦2m or 2% otherwise | **Confirmed**. The ₦50m figure some guides quote has no statutory source; SecureBuild does not use it |
| NDPA checklist | ss.32 and 44 (data protection officer, major importance) | **Not confirmed** from a source text. Plausible; ask the lawyer |
| Incident playbook | Cybercrimes (Amendment) Act 2024, s.21: report attacks within 72 hours through your sector CERT/SOC, which reports on to the national CERT | **Confirmed**. Sources differ on whether the clock runs from *detection* or *occurrence*. The playbook says "from when you became aware", which matches the detection reading. Not reporting is an offence (reported penalty: a ₦2m fine and possible loss of internet service) |
| Incident playbook | ngCERT: `cert.gov.ng/incident-report`, `incident@cert.gov.ng` | **Not re-checked**: the site cannot be reached from here. Check it in a browser before launch |
| Scan consent, Terms | Testing a system without permission can be an offence under the Cybercrimes Act | **Consistent** with the Act's unlawful-access offence (s.6). Exact section not re-checked |

## 2. Consumer law (FCCPA 2018) and Paystack

Charging builders makes them consumers under the Federal Competition and
Consumer Protection Act 2018. Sources agree on the substance; their section
numbers vary slightly:

- **Clear price before payment** (reported as s.115). The price is shown on the request form and at Paystack checkout. ✔
- **A "no refunds" policy is widely treated as void** (cancellation with a refund, reported as s.120; unfair terms that waive consumer rights, ss.127–129). A Lagos court is reported to have struck down a transport operator's no-refund policy. **Added a refund policy** (below). A test fails the build if "no refunds", "non-refundable" or "all sales are final" ever appears in the Terms.
- **Blanket liability exclusions** are at risk under the same unfair-terms sections. **Added** a cap (liability limited to what was paid) and a sentence keeping every FCCPA/NDPA right that cannot be excluded.
- **Paystack** asks for a website and contact details at activation. Card networks and other processors also expect visible terms, a privacy policy, a refund policy and contact details. All four are now on the site.

### The refund policy (drafted default — confirm it)

Written in `src/data/securebuild/reviewTerms.js` (`REVIEW_REFUND`), shown in Terms §9 and summarised beside the price:

1. Ask before a reviewer picks the request up → full refund.
2. No review delivered within **21 days** of paying → full refund on request.
3. The review does not do what is described (ignores the shared material, is empty, or is about something else) → report it within **14 days** → it is rewritten by another reviewer, or refunded in full.
4. Disagreeing with the opinion is not, on its own, grounds for a refund.
5. Refunds go back through Paystack. The builder emails their payment reference.

The 21 and 14 days were my choice. Change them in `reviewTerms.js` and every page follows.

## 3. Changes made in this review

- **Terms of Service:** new §8 *SecureBuild security checks* (only scan what you own or may test; passive but real requests; results are not a guarantee; the badge's one claim; guidance is not legal advice; research use), §9 *Student reviews* (what is bought, the price, timing, refunds), §10 *Student auditors* (18+, the rules, 60% pay, not employment, own taxes, authorship). Also the liability cap, the FCCPA/NDPA carve-out, and OSV.dev/GitHub in the third-party list. Sections renumbered.
- **Privacy Policy:** a SecureBuild section covering what is stored, sent and shared at each step. Also: a new *Why we use it* section with the lawful bases (NDPA s.27 asks for them); a note that several providers process data outside Nigeria; the full set of rights plus the right to complain to the NDPC; and the Security Advisor added to the Groq, Gemini and OpenRouter rows.
- **Onboarding notice:** the "about you" questions now say plainly that answers are exported for research under a random record number and may be published as anonymous totals, with a link to the Privacy Policy.
- **Auditors:** a sixth commitment, "I am 18 or older" (a minor's contract is voidable, and auditors are now paid). The pay line and the "not an employee" status appear on the programme page.
- **Builder's request panel:** the refund summary and a link to Terms §9 sit beside the price. A paid, unclaimed request says how to get it cancelled and refunded.
- **NDPA privacy template:** no longer states "we use encryption in transit, restricted access and regular security checks" as fact. That sentence is now a bracketed prompt to describe only what the builder actually does, because a template that asserts security measures can turn into a false representation.
- **Right to erasure gap fixed:** deleting a project or an account removed the database rows but left the PDF reports in storage. The daily cron now deletes any report whose row is gone (`sweepSecureBuildReports`).
- **Security log gap fixed:** every "student review requested" entry was refused by the database's action list. Migration `20261209000000` now allows it, and a test checks that every action the server writes is allowed.

## 4. Still needs a lawyer (in priority order)

1. **The refund policy above and the liability cap.** Check them against the FCCPA, and confirm the 21 and 14 days.
2. **Auditor status and tax.** The Terms say auditors are not employees and handle their own tax. Ask whether a written contractor agreement is needed, and whether Areté must withhold tax on payouts (Nigeria Tax Act 2025).
3. **Auditors as processors.** When a builder shares a threat model, it can contain personal data. The auditor commitments and Terms §10 act as the confidentiality agreement; NDPA s.29(2) asks for a written processor agreement. Ask whether the commitments are enough.
4. **The research dataset.** Answers are exported pseudonymously and may be published as totals, on a legitimate-interests basis with notice. *Done 9 Dec 2026:* builders can now opt out (`research_opt_out`, migration `20261209010000`). Ask whether notice plus opt-out is enough.
5. **Payment records on account deletion.** *Done 9 Dec 2026:* a paid review's reference, Paystack id, amount, dates and payout are now kept in `sb_review_payment_records`, with no link to the builder, when a project or account is deleted (migration `20261209010000`). Still ask how long those records must be kept (tax and companies law).
6. **Is Areté a data controller of major importance** (NDPA s.44, GAID 2025)? If so, it must register with the NDPC, and possibly appoint a DPO and file audits. That depends on the number of data subjects and the kind of processing.
7. **Business identity.** Paystack and consumers will expect a registered business name and a business contact, not a personal email address. The Terms and Privacy Policy currently give a personal Gmail address.
8. **The NDPA checklist, templates and incident playbook.** Each carries "guidance, not legal advice", but a data-protection lawyer should still read them once before they are sold alongside a paid service. Check in particular: the 30-day reply promised in the privacy template, the s.32/s.44 references, the age of a child, and the ngCERT contact details.

## 5. Noticed, outside SecureBuild

- The Privacy Policy says "anyone with a file's link can download" an uploaded course material. Once migration `20261110000000_materials_private_bucket.sql` is applied, that is no longer true: files open through 6-hour signed links. It is left unchanged because it is accurate for a database where that migration has not been applied. Update it once it is.

## Sources

- NDPC, *NDP Act GAID 2025*: https://ndpc.gov.ng/wp-content/uploads/2025/03/NDP-ACT-GAID-2025-MARCH-20TH.pdf
- Future of Privacy Forum, *Nigeria's New Data Protection Act, Explained*: https://fpf.org/blog/nigerias-new-data-protection-act-explained/
- Templars, *Navigating the New Data Protection Regime*: https://www.templars-law.com/app/uploads/2023/06/Navigating-the-New-Data-Protection-Regime.pdf
- KPMG Nigeria, *President signs the Nigerian Data Protection Bill 2023*: https://kpmg.com/ng/en/home/insights/2023/06/president-signs-the-nigerian-data-protection-bill--2023-into-law.html
- PACMap, *Nigeria Data Protection Act 2023*: https://pacmap.dev/regulation/ng-ndpa-2023
- Templars, *Cybercrimes (Amendment) Act 2024*: https://www.templars-law.com/app/uploads/2024/08/Cybercrimes.pdf
- Hamu Legal, *Highlights of the Cybercrimes (Amendment) Act 2024*: https://hamulegal.com/highlights-of-cybercrimes-prohibition-prevention-etc-amendment-act-2024/
- TheNigeriaLawyer, *The Cybercrime Amendment Act 2024*: https://thenigerialawyer.com/the-cybercrime-amendment-act-2024-key-provisions-and-innovations/
- Legal500, *Is a no-refund policy legal in Nigeria?*: https://www.legal500.com/intelligence/nigeria/consumer-protection/is-a-no-refund-policy-legal-in-nigeria-what-the-fccpa-says
- Olaniwun Ajayi, *Enforcement of No-Refund Policy under Nigerian Law*: https://www.olaniwunajayi.net/wp-content/uploads/2026/03/Enforcement-of-No-Refund-Policy-Under-Nigerian-Law-Newsletter.pdf
- MyPryme, *FCCPA consumer rights, sections 114 to 132*: https://www.mypryme.com/blog/fccpa-consumer-rights-sections-114-132
- FCCPC, *FCCPA 2018 (gazette)*: https://fccpc.gov.ng/wp-content/uploads/2022/07/FCCPA-2018.pdf
- Paystack, *How to activate your business*: https://support.paystack.com/hc/en-us/articles/360012275119
