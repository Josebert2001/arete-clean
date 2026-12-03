import { render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import ClassNotes from '../components/ClassNotes';

const mocks = vi.hoisted(() => ({ answer: null, calls: [] }));

vi.mock('../lib/supabase', () => ({
  isConfigured: true,
  supabase: {
    from(table) {
      const call = { table, filters: [] };
      mocks.calls.push(call);
      const query = {
        select: (cols) => { call.select = cols; return query; },
        eq: (key, value) => { call.filters.push([key, value]); return query; },
        order: async () => mocks.answer,
      };
      return query;
    },
  },
}));

beforeEach(() => {
  mocks.calls.length = 0;
  mocks.answer = { data: [], error: null };
});

describe('ClassNotes', () => {
  it('reads published notes for the course’s materials pool from the view', async () => {
    render(<ClassNotes courseSlug="gst-111" department="general" />);
    await waitFor(() => expect(mocks.calls).toHaveLength(1));
    expect(mocks.calls[0].table).toBe('class_notes_published');
    expect(mocks.calls[0].filters).toEqual([['course_slug', 'gst-111'], ['department', 'general']]);
  });

  it('renders plain-text paragraphs and labels the notes as a rep’s, not the lecturer’s', async () => {
    mocks.answer = {
      data: [{ id: 'n1', title: 'Week 3 — Use of English', body: 'Para one\nline two\n\nPara <b>two</b>', published_at: '2026-12-02T10:00:00Z' }],
      error: null,
    };
    const view = render(<ClassNotes courseSlug="gst-111" department="general" />);
    await waitFor(() => expect(screen.getByText('Week 3 — Use of English')).toBeInTheDocument());
    expect(screen.getByText(/Shared by your class and checked for readability by its academic aide or an Areté admin/)).toBeInTheDocument();
    expect(screen.getByText(/not the lecturer’s own notes|not the lecturer's own notes/)).toBeInTheDocument();
    const paras = [...view.container.querySelectorAll('details p')].map((p) => p.textContent);
    expect(paras).toEqual(['Para one\nline two', 'Para <b>two</b>']);
    // Never interpreted as HTML.
    expect(view.container.querySelector('details b')).toBeNull();
  });

  it('drops the previous course’s notes as soon as the course changes', async () => {
    mocks.answer = { data: [{ id: 'n1', title: 'GST week 1', body: 'Text', published_at: '2026-12-02T10:00:00Z' }], error: null };
    const view = render(<ClassNotes courseSlug="gst-111" department="general" />);
    expect(await screen.findByText('GST week 1')).toBeInTheDocument();
    mocks.answer = new Promise(() => {}); // the next course's request never answers
    view.rerender(<ClassNotes courseSlug="cyb-222" department="cybersecurity" />);
    expect(screen.queryByText('GST week 1')).not.toBeInTheDocument();
    await waitFor(() => expect(mocks.calls).toHaveLength(2));
  });

  it('renders nothing for a course without notes', async () => {
    const view = render(<ClassNotes courseSlug="cyb-222" department="cybersecurity" />);
    await waitFor(() => expect(mocks.calls).toHaveLength(1));
    expect(view.container).toBeEmptyDOMElement();
  });

  it('renders nothing before the migration exists, but reports other failures', async () => {
    mocks.answer = { data: null, error: { code: 'PGRST205', message: 'Could not find the table' } };
    const missing = render(<ClassNotes courseSlug="cyb-222" department="cybersecurity" />);
    await waitFor(() => expect(mocks.calls).toHaveLength(1));
    expect(missing.container).toBeEmptyDOMElement();
    missing.unmount();

    mocks.answer = { data: null, error: { code: '08006', message: 'connection failure' } };
    render(<ClassNotes courseSlug="cyb-222" department="cybersecurity" />);
    await waitFor(() => expect(screen.getByText(/Could not load the class notes/)).toBeInTheDocument());
  });
});
