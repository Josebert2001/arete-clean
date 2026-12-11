import { useEffect, useState } from 'react';
import { Download, RotateCcw } from 'lucide-react';
import { usePageMeta } from '../../utils/usePageTitle';
import IncidentPlaybookView from '../../components/securebuild/IncidentPlaybookView';
import NdpaTemplates from '../../components/securebuild/NdpaTemplates';
import { INPUT_CLASS, LABEL_CLASS } from '../../components/securebuild/SbUi';
import {
  INCIDENT_TITLE, INCIDENT_DESCRIPTION, INCIDENT_STORAGE_KEY, DEADLINES,
  cleanIncidentState, parseAwareAt, deadlineFrom, timeLeft, formatWhen, playbookProgress, playbookText,
} from '../../data/securebuild/incidentPlaybook';

function readSaved() {
  try {
    return cleanIncidentState(JSON.parse(window.localStorage.getItem(INCIDENT_STORAGE_KEY) ?? 'null'));
  } catch (err) {
    console.error('Incident playbook: could not read saved progress:', err?.message);
    return cleanIncidentState(null);
  }
}

// "2026-12-05T14:30" for the current local time, as a datetime-local input wants.
function localInputValue(d) {
  const pad = (x) => String(x).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function download(text) {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = 'incident-playbook.txt';
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

// /securebuild/incident — public. Progress is kept in this browser only: the
// page has to work for someone who cannot trust their own accounts right now,
// and nothing about their incident is sent anywhere.
export default function SecureBuildIncident() {
  usePageMeta(INCIDENT_TITLE, INCIDENT_DESCRIPTION, '/securebuild/incident');
  const [state, setState] = useState(readSaved);
  const [now, setNow] = useState(() => new Date());
  const [saveError, setSaveError] = useState('');
  const [confirmReset, setConfirmReset] = useState(false);

  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 60000);
    return () => clearInterval(t);
  }, []);

  const persist = (next) => {
    setState(next);
    try {
      window.localStorage.setItem(INCIDENT_STORAGE_KEY, JSON.stringify(next));
      setSaveError('');
    } catch (err) {
      console.error('Incident playbook: could not save progress:', err?.message);
      setSaveError('This browser is not saving your progress (private mode or storage full). Download the checklist to keep it.');
    }
  };

  const awareAt = parseAwareAt(state.awareAt, now);
  const deadline = deadlineFrom(awareAt);
  const left = timeLeft(deadline, now);
  const { done, total } = playbookProgress(state.ticks);
  const futureTyped = state.awareAt && !awareAt;

  const clock = (
    <section aria-labelledby="ir-clock" className="bg-paper border border-coffee-200 rounded-2xl p-5 mb-6">
      <h2 id="ir-clock" className="font-display text-xl font-bold text-ink mb-3">Your 72-hour clock</h2>
      <label htmlFor="ir-aware-at" className={LABEL_CLASS}>When did you become aware of the incident?</label>
      <div className="flex flex-wrap gap-2 mb-3">
        <input
          id="ir-aware-at"
          type="datetime-local"
          value={state.awareAt}
          max={localInputValue(now)}
          onChange={(e) => persist({ ...state, awareAt: e.target.value })}
          className={`${INPUT_CLASS} sm:w-auto`}
        />
        <button type="button" className="btn-ghost text-sm" onClick={() => persist({ ...state, awareAt: localInputValue(new Date()) })}>Just now</button>
      </div>
      {futureTyped && <p className="text-sm text-rust" role="alert">That time is in the future. Enter when you first learned of it.</p>}
      {deadline ? (
        <div aria-live="polite">
          <ul className="space-y-1 text-sm text-coffee-800">
            {Object.entries(DEADLINES).map(([key, d]) => (
              <li key={key}><strong>{d.label}</strong> by {formatWhen(deadline)} <span className="text-coffee-600">({d.law})</span></li>
            ))}
          </ul>
          <p className={`mt-2 text-sm font-medium ${left.overdue ? 'text-rust' : left.hours < 24 ? 'text-ember' : 'text-moss'}`}>
            {left.text}.{left.overdue && ' Send them anyway, today — and say in the notice why it is late.'}
          </p>
        </div>
      ) : (
        <p className="text-sm text-coffee-700">Both legal deadlines run for 72 hours from this moment. If you are not sure, use the earliest time you could reasonably have known.</p>
      )}
    </section>
  );

  const toolbar = (
    <div className="flex flex-wrap items-center gap-3 mb-6">
      <p className="text-sm text-coffee-700 mr-auto" aria-live="polite">{done} of {total} steps done · saved on this device only</p>
      <button type="button" className="btn-ghost text-sm" onClick={() => download(playbookText({ awareAt, ticks: state.ticks, now: new Date() }))}>
        <Download size={14} aria-hidden="true" /> Download checklist
      </button>
      {confirmReset ? (
        <span className="inline-flex gap-2">
          <button type="button" className="btn-ghost text-sm text-rust" onClick={() => { persist(cleanIncidentState(null)); setConfirmReset(false); }}>Yes, clear it</button>
          <button type="button" className="btn-ghost text-sm" onClick={() => setConfirmReset(false)}>Keep it</button>
        </span>
      ) : (
        <button type="button" className="btn-ghost text-sm" onClick={() => setConfirmReset(true)}><RotateCcw size={14} aria-hidden="true" /> Start over</button>
      )}
      {saveError && <p className="w-full text-sm text-rust" role="alert">{saveError}</p>}
    </div>
  );

  return (
    <IncidentPlaybookView
      ticks={state.ticks}
      onTick={(id, checked) => {
        const ticks = { ...state.ticks };
        if (checked) ticks[id] = true; else delete ticks[id];
        persist({ ...state, ticks });
      }}
      clock={clock}
      toolbar={toolbar}
      templates={<NdpaTemplates initialTab="breach-ndpc" />}
    />
  );
}
