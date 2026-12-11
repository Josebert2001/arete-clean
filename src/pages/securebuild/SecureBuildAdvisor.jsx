import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Bot, Send, ShieldAlert, BookOpen } from 'lucide-react';
import { usePageTitle } from '../../utils/usePageTitle';
import { useProject, callSecureBuild } from '../../components/securebuild/useSecureBuild';
import { SbLoading, SbNotice, SbPage, INPUT_CLASS, LABEL_CLASS } from '../../components/securebuild/SbUi';

const QUESTION_MAX = 800;

const EXAMPLES = {
  default: [
    'How do I check that a Paystack webhook really came from Paystack?',
    'A secret key was pushed to GitHub. What do I do now?',
    'How should I store user passwords?',
    'Do I have to tell the NDPC about a data leak?',
  ],
  iot_device: [
    'How do I keep the Wi-Fi password out of my ESP32 firmware?',
    'Is plain MQTT on port 1883 safe on my network?',
    'How do I make over-the-air updates safe?',
    'Do I have to tell the NDPC about a data leak?',
  ],
};

// Where a cited source can be read in full.
function sourceHref(projectId, where) {
  if (where === 'incident') return '/securebuild/incident';
  if (where === 'finding') return `/securebuild/projects/${projectId}`;
  return `/securebuild/projects/${projectId}/${where}`;
}

