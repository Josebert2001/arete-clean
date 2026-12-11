import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { usePageTitle } from '../../utils/usePageTitle';
import { PROFILE_QUESTIONS, CONCERN_OTHER_MAX, validateProfile } from '../../data/securebuild/profileQuestions';
import { useSbProfile } from '../../components/securebuild/useSecureBuild';
import { SbLoading, SbNotice, SbPage, INPUT_CLASS } from '../../components/securebuild/SbUi';

function ProfileQuestions({ initial, onSave, submitLabel }) {
  const [answers, setAnswers] = useState(() => ({ concern_other: '', ...initial }));
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    const problem = validateProfile(answers);
    if (problem) { setError(problem); return; }
    setSaving(true);
    setError('');
    const saveError = await onSave(answers);
    setSaving(false);
    if (saveError) setError(saveError);
  };

  return (
    <form onSubmit={submit} className="space-y-7" noValidate>
      {PROFILE_QUESTIONS.map((q, i) => (
        <fieldset key={q.key}>
          <legend className="font-semibold text-ink mb-3">
            <span className="font-mono text-xs text-rust mr-2">{i + 1}/5</span>{q.question}
          </legend>
          <div className="grid sm:grid-cols-2 gap-2">
            {q.options.map((o) => {
              const id = `sb-${q.key}-${o.value}`;
              const checked = answers[q.key] === o.value;
              return (
                <label key={o.value} htmlFor={id} className={`flex items-start gap-3 p-3 rounded-lg border text-sm cursor-pointer min-h-[44px] ${checked ? 'border-moss bg-moss/5 text-ink' : 'border-coffee-200 bg-paper text-coffee-700'}`}>
                  <input
                    id={id}
                    type="radio"
                    name={q.key}
                    value={o.value}
                    checked={checked}
                    onChange={() => setAnswers((a) => ({ ...a, [q.key]: o.value }))}
                    className="mt-0.5 shrink-0"
                  />
                  {o.label}
                </label>
              );
            })}
          </div>
          {q.key === 'main_concern' && answers.main_concern === 'other' && (
            <div className="mt-3">
              <label htmlFor="sb-concern-other" className="block text-xs font-medium text-coffee-700 mb-2">Your concern, in a sentence</label>
              <input
                id="sb-concern-other"
                type="text"
                maxLength={CONCERN_OTHER_MAX}
                value={answers.concern_other}
                onChange={(e) => setAnswers((a) => ({ ...a, concern_other: e.target.value }))}
                className={INPUT_CLASS}
              />
            </div>
          )}
        </fieldset>
      ))}
      <div className="flex items-start gap-3">
        <input
          id="sb-research-opt-out"
          type="checkbox"
          className="mt-1 h-4 w-4 accent-moss"
          checked={answers.research_opt_out === true}
          onChange={(e) => setAnswers((a) => ({ ...a, research_opt_out: e.target.checked }))}
        />
        <label htmlFor="sb-research-opt-out" className="text-sm text-coffee-700">
          Leave my answers out of the research count. SecureBuild still uses them to suggest checks for you.
        </label>
      </div>
      {error && <p className="text-sm text-rust" role="alert">{error}</p>}
      <button type="submit" className="btn-primary disabled:opacity-50" disabled={saving}>
        {saving ? 'Saving…' : submitLabel} <ArrowRight size={16} />
      </button>
      <p className="text-xs text-coffee-600">
        Your answers tailor SecureBuild and help us see what Nigerian builders need. For research they are exported under a random
        record number, without your name, email or account, and may be published as anonymous totals. You can opt out above at any time.
        See the <Link to="/privacy" className="underline underline-offset-2">Privacy Policy</Link>.
      </p>
    </form>
  );
}

// /securebuild/start — the five questions, asked once and editable later.
export default function SecureBuildStart() {
  usePageTitle('SecureBuild — about you');
  const navigate = useNavigate();
  const { status, profile, save } = useSbProfile();

  if (status === 'loading') return <SbLoading />;
  if (status === 'not_set_up' || status === 'error') return <SbPage><SbNotice status={status} /></SbPage>;

  const existing = status === 'ready';
  return (
    <SbPage back={existing ? { to: '/securebuild/projects', label: 'Your projects' } : undefined}>
      <p className="text-xs font-mono uppercase tracking-widest text-rust mb-3">SecureBuild · {existing ? 'Your answers' : 'Before your first audit'}</p>
      <h1 className="display-heading text-3xl sm:text-4xl text-ink mb-3">{existing ? 'Update your answers' : 'Five quick questions'}</h1>
      <p className="text-coffee-700 leading-relaxed mb-8">So we can point you at the checks and guides that matter for what you build.</p>
      <ProfileQuestions
        initial={profile ?? {}}
        submitLabel={existing ? 'Save answers' : 'Continue'}
        onSave={async (answers) => {
          const err = await save(answers);
          if (!err) navigate('/securebuild/projects', { replace: !existing });
          return err;
        }}
      />
    </SbPage>
  );
}
