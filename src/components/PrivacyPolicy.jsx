// The privacy policy's words, shared by the live page (src/pages/Privacy.jsx)
// and the prerendered dist/privacy/index.html. Hook-free and router-free for
// the same reason as the other *Preview components: renderToStaticMarkup runs it
// at build time with no Router and no browser.
//
// `contact` is the live page's email link, passed in rather than written here
// so the address never appears in the prerendered HTML that address harvesters
// read (the same rule as CybersecurityLanding's `teamContact`).

function Section({ title, children }) {
  return (
    <section className="mb-8">
      <h2 className="font-display text-xl font-bold text-ink mb-3">{title}</h2>
      <div className="space-y-3 text-sm text-coffee-700 leading-relaxed">{children}</div>
    </section>
  );
}

const THIRD_PARTIES = [
  { name: 'Supabase', role: 'authentication, database, and file storage', url: 'https://supabase.com/privacy' },
  { name: 'Groq', role: 'AI Tutor, Code Explainer, Explain-this, and the SecureBuild Security Advisor', url: 'https://groq.com/privacy-policy/' },
  { name: 'Google Gemini API', role: 'AI Tutor, the SecureBuild Security Advisor, and reading the text in photos and scanned PDFs you upload as course materials — Google’s free tier may use submitted content to improve their models', url: 'https://ai.google.dev/gemini-api/terms' },
  { name: 'OpenRouter', role: 'fallback provider for the AI Tutor and the SecureBuild Security Advisor', url: 'https://openrouter.ai/privacy' },
  { name: 'JDoodle', role: 'runs code submitted in the Code Playground', url: 'https://www.jdoodle.com/privacy-policy' },
  { name: 'Brevo', role: 'delivers sign-in emails', url: 'https://www.brevo.com/legal/privacypolicy/' },
  { name: 'Paystack', role: 'processes Premium and SecureBuild review payments — card, bank and USSD details go to Paystack, never to Areté', url: 'https://paystack.com/privacy' },
  { name: 'OSV.dev (run by Google)', role: 'SecureBuild looks up the names and versions of the packages your code uses in this public vulnerability database — never your code itself', url: 'https://policies.google.com/privacy' },
  { name: 'GitHub', role: 'SecureBuild downloads a public repository you ask it to scan', url: 'https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement' },
  { name: 'Sentry', role: 'error monitoring (optional, technical data only)', url: 'https://sentry.io/privacy/' },
  { name: 'Google Calendar API', role: 'only if you connect your Google account from the Study Planner', url: 'https://policies.google.com/privacy' },
];

const CONTACT_FALLBACK = <span>the email address appears here once the page has loaded</span>;