// The model is asked for plain text with "- " bullets and short code blocks;
// render exactly that, never HTML.
function AnswerText({ text }) {
  const blocks = [];
  const parts = text.split(/```[a-z]*\n?/i);
  parts.forEach((part, i) => {
    if (i % 2 === 1) {
      blocks.push(<pre key={`c${i}`} className="text-xs font-mono bg-ink text-cream rounded-xl p-3 overflow-x-auto whitespace-pre">{part.trimEnd()}</pre>);
      return;
    }
    part.split(/\n{2,}/).map((p) => p.trim()).filter(Boolean).forEach((para, j) => {
      const lines = para.split('\n');
      if (lines.every((l) => /^\s*[-*•]\s+/.test(l))) {
        blocks.push(<ul key={`u${i}-${j}`} className="list-disc pl-5 space-y-1">{lines.map((l) => <li key={l}>{l.replace(/^\s*[-*•]\s+/, '')}</li>)}</ul>);
      } else {
        blocks.push(<p key={`p${i}-${j}`} className="whitespace-pre-line">{para}</p>);
      }
    });
  });
  return <div className="space-y-3 text-sm text-coffee-800 leading-relaxed break-words">{blocks}</div>;
}

function Turn({ turn, projectId }) {
  return (
    <li className="bg-paper border border-coffee-200 rounded-2xl p-5">
      <p className="text-sm font-medium text-ink mb-3 break-words">{turn.question}</p>
      {turn.secretRemoved && (
        <p className="text-xs text-rust bg-cream border border-rust/40 rounded-lg p-2 mb-3" role="alert">
          Your question contained something that looked like a real secret key. It was removed before anything was sent — but treat that key as exposed and rotate it.
        </p>
      )}
      {turn.refused && <p className="text-xs font-mono uppercase tracking-wide text-rust mb-2 flex items-center gap-1.5"><ShieldAlert size={13} aria-hidden="true" /> Defensive help only</p>}
      {turn.notice && <p className="text-sm text-coffee-700 mb-3">{turn.notice}</p>}
      {turn.answer && <AnswerText text={turn.answer} />}
      {turn.citations.length > 0 && (
        <div className="mt-4 border-t border-coffee-200 pt-3">
          <p className="text-xs font-medium text-coffee-600 mb-2 flex items-center gap-1.5">
            <BookOpen size={13} aria-hidden="true" /> {turn.related ? 'Related SecureBuild sections' : 'Sources'}
          </p>
          <ol className="space-y-2">
            {turn.citations.map((c) => (
              <li key={c.id} className="text-xs text-coffee-700">
                <span className="font-mono text-coffee-500 mr-1">[{c.n}]</span>
                <Link to={sourceHref(projectId, c.where)} className="underline underline-offset-2 text-ink">{c.title}</Link>
                <span className="text-coffee-500"> · {c.source}</span>
                <span className="block text-coffee-600 mt-0.5">{c.excerpt}</span>
              </li>
            ))}
          </ol>
        </div>
      )}
    </li>
  );
}

// /securebuild/projects/:id/advisor — questions answered from SecureBuild's
// own guides, with the sections cited. Answers live only in this tab.
export default function SecureBuildAdvisor() {
  const { id } = useParams();
  const { status, project } = useProject(id);
  const [question, setQuestion] = useState('');
  const [turns, setTurns] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  usePageTitle(project ? `Security Advisor — ${project.name}` : 'Security Advisor — SecureBuild');

  if (status === 'loading') return <SbLoading />;
  if (status !== 'ready') return <SbPage back={{ to: '/securebuild/projects', label: 'Your projects' }}><SbNotice status={status} /></SbPage>;

  const ask = async (q) => {
    const text = q.trim();
    if (text.length < 3 || busy) return;
    setBusy(true);
    setError('');
    const r = await callSecureBuild('advisor', { projectId: id, question: text });
    setBusy(false);
    if (r.error) { setError(r.error); return; }
    setTurns((t) => [{
      key: `${Date.now()}-${t.length}`,
      question: text,
      answer: r.answer ?? null,
      citations: Array.isArray(r.citations) ? r.citations : [],
      related: Boolean(r.related),
      refused: Boolean(r.refused),
      secretRemoved: Boolean(r.secretRemoved),
      notice: r.notice ?? '',
    }, ...t]);
    setQuestion('');
  };

  const examples = EXAMPLES[project.type] ?? EXAMPLES.default;

  return (
    <SbPage back={{ to: `/securebuild/projects/${id}`, label: project.name }}>
      <p className="text-xs font-mono uppercase tracking-widest text-rust mb-2 flex items-center gap-2"><Bot size={14} aria-hidden="true" /> Security Advisor</p>
      <h1 className="display-heading text-3xl sm:text-4xl text-ink mb-3 break-words">Ask about {project.name}</h1>
      <p className="text-coffee-700 leading-relaxed mb-5">
        Ask a security question in plain words. The advisor answers from SecureBuild’s own guides — scan findings, the payment, IoT and audit checks,
        the NDPA checklist and the incident playbook — and shows which sections it used, so you can check it. It helps you protect what you own; it will not help attack anything.
      </p>

      <form onSubmit={(e) => { e.preventDefault(); ask(question); }} className="bg-paper border border-coffee-200 rounded-2xl p-5 mb-5">
        <label htmlFor="sb-advisor-q" className={LABEL_CLASS}>Your question</label>
        <textarea
          id="sb-advisor-q"
          rows={3}
          maxLength={QUESTION_MAX}
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          className={`${INPUT_CLASS} resize-y`}
          placeholder="e.g. How do I stop people guessing OTP codes?"
        />
        <div className="flex flex-wrap items-center justify-between gap-3 mt-3">
          <p className="text-xs text-coffee-600">Never paste a real key or password. {question.length}/{QUESTION_MAX}</p>
          <button type="submit" className="btn-primary text-sm" disabled={busy || question.trim().length < 3}>
            <Send size={14} aria-hidden="true" /> {busy ? 'Thinking…' : 'Ask'}
          </button>
        </div>
        {error && <p className="text-sm text-rust mt-3" role="alert">{error}</p>}
      </form>

      {turns.length === 0 && (
        <div className="mb-6">
          <p className="text-xs font-medium text-coffee-600 mb-2">Try one of these</p>
          <div className="flex flex-wrap gap-2">
            {examples.map((q) => (
              <button key={q} type="button" disabled={busy} onClick={() => { setQuestion(q); ask(q); }} className="text-xs text-left px-3 py-2 rounded-xl border border-coffee-200 bg-cream text-coffee-800 hover:border-coffee-400">
                {q}
              </button>
            ))}
          </div>
        </div>
      )}

      <ol className="space-y-4 mb-6" aria-live="polite">
        {turns.map((t) => <Turn key={t.key} turn={t} projectId={id} />)}
      </ol>

      <p className="text-xs text-coffee-600 leading-relaxed">
        Answers are written by an AI from SecureBuild’s guides and can be wrong — check the cited section before you change anything important.
        Nothing here is legal advice or a security certification. Your questions are not saved, and answers disappear when you leave this page.
      </p>
    </SbPage>
  );
}
