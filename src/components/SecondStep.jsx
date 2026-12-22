import { useCallback, useEffect, useState } from 'react';
import { Loader2, ShieldCheck } from 'lucide-react';
import {
  getSecondStep, removeSecondStepDevice, startSecondStepDevice, verifySecondStep,
} from '../lib/supabase';

/**
 * The second sign-in step in front of /admin: a six-digit code from an
 * authenticator app. Someone who gets into an admin's inbox or Google account
 * can sign in as them, but cannot pass this.
 *
 * This decides what the page shows. The boundary is is_admin() in the database
 * (migration 20261223000000), which refuses a session that has not passed it.
 * Losing every device is recovered from the Supabase SQL editor; the steps are
 * in that migration's header and in docs/admin-second-step.md.
 */
const addedAt = () => new Date().toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'medium' });

function explain(e) {
  switch (e?.code) {
    case 'mfa_verification_failed':
      return 'That code is not right. Codes change every 30 seconds, so use the one showing now. If it keeps failing, set your phone’s clock to automatic.';
    case 'mfa_totp_enroll_not_enabled':
    case 'mfa_totp_verify_not_enabled':
      return 'Authenticator apps are switched off for this project. In Supabase, open Authentication, then Multi-Factor, and turn on TOTP (App Authenticator).';
    case 'over_request_rate_limit':
      return 'Too many tries. Wait a few minutes, then try again.';
    case 'insufficient_aal':
      return 'Reload the page and enter a code first.';
    default:
      return 'That did not work. Check your connection and try again.';
  }
}

export default function SecondStepGate({ children }) {
  const [state, setState] = useState({ status: 'loading' });

  const load = useCallback(async () => {
    try {
      setState({ status: 'ready', ...(await getSecondStep()) });
    } catch (e) {
      console.error('Second sign-in step check failed', e);
      setState({ status: 'error' });
    }
  }, []);
  useEffect(() => { (async () => { await load(); })(); }, [load]);

  if (state.status === 'loading') {
    return <Card><Loader2 className="mx-auto h-5 w-5 animate-spin text-coffee-500" aria-label="Checking your sign-in" /></Card>;
  }
  if (state.status === 'error') {
    return (
      <Card>
        <p role="alert" className="text-coffee-700">Could not check your second sign-in step.</p>
        <button type="button" onClick={load} className="btn-primary mt-4 text-sm">Try again</button>
      </Card>
    );
  }
  if (state.passed) return children;

  if (state.devices.length === 0) {
    return (
      <Card>
        <Title>Set up your second sign-in step</Title>
        <p className="mb-5 text-sm text-coffee-700">
          Admin pages now need a code from an authenticator app on your phone, such as Google
          Authenticator or Microsoft Authenticator. You enter it once each time you sign in.
        </p>
        <AddDevice name="Device" onDone={load} />
      </Card>
    );
  }
  return (
    <Card>
      <Title>Enter your sign-in code</Title>
      <p className="mb-5 text-sm text-coffee-700">Open your authenticator app and type the six-digit code for Areté.</p>
      <CodeForm label="Six-digit code" action="Continue" onDone={load}
        // Any registered device will do, and a code does not say which one it
        // came from, so try each until one accepts it.
        verify={async (code) => {
          let wrong;
          for (const d of state.devices) {
            try { await verifySecondStep(d.id, code); return; } catch (e) {
              if (e?.code !== 'mfa_verification_failed') throw e;
              wrong = e;
            }
          }
          throw wrong;
        }} />
      <p className="mt-5 text-xs text-coffee-600">
        Lost your phone? Use your backup device. If you have none, the site owner can reset this in Supabase.
      </p>
    </Card>
  );
}

