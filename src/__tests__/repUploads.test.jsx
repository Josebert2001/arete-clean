import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import RepUploads from '../components/RepUploads';

const mocks = vi.hoisted(() => ({ answer: null, calls: [] }));

vi.mock('../lib/supabase', () => ({
  supabase: {
    rpc: async (name) => { mocks.calls.push(name); return mocks.answer; },
  },
}));

const upload = (over) => ({
  material_id: over.status, course_code: 'CYB 224', course_slug: 'cyb-224', display_name: `${over.status}.jpg`,
  uploaded_at: '2026-12-01T10:00:00Z', note_title: null, reviewed_at: null, ...over,
});

const show = () => render(<MemoryRouter><RepUploads /></MemoryRouter>);

beforeEach(() => {
  mocks.calls.length = 0;
  mocks.answer = { data: [], error: null };
});

describe('RepUploads', () => {
  it('reads only the rep’s own uploads through my_rep_uploads', async () => {
    mocks.answer = { data: [upload({ status: 'waiting' })], error: null };
    show();
    await screen.findByText('waiting.jpg');
    expect(mocks.calls).toEqual(['my_rep_uploads']);
  });

  it('tells the rep what happened to each upload', async () => {
    mocks.answer = {
      data: [
        upload({ status: 'waiting' }),
        upload({ status: 'published', note_title: 'Week 3 — Risk' }),
        upload({ status: 'paused', note_title: 'Week 4' }),
        upload({ status: 'withdrawn', note_title: 'Week 2' }),
        upload({ status: 'not_used' }),
        upload({ status: 'no_text' }),
        upload({ status: 'hidden' }),
      ],
      error: null,
    };
    show();
    const list = await screen.findByRole('list');
    const row = (name) => within(list).getByText(name).closest('li');
    expect(row('waiting.jpg')).toHaveTextContent('Waiting for review');
    expect(row('published.jpg')).toHaveTextContent('Students can read it in “Week 3 — Risk” on the CYB 224 page.');
    expect(row('paused.jpg')).toHaveTextContent('hidden while a report on one of its uploads is checked');
    expect(row('withdrawn.jpg')).toHaveTextContent('has been taken down for now');
    expect(row('not_used.jpg')).toHaveTextContent('The file is still shared on the course page.');
    expect(row('no_text.jpg')).toHaveTextContent('A sharper, well-lit photo usually works.');
    expect(row('hidden.jpg')).toHaveTextContent('Hidden after a report');
    expect(screen.getByText(/1 is waiting for review\./)).toBeInTheDocument();
    expect(within(row('published.jpg')).getByRole('link', { name: 'CYB 224' })).toHaveAttribute('href', '/courses/cyb-224');
  });

  it('renders nothing for a rep with no uploads shared as rep — new uploads are ordinary ones', async () => {
    const view = show();
    await vi.waitFor(() => expect(mocks.calls).toHaveLength(1));
    await vi.waitFor(() => expect(view.container).toBeEmptyDOMElement());
  });

  it('renders nothing until the migration is applied', async () => {
    mocks.answer = { data: null, error: { code: 'PGRST202', message: 'not found' } };
    const view = show();
    await vi.waitFor(() => expect(mocks.calls).toHaveLength(1));
    await vi.waitFor(() => expect(view.container).toBeEmptyDOMElement());
  });

  it('reports other failures', async () => {
    mocks.answer = { data: null, error: { code: '500', message: 'boom' } };
    show();
    expect(await screen.findByText('Could not load your shared notes. Please reload the page.')).toBeInTheDocument();
  });
});
