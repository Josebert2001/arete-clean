import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Pencil, Trash2, Scale, ArrowRight, CreditCard, ClipboardCheck, Cpu, Bot } from 'lucide-react';
import ReviewRequestPanel from '../../components/securebuild/ReviewRequestPanel';
import { usePageTitle } from '../../utils/usePageTitle';
import { PROJECT_TYPES, PROJECT_CATEGORIES } from '../../data/securebuild/profileQuestions';
import { useProject } from '../../components/securebuild/useSecureBuild';
import ProjectForm from '../../components/securebuild/ProjectForm';
import VerifyDomain from '../../components/securebuild/VerifyDomain';
import ScanPanel from '../../components/securebuild/ScanPanel';
import ScanResults from '../../components/securebuild/ScanResults';
import BadgePanel from '../../components/securebuild/BadgePanel';
import ReportButton from '../../components/securebuild/ReportButton';
import { SbLoading, SbNotice, SbPage } from '../../components/securebuild/SbUi';

const label = (list, v) => list.find((x) => x.value === v)?.label ?? '—';

function Section({ title, children, id }) {
  return (
    <section aria-labelledby={id} className="bg-paper border border-coffee-200 rounded-2xl p-5 sm:p-6 mb-5">
      <h2 id={id} className="font-display text-xl font-bold text-ink mb-4">{title}</h2>
      {children}
    </section>
  );
}