/** "Your sign-in devices" on /admin, shown only once the step has been passed. */
export function SecondStepDevices() {
  const [devices, setDevices] = useState(null);
  const [adding, setAdding]   = useState(false);
  const [confirmId, setConfirmId] = useState(null);
  const [busy, setBusy]       = useState(false);
  const [error, setError]     = useState('');

  const load = useCallback(async () => {
    try {
      setDevices((await getSecondStep()).devices);
      setError('');
    } catch (e) {
      console.error('Sign-in devices failed to load', e);
      setError('Could not load your sign-in devices. Please reload.');
    }
  }, []);
  useEffect(() => { (async () => { await load(); })(); }, [load]);

  const remove = async (id) => {
    setBusy(true);
    try {
      await removeSecondStepDevice(id);
      setConfirmId(null);
      await load();
    } catch (e) {
      console.error('Removing a sign-in device failed', e);
      setError(explain(e));
    }
    setBusy(false);
  };

  return (
    <section aria-labelledby="second-step-heading" className="mb-10 rounded-2xl border border-coffee-200 bg-cream p-5 sm:p-6">
      <h2 id="second-step-heading" className="font-display text-xl font-bold text-ink">Your sign-in devices</h2>
      {devices?.length === 1 && (
        <p className="mt-2 text-sm text-rust">
          You have one device. If you lose it, you are locked out of this page until it is reset in
          Supabase. Add a backup on another phone or a password manager.
        </p>
      )}
      {error && <p role="alert" className="mt-2 text-sm text-rust">{error}</p>}
      {devices && (
        <ul className="mt-4 divide-y divide-coffee-200 rounded-xl border border-coffee-200 bg-paper text-sm">
          {devices.map((d) => (
            <li key={d.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
              <span className="text-ink">{d.friendly_name || 'Authenticator app'}</span>
              {/* The last device cannot go: the page would then ask for a new
                  setup from whoever signs in next. */}
              {devices.length > 1 && (confirmId === d.id
                ? <span className="flex gap-2">
                  <button type="button" disabled={busy} onClick={() => remove(d.id)} className="btn-primary text-xs">Confirm remove</button>
                  <button type="button" onClick={() => setConfirmId(null)} className="btn-ghost text-xs">Cancel</button>
                </span>
                : <button type="button" onClick={() => setConfirmId(d.id)} className="btn-ghost text-xs">Remove</button>)}
            </li>
          ))}
        </ul>
      )}
      {devices && (adding
        ? <div className="mt-5">
          <AddDevice name="Backup device" onDone={async () => { setAdding(false); await load(); }} />
          <button type="button" onClick={() => setAdding(false)} className="mt-3 text-xs font-medium text-coffee-700 underline hover:text-ink">Cancel</button>
        </div>
        : <button type="button" onClick={() => setAdding(true)} className="btn-ghost mt-4 text-sm">Add a backup device</button>)}
    </section>
  );
}

function AddDevice({ name, onDone }) {
  const [setup, setSetup] = useState(null);
  const [busy, setBusy]   = useState(false);
  const [error, setError] = useState('');

  const start = async () => {
    setBusy(true);
    setError('');
    try {
      // Supabase refuses two devices with the same name, so the time goes in it.
      setSetup(await startSecondStepDevice(`${name}, added ${addedAt()}`));
    } catch (e) {
      console.error('Second sign-in step setup failed', e);
      setError(explain(e));
    }
    setBusy(false);
  };

  if (!setup) {
    return (
      <>
        {error && <p role="alert" className="mb-3 text-sm text-rust">{error}</p>}
        <button type="button" onClick={start} disabled={busy} className="btn-primary text-sm disabled:opacity-60">
          {busy ? 'Preparing…' : 'Show the code to scan'}
        </button>
      </>
    );
  }
  return (
    <div>
      <p className="mb-3 text-sm text-coffee-700">1. In your authenticator app, add an account and scan this.</p>
      {/* White behind the code in dark mode too, or phones cannot read it. */}
      <img src={setup.qrCode} alt="Code to scan with your authenticator app" width="192" height="192" className="mb-3 rounded-lg bg-white p-2" />
      <p className="mb-5 text-xs text-coffee-600">
        On this phone already? Choose “enter a setup key” in the app and type:{' '}
        <code className="select-all break-all font-mono text-ink">{setup.secret}</code>
      </p>
      <CodeForm label="2. Type the six-digit code the app shows" action="Finish setup"
        verify={(code) => verifySecondStep(setup.id, code)} onDone={onDone} />
    </div>
  );
}

function CodeForm({ label, action, verify, onDone }) {
  const [code, setCode]   = useState('');
  const [busy, setBusy]   = useState(false);
  const [error, setError] = useState('');

  const submit = async (e) => {
    e.preventDefault();
    if (code.length !== 6) { setError('Type all six digits.'); return; }
    setBusy(true);
    setError('');
    try {
      await verify(code);
    } catch (err) {
      setError(explain(err));
      setCode('');
      setBusy(false);
      return;
    }
    await onDone();
    setBusy(false);
  };

  return (
    <form onSubmit={submit}>
      <label htmlFor="second-step-code" className="mb-2 block text-sm font-medium text-ink">{label}</label>
      <div className="flex flex-wrap gap-2">
        <input id="second-step-code" type="text" inputMode="numeric" autoComplete="one-time-code"
          value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
          className="w-36 rounded-lg border border-coffee-300 bg-paper px-3 py-2 font-mono text-lg tracking-widest text-ink" />
        <button type="submit" disabled={busy} className="btn-primary text-sm disabled:opacity-60">{busy ? 'Checking…' : action}</button>
      </div>
      {error && <p role="alert" className="mt-3 text-sm text-rust">{error}</p>}
    </form>
  );
}

function Card({ children }) {
  return (
    <div className="mx-auto max-w-lg px-4 py-16 sm:px-6">
      <div className="rounded-2xl border border-coffee-200 bg-cream p-6">{children}</div>
    </div>
  );
}

function Title({ children }) {
  return (
    <h1 className="mb-3 flex items-center gap-2 font-display text-2xl font-bold text-ink">
      <ShieldCheck className="h-6 w-6 shrink-0 text-moss" aria-hidden="true" /> {children}
    </h1>
  );
}
