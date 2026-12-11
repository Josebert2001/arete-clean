import { useState } from 'react';
import { ChevronDown, FileText } from 'lucide-react';
import { NDPA_ANSWERS } from '../../data/securebuild/ndpaChecklist';
import { INPUT_CLASS } from './SbUi';

const ANSWER_TONE = {
  yes: 'bg-moss text-cream border-moss',
  no: 'bg-rust text-cream border-rust',
  not_sure: 'bg-ember text-cream border-ember',
};

// One checklist item: the question, three answers, "why" behind a click, and
// an optional note saved when the field loses focus.
export default function NdpaItem({ item, response, onAnswer, onTemplate, index }) {
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState(response?.note ?? '');
  const [error, setError] = useState('');
  const answer = response?.answer ?? null;
  const base = `sb-ndpa-${item.key}`;

  const save = async (nextAnswer, nextNote) => {
    setError('');
    const err = await onAnswer(item.key, nextAnswer, nextNote);
    if (err) setError(err);
  };

  return (
    <li className="bg-paper border border-coffee-200 rounded-xl p-4">
      <p className="text-[11px] font-mono uppercase tracking-wide text-coffee-600 mb-1">{index + 1} · {item.ref}</p>
      <h3 className="font-semibold text-ink mb-1">{item.title}</h3>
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
        Why this matters <ChevronDown size={14} className={`transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden="true" />
      </button>

      {open && (
        <div id={`${base}-why`} className="mt-3 space-y-3 text-sm">
          <p className="text-coffee-700 leading-relaxed">{item.explain}</p>
          <p className="text-coffee-700"><span className="font-medium text-ink">Example: </span>{item.example}</p>
          {item.template && (
            <button type="button" className="btn-ghost text-sm" onClick={() => onTemplate(item.template)}>
              <FileText size={14} /> Open the template
            </button>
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
                placeholder="e.g. Policy drafted, waiting for review"
              />
            </div>
          )}
        </div>
      )}

      {error && <p className="text-xs text-rust mt-2" role="alert">{error}</p>}
    </li>
  );
}
