import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronDown, GraduationCap } from 'lucide-react';
import { WIZARD_ANSWERS, NA_LABEL } from '../../data/securebuild/auditWizard';
import { SEVERITY_LABEL } from '../../data/securebuild/findings';
import { INPUT_CLASS } from './SbUi';

const ANSWER_TONE = {
  yes: 'bg-moss text-cream border-moss',
  no: 'bg-rust text-cream border-rust',
  not_sure: 'bg-ember text-cream border-ember',
  na: 'bg-coffee-600 text-cream border-coffee-600',
};
const SEV_TONE = { critical: 'text-rust', high: 'text-rust', medium: 'text-ember', low: 'text-coffee-600' };

// One audit question: severity, the question, Yes / No / Not sure (and
// "Does not apply" where that is a real answer), and why + how to fix behind
// a click, with an optional note.
export default function WizardItem({ item, response, onAnswer }) {
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState(response?.note ?? '');
  const [error, setError] = useState('');
  const answer = response?.answer ?? null;
  const base = `sb-wiz-${item.key.replace(/\./g, '-')}`;
  const options = item.allowNa ? [...WIZARD_ANSWERS, { value: 'na', label: NA_LABEL }] : WIZARD_ANSWERS;

  const save = async (nextAnswer, nextNote) => {
    setError('');
    const err = await onAnswer(item.key, nextAnswer, nextNote);
    if (err) setError(err);
  };

  return (
    <li className="bg-paper border border-coffee-200 rounded-xl p-4">
      <p className={`text-[11px] font-mono uppercase tracking-wide mb-1 ${SEV_TONE[item.severity] ?? 'text-coffee-600'}`}>
        {SEVERITY_LABEL[item.severity]} if missing
      </p>
      <h3 className="font-semibold text-ink mb-1">{item.title}</h3>
      <fieldset>
        <legend className="text-sm text-coffee-700 mb-3">{item.question}</legend>
        <div className="flex flex-wrap gap-2">
          {options.map((a) => {
            const id = `${base}-${a.value}`;
            const chosen = answer === a.value;
            return (
              <label
                key={a.value}
                htmlFor={id}
                className={`cursor-pointer text-sm px-4 py-2 rounded-full border min-h-[40px] inline-flex items-center ${chosen ? ANSWER_TONE[a.value] : 'border-coffee-300 text-coffee-700 bg-cream'}`}
              >
                <input id={id} type="radio" name={base} value={a.value} className="sr-only" checked={chosen} onChange={() => save(a.value, note)} />
                {a.label}
              </label>
            );
          })}
        </div>
        {item.allowNa && item.naHint && <p className="text-xs text-coffee-600 mt-2">“{NA_LABEL}” means: {item.naHint}.</p>}
      </fieldset>

      <button
        type="button"
        className="mt-3 inline-flex items-center gap-1 text-sm text-coffee-700 hover:text-ink"
        aria-expanded={open}
        aria-controls={`${base}-why`}
        onClick={() => setOpen((o) => !o)}
      >
        Why it matters and how to fix it <ChevronDown size={14} className={`transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden="true" />
      </button>

      {open && (
        <div id={`${base}-why`} className="mt-3 space-y-3 text-sm">
          <p className="text-coffee-700 leading-relaxed">{item.explain}</p>
          <p className="text-coffee-700 leading-relaxed"><span className="font-medium text-ink">How to fix it: </span>{item.fix}</p>
          {item.learn && (
            <Link to={item.learn.path} className="inline-flex items-center gap-1.5 text-moss underline underline-offset-2">
              <GraduationCap size={15} aria-hidden="true" /> Learn: {item.learn.label}
            </Link>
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
              />
            </div>
          )}
        </div>
      )}

      {error && <p className="text-xs text-rust mt-2" role="alert">{error}</p>}
    </li>
  );
}
