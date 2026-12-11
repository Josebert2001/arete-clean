import { describe, it, expect, beforeEach, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { render, screen, fireEvent, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import {
  PHASES, ALL_STEP_IDS, NGCERT, INCIDENT_STORAGE_KEY, PLAYBOOK_DISCLAIMER,
  parseAwareAt, deadlineFrom, timeLeft, cleanIncidentState, playbookText, playbookProgress,
} from '../data/securebuild/incidentPlaybook';
import IncidentPlaybookView from '../components/securebuild/IncidentPlaybookView';
import SecureBuildIncident from '../pages/securebuild/SecureBuildIncident';

const pad = (x) => String(x).padStart(2, '0');
const local = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
const hoursAgo = (h) => new Date(Date.now() - h * 3600 * 1000);

describe('incident playbook content', () => {
  it('has unique, storable phase and step ids', () => {
    expect(new Set(ALL_STEP_IDS).size).toBe(ALL_STEP_IDS.length);
    for (const id of ALL_STEP_IDS) expect(id).toMatch(/^[a-z0-9-]+\.[a-z0-9-]+$/);
    expect(PHASES.map((p) => p.id)).toEqual(['first-hour', 'rotate', 'evidence', 'assess', 'report', 'recover', 'after']);
  });

  it('carries both 72-hour duties, with their law, and the real ngCERT channels', () => {
    const report = PHASES.find((p) => p.id === 'report').steps;
    expect(report.find((s) => s.deadline === 'ndpc').body).toMatch(/section 40 of the Nigeria Data Protection Act 2023.*72 hours of becoming aware/);
    expect(report.find((s) => s.deadline === 'cert').body).toMatch(/Cybercrimes \(Amendment\) Act 2024.*72 hours/);
    expect(NGCERT).toMatchObject({ form: 'https://cert.gov.ng/incident-report', email: 'incident@cert.gov.ng' });
  });

  it('says it is guidance, unreviewed by a lawyer, and tells the builder not to wipe evidence first', () => {
    expect(PLAYBOOK_DISCLAIMER).toMatch(/not legal advice/);
    expect(PLAYBOOK_DISCLAIMER).toMatch(/not been reviewed by a lawyer/);
    const first = PHASES[0].steps.map((s) => s.id);
    expect(first.indexOf('do-not-wipe')).toBeLessThan(first.indexOf('contain'));
  });

  it('describes only defensive work', () => {
    const words = PHASES.flatMap((p) => p.steps.map((s) => `${s.title} ${s.body}`)).join(' ');
    expect(words).not.toMatch(/hack back|retaliat|exploit their|counter-?attack/i);
  });
});

describe('the 72-hour clock', () => {
  it('parses a datetime-local value and refuses junk or a time well in the future', () => {
    const now = new Date(2026, 11, 5, 12, 0);
    expect(parseAwareAt('2026-12-05T09:30', now)).toEqual(new Date(2026, 11, 5, 9, 30));
    expect(parseAwareAt('2026-12-08T09:30', now)).toBeNull();
    expect(parseAwareAt('yesterday', now)).toBeNull();
    expect(parseAwareAt('', now)).toBeNull();
    expect(parseAwareAt(undefined, now)).toBeNull();
  });

  it('counts 72 hours and words the time left by urgency', () => {
    const aware = new Date(2026, 11, 5, 9, 0);
    const due = deadlineFrom(aware);
    expect(due.getTime() - aware.getTime()).toBe(72 * 3600 * 1000);
    expect(timeLeft(due, new Date(2026, 11, 5, 10, 30)).text).toBe('70 hours left');
    expect(timeLeft(due, new Date(2026, 11, 8, 8, 30)).text).toBe('less than an hour left');
    expect(timeLeft(due, new Date(2026, 11, 8, 10, 0))).toMatchObject({ overdue: true, text: '1 hour overdue' });
    expect(timeLeft(null)).toBeNull();
  });

  it('cleans saved state: unknown ids and junk are dropped', () => {
    expect(cleanIncidentState({ awareAt: '2026-12-05T09:30', ticks: { 'first-hour.contain': true, 'x.y': true, 'rotate.persistence': 'yes' } }))
      .toEqual({ awareAt: '2026-12-05T09:30', ticks: { 'first-hour.contain': true } });
    expect(cleanIncidentState('nonsense')).toEqual({ awareAt: '', ticks: {} });
    expect(cleanIncidentState({ awareAt: '<script>' })).toEqual({ awareAt: '', ticks: {} });
  });

  it('writes a plain-text checklist with the deadline, ticks and contacts', () => {
    const now = new Date(2026, 11, 5, 12, 0);
    const text = playbookText({ awareAt: new Date(2026, 11, 5, 9, 0), ticks: { 'first-hour.contain': true }, now });
    expect(text).toMatch(/NDPC notice and CERT report due by: .*\(69 hours left\)/);
    expect(text).toContain('[x] Cut off the attacker’s access');
    expect(text).toContain('[ ] Do not wipe or rebuild anything yet');
    expect(text).toContain(NGCERT.email);
    expect(text).toContain(PLAYBOOK_DISCLAIMER);
    expect(playbookText({ now })).toMatch(/Became aware: \[date and time\]/);
    expect(playbookProgress({ 'first-hour.contain': true })).toEqual({ done: 1, total: ALL_STEP_IDS.length });
  });
});

describe('static (prerendered) playbook', () => {
  it('prints every step, both templates and the contacts, with nothing interactive', () => {
    const html = renderToStaticMarkup(<IncidentPlaybookView />);
    for (const p of PHASES) for (const s of p.steps) expect(html).toContain(s.title);
    expect(html).toContain('I got hacked. What now?');
    expect(html).toContain('mailto:incident@cert.gov.ng');
    expect(html).toContain('Personal data breach notification');
    expect(html).toContain('a security incident affecting your');
    expect(html).not.toContain('<input');
    expect(html).not.toContain('<button');
  });
});

describe('/securebuild/incident', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  const renderPage = () => render(<MemoryRouter><SecureBuildIncident /></MemoryRouter>);

  it('ticks steps and keeps them on this device', () => {
    renderPage();
    const box = screen.getByRole('checkbox', { name: 'Do not wipe or rebuild anything yet' });
    fireEvent.click(box);
    expect(box).toBeChecked();
    expect(JSON.parse(window.localStorage.getItem(INCIDENT_STORAGE_KEY)).ticks).toEqual({ 'first-hour.do-not-wipe': true });
    expect(screen.getByText(new RegExp(`1 of ${ALL_STEP_IDS.length} steps done`))).toBeInTheDocument();
  });

  it('restores saved progress', () => {
    window.localStorage.setItem(INCIDENT_STORAGE_KEY, JSON.stringify({ awareAt: local(hoursAgo(2)), ticks: { 'report.ndpc': true } }));
    renderPage();
    expect(screen.getByRole('checkbox', { name: 'Notify the NDPC within 72 hours' })).toBeChecked();
    expect(screen.getByText(/hours left/)).toBeInTheDocument();
  });

  it('shows both deadlines, and says to send anyway when they have passed', () => {
    renderPage();
    const input = screen.getByLabelText('When did you become aware of the incident?');
    fireEvent.change(input, { target: { value: local(hoursAgo(10)) } });
    const clock = screen.getByRole('region', { name: 'Your 72-hour clock' });
    expect(within(clock).getByText('Notify the NDPC')).toBeInTheDocument();
    expect(within(clock).getByText('Report to your sector CERT or ngCERT')).toBeInTheDocument();
    expect(within(clock).getByText(/6[12] hours left/)).toBeInTheDocument();

    fireEvent.change(input, { target: { value: local(hoursAgo(100)) } });
    expect(within(clock).getByText(/overdue\. Send them anyway/)).toBeInTheDocument();
  });

  it('refuses a time in the future', () => {
    renderPage();
    const later = new Date(Date.now() + 3 * 24 * 3600 * 1000);
    fireEvent.change(screen.getByLabelText('When did you become aware of the incident?'), { target: { value: local(later) } });
    expect(screen.getByRole('alert')).toHaveTextContent(/in the future/);
  });

  it('downloads the checklist and starts over only after confirming', () => {
    URL.createObjectURL = vi.fn(() => 'blob:x');
    URL.revokeObjectURL = vi.fn();
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    renderPage();
    fireEvent.click(screen.getByRole('checkbox', { name: 'Export logs before they disappear' }));
    fireEvent.click(screen.getByRole('button', { name: /Download checklist/ }));
    expect(click).toHaveBeenCalled();
    expect(URL.createObjectURL.mock.calls[0][0]).toBeInstanceOf(Blob);

    fireEvent.click(screen.getByRole('button', { name: /Start over/ }));
    expect(screen.getByRole('checkbox', { name: 'Export logs before they disappear' })).toBeChecked();
    fireEvent.click(screen.getByRole('button', { name: 'Yes, clear it' }));
    expect(screen.getByRole('checkbox', { name: 'Export logs before they disappear' })).not.toBeChecked();
    click.mockRestore();
  });

  it('opens the templates on the NDPC breach notice', () => {
    renderPage();
    expect(screen.getAllByText(/Personal data breach notification/).length).toBeGreaterThan(0);
  });
});