// /securebuild/projects/:id — one product: its details, ownership proof and
// its scans, score trend and findings.
export default function SecureBuildProject() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { status, project, scans, reload, update, remove } = useProject(id);
  const [editing, setEditing] = useState(false);
  const [selectedScan, setSelectedScan] = useState(null);
  const [lastRun, setLastRun] = useState(null);
  const [deleteError, setDeleteError] = useState('');
  usePageTitle(project ? `${project.name} — SecureBuild` : 'SecureBuild project');

  if (status === 'loading') return <SbLoading />;
  if (status !== 'ready') return <SbPage back={{ to: '/securebuild/projects', label: 'Your projects' }}><SbNotice status={status} /></SbPage>;

  // The scan ScanResults is showing — same rule it uses.
  const shownScan = scans.find((s) => s.id === selectedScan) ?? scans.find((s) => s.status === 'done') ?? scans[0];

  const onDelete = async () => {
    if (!window.confirm(`Delete "${project.name}" and all its scans? This cannot be undone.`)) return;
    const err = await remove();
    if (err) setDeleteError(err);
    else navigate('/securebuild/projects', { replace: true });
  };

  return (
    <SbPage back={{ to: '/securebuild/projects', label: 'Your projects' }}>
      <p className="text-xs font-mono uppercase tracking-widest text-rust mb-2">{label(PROJECT_TYPES, project.type)} · {label(PROJECT_CATEGORIES, project.category)}</p>
      <h1 className="display-heading text-3xl sm:text-4xl text-ink mb-2 break-words">{project.name}</h1>
      {project.description && <p className="text-coffee-700 leading-relaxed mb-6">{project.description}</p>}

      <Section title="Prove you own it" id="sb-verify">
        {project.url
          ? <VerifyDomain project={project} onVerified={reload} />
          : <p className="text-sm text-coffee-700">Add your live URL under Details to run the website checks. You can still check your code and dependencies without one.</p>}
      </Section>

      <Section title="Run a check" id="sb-scan">
        <ScanPanel
          project={project}
          onDone={async (data) => {
            setLastRun(data);
            if (data?.scanId) setSelectedScan(data.scanId);
            await reload();
          }}
        />
        {lastRun?.problems?.length > 0 && (
          <ul className="mt-4 text-sm text-ember list-disc pl-5" role="status">
            {lastRun.problems.map((p) => <li key={p}>{p}</li>)}
          </ul>
        )}
      </Section>

      <Section title="Results" id="sb-results">
        <ScanResults scans={scans} selectedId={selectedScan} onSelect={setSelectedScan} />
        {shownScan?.status === 'done' && (
          <div className="mt-5">
            <ReportButton key={shownScan.id} projectId={project.id} type="audit" scanId={shownScan.id} label="Download PDF report" />
          </div>
        )}
      </Section>

      <Section title="Badge" id="sb-badge">
        <BadgePanel key={scans[0]?.id ?? 'none'} projectId={project.id} />
      </Section>

      <Section title="Guided audit" id="sb-audit">
        <p className="text-sm text-coffee-700 mb-4">About 30 minutes, in eight steps: threat model, sign-in, input and the OWASP Top 10, data protection, dependencies and secrets, cloud settings, logging — then a prioritised fix plan that combines your answers with your latest scan. Your place is saved.</p>
        <Link to={`/securebuild/projects/${project.id}/audit`} className="btn-primary text-sm"><ClipboardCheck size={16} /> Start or resume the audit <ArrowRight size={14} /></Link>
      </Section>

      <Section title="Payments (Paystack / Flutterwave)" id="sb-payments">
        <p className="text-sm text-coffee-700 mb-4">Six checks for taking money safely — secret keys, webhook signatures, server-side verification, amounts, double credits and test/live keys — with wrong and right code for Node/Express, Laravel and Django. Your code scans flag the ones they can see.</p>
        <Link to={`/securebuild/projects/${project.id}/payments`} className="btn-primary text-sm"><CreditCard size={16} /> Open payment checks <ArrowRight size={14} /></Link>
      </Section>

      {project.type === 'iot_device' && (
        <Section title="IoT device" id="sb-iot">
          <p className="text-sm text-coffee-700 mb-4">Eleven checks for a connected device — default passwords, secrets in firmware, TLS, safe updates, flash protection, debug ports and more — with wrong and right firmware for Arduino (ESP32), ESP-IDF and MicroPython. Upload your firmware source above and the scan checks it too.</p>
          <Link to={`/securebuild/projects/${project.id}/iot`} className="btn-primary text-sm"><Cpu size={16} /> Open IoT device checks <ArrowRight size={14} /></Link>
        </Section>
      )}

      <Section title="Data protection (NDPA 2023)" id="sb-ndpa">
        <p className="text-sm text-coffee-700 mb-4">A plain-English checklist for the Nigeria Data Protection Act 2023, with a readiness score and templates for a privacy policy, consent wording and breach notices. Guidance, not legal advice.</p>
        <Link to={`/securebuild/projects/${project.id}/ndpa`} className="btn-primary text-sm"><Scale size={16} /> Open the checklist <ArrowRight size={14} /></Link>
        <p className="text-sm text-coffee-700 mt-4">Something has already gone wrong? <Link to="/securebuild/incident" className="underline underline-offset-2 text-ink">Open the incident playbook</Link> — the first hour, key rotation, and the 72-hour notices.</p>
      </Section>

      <Section title="Security Advisor" id="sb-advisor">
        <p className="text-sm text-coffee-700 mb-4">Ask a security question in plain words and get an answer from SecureBuild’s own guides, with the sections it used.</p>
        <Link to={`/securebuild/projects/${project.id}/advisor`} className="btn-primary text-sm"><Bot size={16} /> Ask the advisor <ArrowRight size={14} /></Link>
      </Section>

      <Section title="Student review" id="sb-student-review">
        <p className="text-sm text-coffee-700 mb-4">Ask an approved Areté student auditor to read your results and answers and tell you what to fix first. They see only what you tick, never your product’s name or address, and never touch it.</p>
        <ReviewRequestPanel project={project} />
      </Section>

      <Section title="Details" id="sb-details">
        {editing ? (
          <ProjectForm
            idPrefix="sb-edit"
            initial={project}
            onCancel={() => setEditing(false)}
            onSave={async (values) => {
              const err = await update(values);
              if (!err) setEditing(false);
              return err;
            }}
          />
        ) : (
          <>
            <dl className="grid grid-cols-[7rem_1fr] gap-y-2 text-sm">
              <dt className="text-coffee-600">Live URL</dt><dd className="text-ink break-all">{project.url || '—'}</dd>
              <dt className="text-coffee-600">GitHub</dt><dd className="text-ink break-all">{project.repo_url || '—'}</dd>
            </dl>
            <div className="flex flex-wrap gap-3 mt-5">
              <button type="button" className="btn-ghost text-sm" onClick={() => setEditing(true)}><Pencil size={14} /> Edit details</button>
              <button type="button" className="btn-ghost text-sm text-rust" onClick={onDelete}><Trash2 size={14} /> Delete project</button>
            </div>
            {deleteError && <p className="text-sm text-rust mt-3" role="alert">{deleteError}</p>}
          </>
        )}
      </Section>
    </SbPage>
  );
}
