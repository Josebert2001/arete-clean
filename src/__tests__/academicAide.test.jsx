import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import AcademicAide from '../pages/AcademicAide';

const mocks = vi.hoisted(() => ({ lecturer: {}, rpcCalls: [], catalogue: null, notes: [], reports: null }));

vi.mock('../components/useLecturer', () => ({ useLecturer: () => mocks.lecturer }));

vi.mock('../data/departments', () => ({
  getDepartment: (slug) => ({
    slug,
    name: slug === 'dataScience' ? 'Data Science' : 'Cybersecurity',
    loadCatalogue: async () => mocks.catalogue,
  }),
}));

vi.mock('../lib/supabase', () => ({
  supabase: {
    rpc: async (name) => {
      mocks.rpcCalls.push(name);
      if (name === 'admin_class_note_candidates') {
        return { data: [{ material_id: 'mat-1', course_code: 'CYB 224', course_slug: 'cyb-224', department: 'cybersecurity',
          display_name: 'week3.jpg', description: null, extracted_text: 'Risk = threat x vulnerability', uploaded_at: '2026-12-01T10:00:00Z' }], error: null };
      }
      if (name === 'admin_class_notes_overview') return { data: mocks.notes, error: null };
      if (name === 'class_material_reports') {
        return mocks.reports ?? { data: null, error: { code: 'PGRST202', message: 'not found' } };
      }
      return { data: null, error: null };
    },
  },
}));

const ACTIVE = { department: 'cybersecurity', level: '200L', academic_session: '2026/2027', active: true };
const show = () => render(<MemoryRouter><AcademicAide /></MemoryRouter>);

beforeEach(() => {
  mocks.rpcCalls.length = 0;
  mocks.notes = [];
  mocks.reports = null;
  mocks.lecturer = { status: 'ready', aideScope: ACTIVE, aideError: false };
  mocks.catalogue = {
    getCoursesByLevel: (level) => (level === 200
      ? [{ code: 'CYB 224', slug: 'cyb-224', title: 'Security Risk Management' }, { code: 'GST 211', slug: 'gst-211', title: 'Philosophy' }]
      : []),
  };
});

describe('/aide', () => {
  it('turns away anyone who is not an aide, and reads nothing', () => {
    mocks.lecturer = { status: 'ready', aideScope: null, aideError: false };
    show();
    expect(screen.getByText('Academic aides only')).toBeInTheDocument();
    expect(mocks.rpcCalls).toEqual([]);
  });

  it('says the term ended, and reads nothing, for an expired aide', () => {
    mocks.lecturer = { status: 'ready', aideScope: { ...ACTIVE, academic_session: '2025/2026', active: false }, aideError: false };
    show();
    expect(screen.getByText(/term for 2025\/2026 has ended/)).toBeInTheDocument();
    expect(mocks.rpcCalls).toEqual([]);
  });

  it('reports a failed role check instead of locking the aide out', () => {
    mocks.lecturer = { status: 'ready', aideScope: null, aideError: true };
    show();
    expect(screen.getByText('Could not check your access. Please reload the page.')).toBeInTheDocument();
  });

  it('shows the class, its courses to upload to, and the review queue', async () => {
    show();
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Cybersecurity · 200L');
    const courses = await screen.findByRole('region', { name: /Your class/ });
    expect(within(courses).getByRole('link', { name: 'CYB 224' })).toHaveAttribute('href', '/courses/cyb-224');
    expect(within(courses).getAllByRole('link')).toHaveLength(2);
    expect(await screen.findByText('Include week3.jpg')).toBeInTheDocument();
    // An aide's view: no admin-only reviewer lookup.
    expect(mocks.rpcCalls).not.toContain('admin_class_note_reviewers');
  });

  it('says so when the catalogue chunk fails to load', async () => {
    mocks.catalogue = null;
    show();
    expect(await screen.findByText('Could not load the course list. Please reload.')).toBeInTheDocument();
  });
});

describe('/aide — reports', () => {
  const note = (over) => ({ id: 'note-1', course_code: 'CYB 224', title: 'Week 2', body: 'Text', status: 'published',
    published_at: '2026-11-30T10:00:00Z', reviewed_at: '2026-11-30T10:00:00Z', source_names: 'w2.jpg', ...over });
  const report = (over) => ({ material_id: 'r', course_code: 'CYB 224', display_name: 'file.jpg', moderation_status: 'visible',
    report_count: 1, reasons: 'wrong', note_id: null, ...over });

  it('flags a waiting upload, the note a reported file feeds, and lists the rest', async () => {
    mocks.notes = [note({}), note({ id: 'note-2', title: 'Week 1', source_names: 'w1.jpg' })];
    mocks.reports = {
      data: [
        report({ material_id: 'mat-1', display_name: 'week3.jpg' }),
        report({ material_id: 'w2', note_id: 'note-1', report_count: 2, reasons: 'personal_info, wrong' }),
        report({ material_id: 'w1', note_id: 'note-2', moderation_status: 'hidden', report_count: 3, reasons: 'offensive' }),
        report({ material_id: 'loose', display_name: 'past-questions.pdf', reasons: 'copyright' }),
      ],
      error: null,
    };
    show();
    const waiting = (await screen.findByText('Include week3.jpg')).closest('li');
    expect(waiting).toHaveTextContent('Reported by students (1 report: wrong or misleading). Check it before publishing.');

    const notes = screen.getAllByRole('note');
    expect(notes[0]).toHaveTextContent('Students reported a source file (2 reports: personal information, wrong or misleading). Fix the text, or withdraw the note until it is checked.');
    expect(notes[1]).toHaveTextContent('It is hidden while an admin checks it, so students cannot see this note.');

    expect(screen.getByText('Other reported files in your courses (1)')).toBeInTheDocument();
    expect(screen.getByText(/past-questions\.pdf/).closest('li')).toHaveTextContent('1 report: copyright');
    // The aide can act on notes, but never on the file itself.
    expect(screen.queryByRole('button', { name: /Hide|Dismiss|Delete/ })).not.toBeInTheDocument();
  });

  it('still shows the queue when reports are not available yet', async () => {
    show();
    expect(await screen.findByText('Include week3.jpg')).toBeInTheDocument();
    expect(screen.queryByText(/Reported by students/)).not.toBeInTheDocument();
  });
});

