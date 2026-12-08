// Grouping the notes by the parts a course's `noteMap` declares, and the
// one-topic-at-a-time reading flow around it.
//
// What is being guarded:
//
//   1. The order is the map's, not the file's. CYB 224 prints its big data
//      life cycle last and its management half after twenty-two practicals;
//      the map puts both near the front. If grouping ever fell back to printed
//      order the page would still look grouped and would teach the course in
//      the wrong sequence.
//   2. Parts are headings, not folds. They used to collapse, which put a third
//      layer of folding between a student and the text and hid "Topic 12"
//      inside whichever closed part held it. Every topic title is now on the
//      page; only one topic's *content* is open at a time.
//   3. The page reopens where the student left off, and the end of a topic
//      leads to the next one in reading order.
//
// A course with no map must keep the flat list it has always had — that path is
// covered by lectureNotesProgress.test.jsx, which passes no map, plus the
// explicit case at the bottom here.
//
// fireEvent, not user-event: user-event is not a dependency of this project.

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
import LectureNotes from '../components/LectureNotes';
import { LAST_TOPIC_STORAGE_KEY } from '../utils/lastTopic';
import { useReadingProgress } from '../components/useReadingProgress';

vi.mock('../utils/apiClient', async (importOriginal) => ({
  ...(await importOriginal()),
  useApiAvailability: () => 'unavailable',
}));

const section = (heading) => ({ type: 'bullets', heading, items: ['first', 'second'] });

// Printed order is 1, 2, 3, 4. The map's reading order is 1, 3 | 2, and leaves
// 4 unplaced — the three cases that matter, in one fixture.
const topics = [
  { number: '1', title: 'What big data is', sections: [section('Definition')] },
  { number: '2', title: 'Doing it in Python', sections: [section('Pandas')] },
  { number: '3', title: 'Where it comes from', sections: [section('Sources')] },
  { number: '4', title: 'Added after the map', sections: [section('Late')] },
];

// `topics: {}` deliberately: with no per-note entry the TopicLinks strip renders
// nothing, so the only "Topic N" buttons on the page are the accordion headers
// these tests count.
const map = {
  parts: [
    { id: 'A', title: 'Foundations', topics: ['1', '3'], blurb: 'The vocabulary.' },
    { id: 'B', title: 'Practicals', topics: ['2'], blurb: 'Doing it.' },
  ],
  topics: {},
};

function NotesHost({ map: m = map, topics: t = topics }) {
  const reading = useReadingProgress('cyb-224');
  return (
    <LectureNotes
      topics={t}
      map={m}
      reading={reading}
      context={{ courseCode: 'CYB 224', courseTitle: 'Information and Big Data Security' }}
    />
  );
}

const topicTitlesIn = (partName) =>
  within(screen.getByRole('region', { name: new RegExp(partName) }))
    .getAllByRole('button', { name: /^Topic \d/ })
    .map((b) => b.textContent);

beforeEach(() => {
  localStorage.clear();
});

const openTopicTitle = () =>
  screen.getAllByRole('button', { name: /^Topic \d/ })
    .filter((b) => b.getAttribute('aria-expanded') === 'true')
    .map((b) => b.textContent);

describe('grouping the notes by part', () => {
  it('renders a heading per part, with its read count', () => {
    render(<NotesHost />);
    expect(screen.getByRole('heading', { name: /Part A.*Foundations/s })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /Part B.*Practicals/s })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /Part A.*0 of 2 read/s })).toBeInTheDocument();
  });

  it('lists every topic title — parts no longer hide them', () => {
    render(<NotesHost />);
    ['1', '2', '3', '4'].forEach((n) => {
      expect(screen.getByRole('button', { name: new RegExp(`^Topic ${n}`) })).toBeInTheDocument();
    });
    expect(screen.queryByRole('button', { name: /Part / })).not.toBeInTheDocument();
  });

  it('orders topics by the map, not by the order they are printed in', () => {
    render(<NotesHost />);
    // Topic 3 sits beside Topic 1 because the map says so, even though Topic 2
    // comes between them in the file.
    expect(topicTitlesIn('Foundations')).toEqual([
      expect.stringContaining('What big data is'),
      expect.stringContaining('Where it comes from'),
    ]);
  });

  it('keeps a topic the map has not placed rather than dropping it off the page', () => {
    render(<NotesHost />);
    expect(screen.getByRole('heading', { name: /Also in this course/ })).toBeInTheDocument();
    expect(topicTitlesIn('Also in this course')).toEqual([expect.stringContaining('Added after the map')]);
  });

  it('counts reading progress per part as well as for the whole course', () => {
    render(<NotesHost />);
    expect(screen.getByText('0 of 4 topics read')).toBeInTheDocument();

    // The first topic of Part A is open by default, so there is one toggle.
    fireEvent.click(screen.getByRole('button', { name: 'Mark as read' }));

    expect(screen.getByText('1 of 4 topics read')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /Part A.*1 of 2 read/s })).toBeInTheDocument();
    // Part B holds a different topic and must not have moved.
    expect(screen.getByRole('heading', { name: /Part B.*0 of 1 read/s })).toBeInTheDocument();
  });

  it('drops empty parts rather than offering a heading with nothing under it', () => {
    // A map that runs ahead of the transcription: part C's topics do not exist.
    const ahead = {
      ...map,
      parts: [...map.parts, { id: 'C', title: 'Not yet transcribed', topics: ['9'], blurb: '' }],
    };
    render(<NotesHost map={ahead} />);
    expect(screen.queryByText('Not yet transcribed')).not.toBeInTheDocument();
  });
});

