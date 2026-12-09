// "Practise this topic" and the lazily loaded question banks.
//
// The banks moved out of the catalogue files into their own chunks
// (data/lectureNotes/banks.js), so the numbers a page shows before Practice
// is opened come from the generated BANK_COUNTS. These tests guard the three
// things that could quietly go wrong: a source string read as the wrong topic,
// a bank sneaking back into the catalogue chunk as a static import, and the
// end-of-topic button appearing for a topic with nothing to practise.

import { describe, it, expect, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import LectureNotes from '../components/LectureNotes';
import CourseExamPrep from '../components/CourseExamPrep';
import {
  practiceTopicOf, bankCount, practiceCountForTopic, withBanks, BANK_COUNTS, bankLoaders,
} from '../data/lectureNotes/banks.js';

vi.mock('../utils/apiClient', async (importOriginal) => ({
  ...(await importOriginal()),
  useApiAvailability: () => 'unavailable',
}));

describe('practiceTopicOf', () => {
  it('reads the topic number in each of the four ways the banks name it', () => {
    expect(practiceTopicOf('Topic 3 · Firewall Technologies')).toBe('3');
    expect(practiceTopicOf('Module 10 · 10.2.1 Open a File')).toBe('10');
    expect(practiceTopicOf('Group 0 — AI & Machine Learning')).toBe('0');
    expect(practiceTopicOf('§12')).toBe('12');
  });

  it('does not read a section number as a topic, or guess at other text', () => {
    expect(practiceTopicOf('Topic 12')).toBe('12');
    expect(practiceTopicOf('Topic 1.2 · x')).toBe('1');
    expect(practiceTopicOf('Chapter 3')).toBeNull();
    expect(practiceTopicOf('')).toBeNull();
    expect(practiceTopicOf(undefined)).toBeNull();
  });
});

describe('bank counts', () => {
  it('counts a keyed bank from the generated map and an inline one from the array', () => {
    expect(bankCount({ quizKey: 'cyb224' }, 'quiz')).toBe(BANK_COUNTS.quiz.cyb224);
    expect(bankCount({ examPrepKey: 'cyb224' }, 'examPrep')).toBe(BANK_COUNTS.examPrep.cyb224.total);
    expect(bankCount({ quiz: [{}, {}] }, 'quiz')).toBe(2);
    expect(bankCount({}, 'quiz')).toBe(0);
    expect(bankCount({ quizKey: 'no-such-bank' }, 'quiz')).toBe(0);
  });

  it('counts the written questions set on one topic', () => {
    const course = { examPrep: [{ source: 'Topic 3 · a' }, { source: 'Topic 3 · b' }, { source: 'Topic 30 · c' }] };
    expect(practiceCountForTopic(course, '3')).toBe(2);
    expect(practiceCountForTopic(course, 3)).toBe(2);
    expect(practiceCountForTopic(course, '4')).toBe(0);
    expect(practiceCountForTopic({ examPrepKey: 'cyb224' }, '1'))
      .toBe(BANK_COUNTS.examPrep.cyb224.byTopic['1']);
  });

  it('attaches only the kinds asked for', async () => {
    const course = { slug: 'x', quizKey: 'uuyCyb314', examPrepKey: 'cyb122' };
    const quizOnly = await withBanks(course, ['quiz']);
    expect(quizOnly.quiz).toHaveLength(BANK_COUNTS.quiz.uuyCyb314);
    expect(quizOnly.examPrep).toBeUndefined();
    expect(await withBanks({ slug: 'y' })).toEqual({ slug: 'y' });
  });

  it('keeps every bank out of the catalogue chunks', () => {
    // A static import here would put the bank back on every course page.
    for (const file of ['src/data/courses.js', 'src/data/dataScienceCourses.js']) {
      const source = readFileSync(file, 'utf8');
      expect(source, file).not.toMatch(/from '\.\/lectureNotes\/\w+(Quiz|ExamPrep)\.js'/);
      expect(source, file).not.toMatch(/^\s*(quiz|examPrep):/m);
    }
    expect(Object.keys(bankLoaders.quiz).sort()).toEqual(Object.keys(BANK_COUNTS.quiz).sort());
    expect(Object.keys(bankLoaders.examPrep).sort()).toEqual(Object.keys(BANK_COUNTS.examPrep).sort());
  });
});

describe('Practise this topic', () => {
  const topics = [
    { number: '1', title: 'Intro', sections: [{ type: 'text', content: 'Hello.' }] },
    { number: '2', title: 'Firewalls', sections: [{ type: 'text', content: 'Walls.' }] },
  ];

  it('ends a topic with a link to its questions, and only where there are some', () => {
    const onPractise = vi.fn();
    localStorage.clear();
    render(
      <LectureNotes
        topics={topics}
        context={{ courseCode: 'TST 101' }}
        practiceCountFor={(t) => (t.number === '1' ? 3 : 0)}
        onPractise={onPractise}
      />,
    );
    // Topic 1 opens first.
    fireEvent.click(screen.getByRole('button', { name: /Practise this topic · 3 questions/ }));
    expect(onPractise).toHaveBeenCalledWith(topics[0]);

    fireEvent.click(screen.getByRole('button', { name: /Next: Topic 2/ }));
    expect(screen.queryByRole('button', { name: /Practise this topic/ })).not.toBeInTheDocument();
  });

  it('opens the written picker with that topic as a one-tap set', () => {
    localStorage.clear();
    const q = (source, question) => ({
      type: 'longform', marks: 1, source, question, modelAnswer: 'x', markScheme: ['Point (1)'],
    });
    const course = {
      slug: 'tst-101', code: 'TST 101',
      examPrep: [q('Topic 1 · a', 'First on one?'), q('Topic 2 · b', 'On two?'), q('Topic 1 · c', 'Second on one?')],
    };
    render(
      <MemoryRouter>
        <CourseExamPrep course={course} focusTopic={{ number: '1', title: 'Intro' }} />
      </MemoryRouter>,
    );
    expect(screen.getByText('Topic 1 · Intro')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Start · 2 questions/ }));
    expect(screen.getByText('Question 1 of 2')).toBeInTheDocument();
    expect(screen.getByText('First on one?')).toBeInTheDocument();
  });
});
