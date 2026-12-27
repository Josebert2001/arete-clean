import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { rpcAction } from '../utils/rpcAction';
import { getDepartment } from '../data/departments';

/**
 * Admin: who a reg number belongs to. Lists every number that more than one
 * account uses, and looks one up. Confirming an account blanks the number on
 * the others and stops anyone else from using it (20261222150000).
 */
export default function RegNumbers() {
  const [status, setStatus]     = useState('loading'); // loading | ready | missing | error
  const [accounts, setAccounts] = useState([]);
  const [reg, setReg]           = useState('');
  const [shown, setShown]       = useState(''); // the number looked up; '' = the clashes
  const [confirmId, setConfirmId] = useState(null);
  const [busy, setBusy]         = useState(false);
  const [message, setMessage]   = useState(null);

  const load = useCallback(async (number) => {
    const { data, error } = await supabase.rpc('admin_reg_accounts', { p_reg: number || null });
    if (error) {
      setStatus(['PGRST202', '42883'].includes(error.code) ? 'missing' : 'error');
      return;
    }
    setAccounts(data ?? []);
    setShown(number);
    setStatus('ready');
  }, []);

  useEffect(() => { (async () => { await load(''); })(); }, [load]);

  async function decide(account, confirmed) {
    setBusy(true);
    setConfirmId(null);
    const res = await rpcAction('admin_confirm_reg', { p_student_id: account.id, p_confirmed: confirmed }, 'Could not save that. Please try again.');
    await load(shown);
    setBusy(false);
    setMessage(res);
  }

  function search(e) {
    e.preventDefault();
    setMessage(null);
    load(reg.trim());
  }

  return (
    <section aria-labelledby="reg-numbers-heading" className="mt-10 rounded-2xl border border-coffee-200 bg-cream p-5 sm:p-6">
      <h2 id="reg-numbers-heading" className="font-display text-xl font-bold text-ink">Reg numbers</h2>
      <p className="mb-4 text-sm text-coffee-700">
        Students type their own reg number. Look at the student&apos;s ID card, then confirm the right account:
        nobody else can use that number afterwards.
      </p>

      {status === 'missing' && (
        <p className="text-sm text-coffee-700">Apply migration 20261222150000 to confirm reg numbers.</p>
      )}
      {status === 'error' && <p className="text-sm text-rust">Could not load reg numbers. Please reload the page.</p>}
      {status === 'ready' && (
        <>
          <form onSubmit={search} className="mb-4 flex flex-wrap items-end gap-2">
            <label htmlFor="reg-lookup" className="flex-1">
              <span className="mb-1 block text-sm font-medium text-ink">Look up one number</span>
              <input
                id="reg-lookup" type="text" value={reg} onChange={e => setReg(e.target.value)}
                className="w-full rounded-lg border border-coffee-300 bg-paper px-3 py-2 text-sm text-ink"
              />
            </label>
            <button type="submit" disabled={busy} className="btn-ghost text-sm disabled:opacity-60">Look up</button>
          </form>
          {message && (
            <p role="status" className={`mb-4 text-sm ${message.ok ? 'text-moss' : 'text-rust'}`}>{message.text}</p>
          )}
          <h3 className="mb-2 text-sm font-medium text-ink">
            {shown ? `Accounts using ${shown}` : 'Numbers used by more than one account'}
          </h3>
          {accounts.length === 0 ? (
            <p className="text-sm text-coffee-700">None.</p>
          ) : (
            <ul className="divide-y divide-coffee-200 rounded-xl border border-coffee-200 bg-paper">
              {accounts.map(a => (
                <li key={a.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                  <div className="min-w-0">
                    <p className="truncate font-medium text-ink">
                      <span className="font-mono text-sm">{a.reg_number}</span> · {a.full_name}
                    </p>
                    <p className="text-xs text-coffee-500">
                      {a.email} · {getDepartment(a.department).name}{a.level ? ` · ${a.level}` : ''}
                      {' · '}joined {new Date(a.created_at).toLocaleDateString()}
                      {' · '}{Number(a.classes_marked)} {Number(a.classes_marked) === 1 ? 'class' : 'classes'} attended
                    </p>
                  </div>
                  {a.confirmed ? (
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-medium text-moss">Confirmed</span>
                      <button type="button" disabled={busy} onClick={() => decide(a, false)} className="btn-ghost text-xs">Undo</button>
                    </div>
                  ) : confirmId === a.id ? (
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs text-rust">Any other account loses this number.</span>
                      <button type="button" disabled={busy} onClick={() => decide(a, true)} className="btn-primary text-xs">Yes, confirm</button>
                      <button type="button" onClick={() => setConfirmId(null)} className="btn-ghost text-xs">Cancel</button>
                    </div>
                  ) : (
                    <button type="button" disabled={busy} onClick={() => setConfirmId(a.id)} className="btn-ghost text-xs">
                      ID card matches
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </section>
  );
}
