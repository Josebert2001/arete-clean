import { useState } from 'react';
import { PROJECT_TYPES, PROJECT_CATEGORIES, validateProject } from '../../data/securebuild/profileQuestions';
import { INPUT_CLASS, LABEL_CLASS } from './SbUi';

const EMPTY = { name: '', description: '', type: 'web_app', category: 'fintech', url: '', repo_url: '' };

export default function ProjectForm({ initial, onSave, onCancel, submitLabel = 'Save project', idPrefix = 'sb-project' }) {
  const [form, setForm] = useState(() => ({ ...EMPTY, ...Object.fromEntries(Object.entries(initial ?? {}).map(([k, v]) => [k, v ?? ''])) }));
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const field = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));
  const id = (key) => `${idPrefix}-${key}`;

  const submit = async (event) => {
    event.preventDefault();
    const problem = validateProject(form);
    if (problem) { setError(problem); return; }
    setSaving(true);
    setError('');
    const saveError = await onSave(form);
    setSaving(false);
    if (saveError) setError(saveError);
  };

  const urlChanged = initial?.url && form.url.trim() !== initial.url;

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      <div>
        <label htmlFor={id('name')} className={LABEL_CLASS}>Project name</label>
        <input id={id('name')} type="text" maxLength={80} value={form.name} onChange={field('name')} className={INPUT_CLASS} placeholder="e.g. PayLite checkout" />
      </div>
      <div>
        <label htmlFor={id('description')} className={LABEL_CLASS}>What it does <span className="text-coffee-500">(optional)</span></label>
        <textarea id={id('description')} rows={2} maxLength={500} value={form.description} onChange={field('description')} className={INPUT_CLASS} />
      </div>
      <div className="grid sm:grid-cols-2 gap-4">
        <div>
          <label htmlFor={id('type')} className={LABEL_CLASS}>Kind of product</label>
          <select id={id('type')} value={form.type} onChange={field('type')} className={INPUT_CLASS}>
            {PROJECT_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor={id('category')} className={LABEL_CLASS}>Category</label>
          <select id={id('category')} value={form.category} onChange={field('category')} className={INPUT_CLASS}>
            {PROJECT_CATEGORIES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
          </select>
        </div>
      </div>
      <div>
        <label htmlFor={id('url')} className={LABEL_CLASS}>Live URL <span className="text-coffee-500">(optional — needed for the website checks)</span></label>
        <input id={id('url')} type="url" inputMode="url" autoComplete="url" maxLength={300} value={form.url} onChange={field('url')} className={INPUT_CLASS} placeholder="https://yourapp.com" />
        {urlChanged && <p className="text-xs text-ember mt-2">Changing the URL means proving ownership again, with a new token.</p>}
      </div>
      <div>
        <label htmlFor={id('repo_url')} className={LABEL_CLASS}>Public GitHub repo <span className="text-coffee-500">(optional)</span></label>
        <input id={id('repo_url')} type="url" inputMode="url" maxLength={300} value={form.repo_url} onChange={field('repo_url')} className={INPUT_CLASS} placeholder="https://github.com/you/your-repo" />
      </div>
      {error && <p className="text-sm text-rust" role="alert">{error}</p>}
      <div className="flex flex-wrap gap-3">
        <button type="submit" className="btn-primary disabled:opacity-50" disabled={saving}>{saving ? 'Saving…' : submitLabel}</button>
        {onCancel && <button type="button" className="btn-ghost" onClick={onCancel}>Cancel</button>}
      </div>
    </form>
  );
}
