import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import AcademicAide from '../pages/AcademicAide';

const mocks = vi.hoisted(() => ({ lecturer: {}, rpcCalls: [], catalogue: null }));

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
      if (name === 'admin_class_notes_overview') return { data: [], error: null };
      return { data: null, error: null };
    },
  },
}));

const ACTIVE = { department: 'cybersecurity', level: '200L', academic_session: '2026/2027', active: true };
const show = () => render(<MemoryRouter><AcademicAide /></MemoryRouter>);

beforeEach(() => {
  mocks.rpcCalls.length = 0;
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
