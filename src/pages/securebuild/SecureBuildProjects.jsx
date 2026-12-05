import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { Plus, ShieldCheck, ShieldAlert, ChevronRight } from 'lucide-react';
import { usePageTitle } from '../../utils/usePageTitle';
import { PROJECT_TYPES } from '../../data/securebuild/profileQuestions';
import { useProjects, useSbProfile } from '../../components/securebuild/useSecureBuild';
import ProjectForm from '../../components/securebuild/ProjectForm';
import { SbLoading, SbNotice, SbPage } from '../../components/securebuild/SbUi';

const typeLabel = (v) => PROJECT_TYPES.find((t) => t.value === v)?.label ?? 'Project';

// /securebuild/projects — the builder's projects, and where new ones start.
export default function SecureBuildProjects() {
  usePageTitle('SecureBuild — your projects');
  const navigate = useNavigate();
  const profile = useSbProfile();
  const { status, projects, create } = useProjects();
  const [adding, setAdding] = useState(false);

  if (profile.status === 'loading' || status === 'loading') return <SbLoading />;
  if (profile.status === 'missing') return <Navigate to="/securebuild/start" replace />;
  if (profile.status !== 'ready') return <SbPage><SbNotice status={profile.status} /></SbPage>;
  if (status !== 'ready') return <SbPage><SbNotice status={status} /></SbPage>;

  const showForm = adding || projects.length === 0;

  return (
    <SbPage>
      <p className="text-xs font-mono uppercase tracking-widest text-rust mb-3">SecureBuild</p>
      <div className="flex flex-wrap items-end justify-between gap-3 mb-6">
        <h1 className="display-heading text-3xl sm:text-4xl text-ink">Your projects</h1>
        {!showForm && (
          <button type="button" className="btn-primary" onClick={() => setAdding(true)}><Plus size={16} /> New project</button>
        )}
      </div>

      {showForm && (
        <section className="bg-paper border border-coffee-200 rounded-2xl p-5 sm:p-6 mb-8" aria-labelledby="sb-new-project">
          <h2 id="sb-new-project" className="font-display text-xl font-bold text-ink mb-1">{projects.length === 0 ? 'Add your first project' : 'New project'}</h2>
          <p className="text-sm text-coffee-700 mb-5">One project per product. Add the live URL to run the website checks once you have proved you own it.</p>
          <ProjectForm
            submitLabel="Create project"
            onCancel={projects.length > 0 ? () => setAdding(false) : undefined}
            onSave={async (values) => {
              const result = await create(values);
              if (result.error) return result.error;
              navigate(`/securebuild/projects/${result.id}`);
              return '';
            }}
          />
        </section>
      )}

      {projects.length > 0 && (
        <ul className="space-y-3">
          {projects.map((p) => (
            <li key={p.id}>
              <Link to={`/securebuild/projects/${p.id}`} className="flex items-center gap-4 bg-paper border border-coffee-200 rounded-xl p-4 hover:border-coffee-400 min-h-[64px]">
                {p.verified
                  ? <ShieldCheck size={20} className="text-moss shrink-0" aria-hidden="true" />
                  : <ShieldAlert size={20} className="text-coffee-500 shrink-0" aria-hidden="true" />}
                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-ink truncate">{p.name}</p>
                  <p className="text-xs text-coffee-600 truncate">
                    {typeLabel(p.type)}{p.url ? ` · ${p.verified ? 'verified' : 'not verified'}` : ''}{p.verified_host ? ` · ${p.verified_host}` : ''}
                  </p>
                </div>
                <ChevronRight size={18} className="text-coffee-500 shrink-0" aria-hidden="true" />
              </Link>
            </li>
          ))}
        </ul>
      )}

      <p className="text-xs text-coffee-600 mt-8">
        <Link to="/securebuild/start" className="underline underline-offset-2">Update your builder profile</Link>
        {' · '}
        <Link to="/securebuild/auditors" className="underline underline-offset-2">Areté students: become a student auditor</Link>
      </p>
    </SbPage>
  );
}
