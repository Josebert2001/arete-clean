import { useState } from 'react';
import {
  THREAT_QUESTIONS, THREAT_ANSWER_MAX, THREAT_MODEL_MAX_BYTES, cleanThreatModel, threatModelBytes,
} from '../../data/securebuild/auditWizard';
import { INPUT_CLASS, LABEL_CLASS } from './SbUi';

// Step 1: short free-text answers about what is being protected and from whom.
// Each field saves when it loses focus; the choice saves on click.
export default function ThreatModelForm({ initial, onSave }) {
  const [values, setValues] = useState(() => cleanThreatModel(initial));
  const [saved, setSaved] = useState(() => cleanThreatModel(initial));
  const [error, setError] = useState('');

  const commit = async (next) => {
    const clean = cleanThreatModel(next);
    if (JSON.stringify(clean) === JSON.stringify(saved)) return;
    if (threatModelBytes(clean) > THREAT_MODEL_MAX_BYTES) {
      setError('Your answers are too long to save. Shorten one or two of them.');
      return;
    }
    setError('');
    const err = await onSave(clean);
    if (err) setError(err); else setSaved(clean);
  };

  const set = (key, value) => setValues((v) => ({ ...v, [key]: value }));

  return (
    <div className="space-y-5">
      {THREAT_QUESTIONS.map((q) => {
        const id = `sb-threat-${q.key}`;
        if (q.choice) {
          return (
            <fieldset key={q.key}>
              <legend className={LABEL_CLASS}>{q.label}</legend>
              <div className="flex flex-wrap gap-2">
                {q.choice.map((c) => {
                  const cid = `${id}-${c.value}`;
                  const chosen = values[q.key] === c.value;
                  return (
                    <label key={c.value} htmlFor={cid} className={`cursor-pointer text-sm px-4 py-2 rounded-full border min-h-[40px] inline-flex items-center ${chosen ? 'bg-ink text-cream border-ink' : 'border-coffee-300 text-coffee-700 bg-cream'}`}>
                      <input
                        id={cid}
                        type="radio"
                        name={id}
                        value={c.value}
                        className="sr-only"
                        checked={chosen}
                        onChange={() => { const next = { ...values, [q.key]: c.value }; setValues(next); commit(next); }}
                      />
                      {c.label}
                    </label>
                  );
                })}
              </div>
            </fieldset>
          );
        }
        return (
          <div key={q.key}>
            <label htmlFor={id} className={LABEL_CLASS}>{q.label}</label>
            {q.hint && <p id={`${id}-hint`} className="text-xs text-coffee-600 -mt-1 mb-2">{q.hint}</p>}
            <textarea
              id={id}
              rows={2}
              maxLength={THREAT_ANSWER_MAX}
              aria-describedby={q.hint ? `${id}-hint` : undefined}
              value={values[q.key] ?? ''}
              placeholder={q.placeholder}
              onChange={(e) => set(q.key, e.target.value)}
              onBlur={() => commit(values)}
              className={INPUT_CLASS}
            />
          </div>
        );
      })}
      {error && <p className="text-sm text-rust" role="alert">{error}</p>}
    </div>
  );
}
