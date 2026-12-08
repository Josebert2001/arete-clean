// Search inside a course's notes, and "Save this course for offline".
//
// Search runs over the loaded notes in the browser; what matters is that a
// result names the right topic and section, keeps reading order, and that
// choosing one opens that topic. The offline saver must fetch every figure a
// course uses and must not claim success when one fails.

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
import LectureNotes from '../components/LectureNotes';
import { buildNoteSearchIndex, searchNotes, sectionSearchText } from '../utils/noteSearch';
import { figurePathsIn, needsMaths, saveCourseOffline, savedAt } from '../utils/offlineCourse';

vi.mock('../utils/apiClient', async (importOriginal) => ({
  ...(await importOriginal()),
  useApiAvailability: () => 'unavailable',
}));

const topics = [
  {
    number: '1', title: 'Big data basics',
    sections: [
      { type: 'text', heading: '1.1 Volume', text: 'Volume is the sheer amount of data.' },
      { type: 'text', heading: '1.2 Veracity', text: 'Veracity is how far the data can be trusted.' },
    ],
  },
  {
    number: '2', title: 'Storage',
    sections: [
      { type: 'termlist', heading: '2.1 Terms', items: [{ term: 'HDFS', definition: 'A distributed file system; veracity checks run on it.' }] },
      { type: 'image', src: '/lecture-notes/x/fig.png', alt: 'a figure' },
    ],
  },
];

describe('searchNotes', () => {
  const index = buildNoteSearchIndex(topics);

  it('finds a phrase in any section type, case-insensitively, with its topic and heading', () => {
    const found = searchNotes(index, 'VERACITY');
    expect(found.total).toBe(2);
    expect(found.topics).toBe(2);
    expect(found.results[0]).toMatchObject({ ti: 0, heading: '1.2 Veracity' });
    expect(found.results[0].snippet.match).toBe('Veracity');
    expect(found.results[1]).toMatchObject({ ti: 1, heading: '2.1 Terms' });
  });

  it('follows the reading order it is given', () => {
    const found = searchNotes(index, 'veracity', { order: [1, 0] });
    expect(found.results.map((r) => r.ti)).toEqual([1, 0]);
  });

  it('ignores a query too short to mean anything, and structural values', () => {
    expect(searchNotes(index, 'v')).toBeNull();
    expect(searchNotes(index, '  ')).toBeNull();
    expect(searchNotes(index, 'fig.png').total).toBe(0);
    expect(sectionSearchText({ type: 'image', src: '/a.png', alt: 'Hadoop diagram' })).toBe('Hadoop diagram');
  });

  it('matches a topic title on its own', () => {
    const found = searchNotes(index, 'storage');
    expect(found.results[0]).toMatchObject({ ti: 1, ii: null });
  });
});

describe('Search these notes', () => {
  beforeEach(() => localStorage.clear());

  it('replaces the topic list with results, and opens the chosen topic', () => {
    render(<LectureNotes topics={topics} context={{ courseCode: 'TST 101' }} />);
    const box = screen.getByRole('searchbox', { name: 'Search these notes' });
    fireEvent.change(box, { target: { value: 'hdfs' } });

    expect(screen.getByText('1 match in 1 topic')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Topic 1/ })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Topic 2 · Storage/ }));
    expect(box).toHaveValue('');
    const header = screen.getByRole('button', { name: /Storage/ });
    expect(header).toHaveAttribute('aria-expanded', 'true');
  });

  it('says so when nothing matches', () => {
    render(<LectureNotes topics={topics} context={{ courseCode: 'TST 101' }} />);
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'quantum' } });
    expect(within(screen.getByRole('status')).getByText(/Nothing in these notes matches/)).toBeInTheDocument();
  });
});

describe('offline course saving', () => {
  const realFetch = global.fetch;
  afterEach(() => { global.fetch = realFetch; localStorage.clear(); });

  it('collects every figure path, however the note file built it', () => {
    expect(figurePathsIn([topics, [{ figure: { src: '/lecture-notes/y/q.png' } }]]).sort())
      .toEqual(['/lecture-notes/x/fig.png', '/lecture-notes/y/q.png']);
    expect(needsMaths([{ text: 'Let $x^2$ be' }])).toBe(true);
    expect(needsMaths([{ text: 'Costs $5 and $6' }])).toBe(true);
    expect(needsMaths([{ text: 'no maths here' }])).toBe(false);
  });

  it('fetches the figures and remembers the save', async () => {
    global.fetch = vi.fn(() => Promise.resolve({ ok: true, status: 200 }));
    const course = { slug: 'tst-101', code: 'TST 101', lectureNotes: topics };
    await expect(saveCourseOffline(course)).resolves.toEqual({ figures: 1 });
    expect(global.fetch).toHaveBeenCalledWith('/lecture-notes/x/fig.png');
    expect(savedAt('tst-101')).toEqual(expect.any(Number));
  });

  it('does not claim a course is saved when a figure fails', async () => {
    global.fetch = vi.fn(() => Promise.resolve({ ok: false, status: 404 }));
    const course = { slug: 'tst-102', code: 'TST 102', lectureNotes: topics };
    await expect(saveCourseOffline(course)).rejects.toThrow(/404/);
    expect(savedAt('tst-102')).toBeNull();
  });
});