export default function PrivacyPolicy({ contact = null }) {
  return (
    <div className="max-w-3xl mx-auto px-6 py-12">
      <span className="inline-flex items-center gap-1.5 text-xs font-mono uppercase tracking-widest text-coffee-500 mb-3">
        Legal
      </span>
      <h1 className="display-heading text-3xl sm:text-4xl text-ink mb-2">Privacy Policy</h1>
      <p className="text-xs text-coffee-500 mb-10">Last updated: 9 December 2026</p>

      <p className="text-sm text-coffee-700 leading-relaxed mb-8">
        Areté is a student-built learning platform for independent cybersecurity and coding learners, and University of Uyo students.
        This page explains what data we collect, why, and how it's used. It isn't a substitute for legal advice
        — if you have questions, contact us (details at the bottom).
      </p>

      <Section title="1. Information we collect">
        <ul className="list-disc pl-5 space-y-2">
          <li><span className="font-medium text-ink">Account info</span> — your email address, full name, and learning mode. UniUyo curriculum learners also choose a department and level (100L–400L) and may provide a registration number. Independent learners do not need academic details.</li>
          <li><span className="font-medium text-ink">Progress data</span> — which modules and quizzes you've completed, and your scores, so progress syncs across devices.</li>
          <li><span className="font-medium text-ink">Attendance and rosters</span> — your department and level can place you on a course roster. Check-ins record the class, time, attendance status, and your name and registration number at the time, when present. Lecturers can also mark a student manually and record a reason. Lecturers assigned to that course can see its roster and register, add, change, or delete attendance, and download the register. You can see your own attendance and course percentages.</li>
          <li><span className="font-medium text-ink">Check-in location</span> — when you check in, the browser requests your coordinates and sends them to the attendance system. If a lecturer enforces a location boundary for the class, the system uses them to block an out-of-area check-in and stores the precise latitude and longitude with a successful check-in. Without an enforced boundary, successful check-ins do not store your coordinates. Check-ins made before this change may still hold the coordinates recorded at the time. Lecturers assigned to the class can access its attendance records. A lecturer's location and chosen radius are stored with the class when they enable a boundary. If your browser does not provide a location, the coordinates are null; a class with an enforced boundary will reject the check-in.</li>
          <li><span className="font-medium text-ink">Device binding</span> — the browser keeps a randomly generated device identifier in local storage and sends it at check-in. The database stores only a one-way SHA-256 hash of that identifier in device bindings, successful check-ins, and attendance audit snapshots, so later check-ins require the same identifier and one identifier cannot check in twice for the same class. A lecturer for your course can reset your account's device binding if you change devices.</li>
          <li><span className="font-medium text-ink">Course reps, lecturers, and invitations</span> — the system records staff roles, course-rep appointments, course assignments, and invitation email addresses, senders, recipients, decisions, and dates. Reps can manage offerings and lecturer invitations for their own department and level; they cannot see or mark attendance as lecturers. Invitees can see invitations addressed to their email. Admins can search accounts, appoint reps and staff, review invitations, and approve a first-time lecturer before that person gets lecturer access. Admins can also review a log of manual attendance additions, changes, and deletions, including the affected student's name, registration number, and attendance details.</li>
          <li><span className="font-medium text-ink">In-app feedback</span> — if you send a rating, we store its value, your optional message, the page you were on, your account ID, and the submission time. Feedback is reviewed by people with Supabase dashboard access; other students, lecturers, and course reps cannot read submissions through the app. The prompt also keeps per-account visit and dismissal state in your browser.</li>
          <li><span className="font-medium text-ink">Uploaded course materials and reports</span> — files you add to a course page. The list of files is shown to signed-in students viewing that course, but anyone with a file's link can download it without signing in. Do not upload anything you would not want shared. Extracted text from these files may be used to give the AI Tutor context. To read the text in a photo or a scanned PDF, the file is sent to the Google Gemini API. Students can report a file; we store the reporter's account ID, reason, optional details, and review outcome. Admins can hide or remove reported files. A hidden file's public link may remain usable until it is removed from storage.</li>
          <li><span className="font-medium text-ink">AI Tutor / Code Explainer / Explain-this / Simplify-this content</span> — messages, code, and text you submit to these features are sent to our AI providers to generate a response. We don't use this content to train our own models; our AI providers' own policies govern what they do with it (see below).</li>
          <li><span className="font-medium text-ink">Career discovery and starter practice (optional)</span> — when enabled, quiz submission stores your answers, rule version, recommendation and selected direction in your account. Retakes preserve earlier submitted results. Starter reflections are saved only when you choose Save. These records are private to your account, are included in your data export, and remain until you delete your account. They are not sent to an employer or AI provider by this feature. The discovery quiz is guidance, not a verified skills result.</li>
          <li><span className="font-medium text-ink">Independent investigations (pilot)</span> — when enabled, we store your assigned case, saved report drafts, simulated actions, final submission, and human review. Your work is accessible to you and explicitly assigned reviewers; academic admin status alone does not grant access. Submitted reports and published reviews are frozen. Your owner-linked case records are included in your export and removed on account deletion. This feature does not send reports to an AI provider or automatically share them with employers.</li>
          <li><span className="font-medium text-ink">Code Playground submissions</span> — code you run is sent to JDoodle to execute and return output.</li>
          <li><span className="font-medium text-ink">Google Calendar connection (optional)</span> — if you connect your Google account from the Study Planner, we store a Google-issued refresh token so we can create calendar events on your behalf. We never see your Google password. Disconnecting at any time deletes this token and revokes our access.</li>
          <li><span className="font-medium text-ink">Premium payments (optional)</span> — if you buy Premium, we store a payment reference, the amount, currency, status and dates, and the start and end of your Premium period. Your email is sent to Paystack for the receipt. Paystack collects your card, bank or USSD details on its own page; Areté never receives them. If you delete your account, your Premium periods are deleted and the payment record keeps only the reference, amount and dates, with no link to you.</li>
          <li><span className="font-medium text-ink">SecureBuild (optional)</span> — if you use SecureBuild:
            <ul className="list-[circle] pl-5 mt-2 space-y-2">
              <li><span className="font-medium text-ink">About you.</span> Your answers to five questions (how you found us, what kind of builder you are, what you build, your main concern, whether you have had a security audit). They tailor SecureBuild, and for research they are exported under a random record number with no name, email or account ID, and may be published as anonymous totals. You can leave them out of the research count at any time on SecureBuild’s “about you” page.</li>
              <li><span className="font-medium text-ink">Projects.</span> The name, type, category, website address, repository address and notes you enter, and a verification token. To prove you control a website we look up a DNS TXT record or fetch one file from it.</li>
              <li><span className="font-medium text-ink">Scans.</span> Scores, grades and findings. Evidence is masked before it is stored: for a secret found in your code we keep only the file, line, kind of secret and a masked value, never the secret. Code you upload is read for the scan and deleted straight after; anything left by a failed scan is removed within an hour. We send package names and versions (not your code) to OSV.dev, and download a public repository from GitHub when you ask us to scan one.</li>
              <li><span className="font-medium text-ink">Reports.</span> PDF reports are kept in private storage and opened through a link that expires after 10 minutes. They are removed within a day of deleting the project or your account.</li>
              <li><span className="font-medium text-ink">Badges.</span> If you make a badge public, anyone can see its project name, website host, grade and dates.</li>
              <li><span className="font-medium text-ink">Checklists.</span> Your NDPA, payment, IoT and guided-audit answers, notes and threat model are stored in your account and seen by you — and by a student auditor only if you choose to share them.</li>
              <li><span className="font-medium text-ink">Incident playbook.</span> Your ticks and the time you became aware stay in your browser only; nothing about an incident is sent to Areté.</li>
              <li><span className="font-medium text-ink">Security Advisor.</span> Your question, and your product’s type and category (never its name), are sent to our AI providers to write an answer. Anything that looks like a secret is removed first. Areté does not save your questions.</li>
              <li><span className="font-medium text-ink">Student reviews.</span> If you ask for one, a single approved student auditor can read only the parts you tick — never your project’s name, website address, repository, code, notes or who you are. Areté admins can see the request, including the project name and your email, the review and the payment record (reference, amount and dates). If you delete the project or your account, the payment record is kept for our accounts with only the reference, amount and dates, and no link to you.</li>
              <li><span className="font-medium text-ink">Student auditors.</span> If you apply, we store your application, the number of Security rooms you have solved, your status, the reviews you write and any payouts recorded (amount, date and a note). Admins can see your email. Bank details you send to be paid are used only for that.</li>
              <li><span className="font-medium text-ink">Security log.</span> We record SecureBuild actions such as verifications, scans and reports, with your account and project, to prevent abuse.</li>
            </ul>
          </li>
          <li><span className="font-medium text-ink">Daily usage counts</span> — to apply free-plan allowances, we count how many times your account used each AI feature or code runs in the past 24 hours. Quiz and exam-prep counts are kept in your browser only.</li>
          <li><span className="font-medium text-ink">Technical/error data</span> — if something breaks, error details (not your personal messages) may be sent to Sentry to help us fix bugs.</li>
          <li><span className="font-medium text-ink">Local device storage</span> — study progress and a few preferences are cached in your browser so the app loads faster; this stays on your device except for what syncs to your account as described above.</li>
        </ul>
      </Section>

      <Section title="2. Why we use it">
        <ul className="list-disc pl-5 space-y-2">
          <li><span className="font-medium text-ink">To provide what you signed up for</span> (our contract with you) — your account, progress, attendance, uploads, Premium, SecureBuild projects, scans, reports and reviews.</li>
          <li><span className="font-medium text-ink">Our legitimate interests</span> — keeping the service secure, preventing abuse, fixing errors, and anonymous research totals. You can object to any of these by contacting us.</li>
          <li><span className="font-medium text-ink">Your consent</span> — optional features you switch on, such as connecting Google Calendar or sharing SecureBuild material with a student auditor. You can withdraw it at any time.</li>
          <li><span className="font-medium text-ink">Legal obligations</span> — such as keeping records of payments.</li>
        </ul>
      </Section>

      <Section title="3. What we don't do">
        <ul className="list-disc pl-5 space-y-2">
          <li>We don't sell your data.</li>
          <li>We don't run third-party advertising or tracking scripts — there are no ad networks or analytics trackers on this site.</li>
          <li>We don't request access to your Google account beyond what a feature you explicitly turn on needs (currently: creating Calendar events for your study plan).</li>
        </ul>
      </Section>

      <Section title="4. Third-party services we use">
        <p>Each of the services below processes a narrow slice of your data to provide their part of Areté. Several of them process data outside Nigeria. We encourage you to read their own privacy policies.</p>
        <ul className="list-disc pl-5 space-y-2">
          {THIRD_PARTIES.map((t) => (
            <li key={t.name}>
              <a href={t.url} target="_blank" rel="noopener noreferrer" className="font-medium text-ink underline hover:text-ember">{t.name}</a>
              {' '}— {t.role}
            </li>
          ))}
        </ul>
      </Section>

      <Section title="5. How long we keep your data">
        <p>
          Our proposed retention defaults are: rate-limit counters for 7 days; feedback for 2 years;
          attendance and course rosters for the academic session plus 2 years; and resolved material
          reports for 1 year. The automatic cleanup is not active until the owner approves and schedules it.
          For accounts inactive for 3 years, we plan to notify the owner before deletion; inactivity-based
          deletion is not automatic. You can download your readable data or request deletion from Profile
          settings. Staff, lecturers, and course reps must contact an admin first. A student account deletion
          also removes its attendance records and related audit snapshots, and its SecureBuild data; the SecureBuild security log keeps each action, its website address and time, no longer linked to you.
        </p>
      </Section>

      <Section title="6. Your rights">
        <p>
          If you're in Nigeria, the Nigeria Data Protection Act 2023 gives you rights over your personal data:
          to be told how it is used, to get a copy, to have it corrected or deleted, to restrict or object to how it is used,
          to receive it in a portable format, and to withdraw consent. Contact us to exercise any of these. You can also
          complain to the Nigeria Data Protection Commission.
        </p>
      </Section>

      <Section title="7. Who can use Areté">
        <p>
          Areté is built for university students and adult independent learners, and isn't directed at children under 13. If you believe a child
          has used the platform and shared personal data with us, contact us and we'll remove it.
        </p>
      </Section>

      <Section title="8. Changes to this policy">
        <p>We'll update the "last updated" date above when this policy changes. Material changes will be noted on this page.</p>
      </Section>

      <Section title="9. Contact">
        <p>Questions about this policy: {contact ?? CONTACT_FALLBACK}</p>
        <p>To report a security issue privately, read our <a href="https://github.com/Josebert2001/arete-clean/security/policy" className="font-medium text-ink underline hover:text-ember">security policy</a>.</p>
      </Section>
    </div>
  );
}
