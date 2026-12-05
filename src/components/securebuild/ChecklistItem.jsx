import { useState } from 'react';
import { ChevronDown, XCircle, CheckCircle2, AlertTriangle } from 'lucide-react';
import { NDPA_ANSWERS } from '../../data/securebuild/ndpaChecklist';
import { findingInfo } from '../../data/securebuild/findings';
import { INPUT_CLASS } from './SbUi';

const ANSWER_TONE = {
  yes: 'bg-moss text-cream border-moss',
  no: 'bg-rust text-cream border-rust',
  not_sure: 'bg-ember text-cream border-ember',
};

// The WRONG and RIGHT versions of one example, each with a text label so the
// difference never rests on colour alone.
function ExampleCode({ kind, code, id }) {
  const wrong = kind === 'wrong';
  const Icon = wrong ? XCircle : CheckCircle2;
  return (
    <figure className={`rounded-lg border-l-4 ${wrong ? 'border-rust' : 'border-moss'}`} aria-labelledby={id}>
      <figcaption id={id} className={`flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 ${wrong ? 'text-rust' : 'text-moss'}`}>
        <Icon size={14} aria-hidden="true" /> {wrong ? 'Wrong — do not ship this' : 'Right — do this instead'}
      </figcaption>
      <pre className="code-surface text-xs rounded-r-lg p-3 overflow-x-auto whitespace-pre"><code>{code}</code></pre>
    </figure>
  );
}

// One item of a weighted checklist (payments, IoT): the question, three
// answers, any scan finding that bears on it, and — behind a click — why it
// matters, with WRONG / RIGHT code for each stack when the item has examples.
export default function ChecklistItem({ item, response, findings = [], onAnswer, index, idPrefix = 'sb-check' }) {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState(0);
  const [note, setNote] = useState(response?.note ?? '');
  const [error, setError] = useState('');
  const answer = response?.answer ?? null;
  const base = `${idPrefix}-${item.key}`;
  const examples = item.examples ?? [];
  const example = examples[Math.min(tab, examples.length - 1)];

  const save = async (nextAnswer, nextNote) => {
    setError('');
    const err = await onAnswer(item.key, nextAnswer, nextNote);
    if (err) setError(err);
  };

  return (
    <li className="bg-paper border border-coffee-200 rounded-xl p-4">
      <p className="text-[11px] font-mono uppercase tracking-wide text-coffee-600 mb-1">Check {index + 1}{item.ref ? ` · ${item.ref}` : ''}</p>
      <h3 className="font-semibold text-ink mb-1">{item.title}</h3>

      {findings.length > 0 && (
        <div className="flex items-start gap-2 text-sm bg-rust/5 border border-rust/30 rounded-lg p-3 my-3" role="note">
          <AlertTriangle size={16} className="shrink-0 mt-0.5 text-rust" aria-hidden="true" />
          <div>
            <p className="font-medium text-ink">Your latest code scan found {findings.length === 1 ? 'a problem' : `${findings.length} problems`} here</p>
            <ul className="mt-1 space-y-1 text-coffee-700">
              {findings.map((f) => (
                <li key={f.id}>
                  <span className="font-medium">{findingInfo(f.finding_key).title}</span>
                  {f.evidence_masked && <span className="block text-xs break-words">{f.evidence_masked}</span>}
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}

      <fieldset>
        <legend className="text-sm text-coffee-700 mb-3">{item.question}</legend>
        <div className="flex flex-wrap gap-2">
          {NDPA_ANSWERS.map((a) => {
            const id = `${base}-${a.value}`;
            const chosen = answer === a.value;
            return (
              <label
                key={a.value}
                htmlFor={id}
                className={`cursor-pointer text-sm px-4 py-2 rounded-full border min-h-[40px] inline-flex items-center ${chosen ? ANSWER_TONE[a.value] : 'border-coffee-300 text-coffee-700 bg-cream'}`}
              >
                <input
                  id={id}
                  type="radio"
                  name={base}
                  value={a.value}
                  className="sr-only"
                  checked={chosen}
                  onChange={() => save(a.value, note)}
                />
                {a.label}
              </label>
            );
          })}
        </div>
      </fieldset>

      <button
        type="button"
        className="mt-3 inline-flex items-center gap-1 text-sm text-coffee-700 hover:text-ink"
        aria-expanded={open}
        aria-controls={`${base}-why`}
        onClick={() => setOpen((o) => !o)}
      >
        {examples.length ? 'Why this matters, with code' : 'Why this matters'} <ChevronDown size={14} className={`transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden="true" />
      </button>

      {open && (
        <div id={`${base}-why`} className="mt-3 space-y-3 text-sm">
          <p className="text-coffee-700 leading-relaxed">{item.explain}</p>
          {example && (
            <>
              <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Your stack">
                {examples.map((ex, i) => (
                  <button
                    key={ex.label}
                    type="button"
                    role="tab"
                    id={`${base}-tab-${i}`}
                    aria-selected={tab === i}
                    aria-controls={`${base}-panel`}
                    onClick={() => setTab(i)}
                    className={`text-xs px-2.5 py-1.5 rounded-full border ${tab === i ? 'border-ink bg-ink text-cream' : 'border-coffee-200 text-coffee-700'}`}
                  >
                    {ex.label}
                  </button>
                ))}
              </div>
              <div id={`${base}-panel`} role="tabpanel" aria-labelledby={`${base}-tab-${Math.min(tab, examples.length - 1)}`} className="space-y-3">
                <ExampleCode kind="wrong" code={example.wrong} id={`${base}-wrong`} />
                <ExampleCode kind="right" code={example.right} id={`${base}-right`} />
              </div>
            </>
          )}
          {answer && (
            <div>
              <label htmlFor={`${base}-note`} className="block text-xs font-medium text-coffee-700 mb-1">Your note (optional, for your team)</label>
              <textarea
                id={`${base}-note`}
                rows={2}
                maxLength={1000}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                onBlur={() => { if (note.trim() !== (response?.note ?? '')) save(answer, note); }}
                className={INPUT_CLASS}
                placeholder="e.g. Webhook route checks the signature since v1.4"
              />
            </div>
          )}
        </div>
      )}

      {error && <p className="text-xs text-rust mt-2" role="alert">{error}</p>}
    </li>
  );
}