describe('reading one topic at a time', () => {
  it('opens only the first topic in reading order on a first visit', () => {
    render(<NotesHost />);
    expect(openTopicTitle()).toEqual([expect.stringContaining('What big data is')]);
  });

  it('closes the open topic when another is opened', () => {
    render(<NotesHost />);
    fireEvent.click(screen.getByRole('button', { name: /^Topic 2/ }));
    expect(openTopicTitle()).toEqual([expect.stringContaining('Doing it in Python')]);
  });

  it('leads from the end of a topic to the next one in reading order, not printed order', () => {
    render(<NotesHost />);
    // Topic 1 is followed by Topic 3 in the map, though Topic 2 is printed next.
    fireEvent.click(screen.getByRole('button', { name: /Next: Topic 3/ }));
    expect(openTopicTitle()).toEqual([expect.stringContaining('Where it comes from')]);
  });

  it('offers no Next on the last topic', () => {
    render(<NotesHost />);
    fireEvent.click(screen.getByRole('button', { name: /^Topic 4/ }));
    expect(screen.queryByRole('button', { name: /^Next:/ })).not.toBeInTheDocument();
  });

  it('reopens the topic the student last opened, and offers to jump to it', () => {
    const { unmount } = render(<NotesHost />);
    fireEvent.click(screen.getByRole('button', { name: /^Topic 2/ }));
    unmount();
    expect(JSON.parse(localStorage.getItem(LAST_TOPIC_STORAGE_KEY))).toEqual({ 'CYB 224': '2' });

    render(<NotesHost />);
    expect(openTopicTitle()).toEqual([expect.stringContaining('Doing it in Python')]);
    expect(screen.getByRole('button', { name: /Continue: Topic 2/ })).toBeInTheDocument();
  });

  it('opens the first unread topic when there is no remembered one', () => {
    const { unmount } = render(<NotesHost />);
    fireEvent.click(screen.getByRole('button', { name: 'Mark as read' }));
    unmount();
    localStorage.removeItem(LAST_TOPIC_STORAGE_KEY);

    render(<NotesHost />);
    // Topic 1 is read; Topic 3 is next in reading order.
    expect(openTopicTitle()).toEqual([expect.stringContaining('Where it comes from')]);
  });

  it('ignores a remembered topic that is no longer in the notes', () => {
    localStorage.setItem(LAST_TOPIC_STORAGE_KEY, JSON.stringify({ 'CYB 224': '99' }));
    render(<NotesHost />);
    expect(openTopicTitle()).toEqual([expect.stringContaining('What big data is')]);
  });
});

describe('sections inside a long topic', () => {
  const longTopic = [{
    number: '1',
    title: 'A long topic',
    sections: ['One', 'Two', 'Three', 'Four', 'Five'].map((h) => ({ type: 'text', heading: h, text: `Body of ${h}.` })),
  }];

  it('shows every section, with no fold arrows, and the section list behind Contents', () => {
    render(<NotesHost map={null} topics={longTopic} />);
    ['One', 'Two', 'Three', 'Four', 'Five'].forEach((h) => {
      expect(screen.getByText(`Body of ${h}.`)).toBeInTheDocument();
      // A plain heading, not a toggle.
      expect(screen.queryByRole('button', { name: h })).not.toBeInTheDocument();
    });
    const contents = screen.getByRole('button', { name: /Contents · 5 sections/ });
    expect(contents).toHaveAttribute('aria-expanded', 'false');

    fireEvent.click(contents);
    expect(contents).toHaveAttribute('aria-expanded', 'true');
    const nav = screen.getByRole('navigation', { name: /Sections in/ });
    expect(within(nav).getAllByRole('listitem')).toHaveLength(5);
  });

  const numbered = [{
    number: '1',
    title: 'Systems',
    sections: [
      '1.1 Understanding Systems', '1.1.1 Why it matters', '1.2 Systems Defined',
      '1.2.1 What a system is', '1.2.1.1 Inputs', '1.3 Types of Systems',
    ].map((h) => ({ type: 'text', heading: h, text: `Body of ${h}.` })),
  }];

  it('lists only the main sections in Contents when the notes are numbered deeply', () => {
    render(<NotesHost map={null} topics={numbered} />);
    fireEvent.click(screen.getByRole('button', { name: /Contents · 3 sections/ }));
    const nav = screen.getByRole('navigation', { name: /Sections in/ });
    expect(within(nav).getAllByRole('listitem').map((li) => li.textContent)).toEqual([
      '1.1Understanding Systems', '1.2Systems Defined', '1.3Types of Systems',
    ]);
  });

  it('draws deeper headings smaller, so 1.2 and 1.2.1.1 no longer look like siblings', () => {
    render(<NotesHost map={null} topics={numbered} />);
    const h = (text) => screen.getByText(text).closest('h4');
    expect(h('Systems Defined')).toHaveClass('text-xl');
    expect(h('What a system is')).toHaveClass('text-lg');
    expect(h('Inputs')).toHaveClass('text-base');
  });
});

describe('a course with no reading map', () => {
  it('keeps the flat list, with no part chrome at all', () => {
    // null, not undefined — undefined would fall through to NotesHost's default.
    render(<NotesHost map={null} />);
    expect(screen.queryAllByText(/^Part /)).toHaveLength(0);
    // Every topic is on the page, since there is nothing to collapse them into.
    ['1', '2', '3', '4'].forEach((n) => {
      expect(screen.getByRole('button', { name: new RegExp(`^Topic ${n}`) })).toBeInTheDocument();
    });
  });
});
