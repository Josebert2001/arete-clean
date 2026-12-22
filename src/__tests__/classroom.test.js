import { describe, expect, it } from 'vitest';
import {
  cellState, classErrorMessage, indexCells, isMissingFunction, normaliseJoinCode,
  JOIN_CODE_PATTERN, solvedCounts, stepLabel, timeAgo,
} from '../utils/classroom';

describe('normaliseJoinCode', () => {
  it('strips spaces and dashes and upper-cases', () => {
    expect(normaliseJoinCode(' k7q-p3m ')).toBe('K7QP3M');
  });
  it('caps at six characters', () => {
    expect(normaliseJoinCode('ABCDEFGH')).toBe('ABCDEF');
  });
  it('rejects the look-alike characters the database never issues', () => {
    expect(JOIN_CODE_PATTERN.test('K7QP3M')).toBe(true);
    expect(JOIN_CODE_PATTERN.test('O0I1AB')).toBe(false);
  });
});

describe('cellState', () => {
  it('reads an untouched room as not started', () => {
    expect(cellState(undefined, 7)).toEqual({ status: 'none', label: 'Not started' });
  });
  it('shows steps against the room total', () => {
    expect(cellState({ opened: true, steps: 3 }, 7)).toEqual({ status: 'reading', label: '3/7 steps' });
  });
  it('never shows more steps than the room has', () => {
    expect(cellState({ steps: 9 }, 7).label).toBe('7/7 steps');
  });
  it('ranks a wrong flag above a quiz score', () => {
    expect(cellState({ steps: 5, quiz_score: 4, quiz_total: 5, flag_wrong: 2 }, 7))
      .toEqual({ status: 'flag', label: 'Flag: 2 wrong tries' });
  });
  it('ranks solved above everything and keeps the wrong-try count', () => {
    expect(cellState({ solved: true, flag_wrong: 1 }, 7)).toEqual({ status: 'solved', label: 'Solved · 1 wrong try' });
    expect(cellState({ solved: true, flag_wrong: 0 }, 7).label).toBe('Solved');
  });
  it('shows a quiz score', () => {
    expect(cellState({ quiz_score: 3, quiz_total: 5 }, 7).label).toBe('Quiz 3/5');
  });
  it('shows an opened room with no work', () => {
    expect(cellState({ opened: true, steps: 0 }, 7).status).toBe('opened');
  });
});

describe('cellState for the Linux Lab', () => {
  it('counts missions, not steps, and keeps the wrong-answer count beside them', () => {
    expect(cellState({ steps: 3, flag_wrong: 2 }, 6, 'lab').label).toBe('3/6 missions · 2 wrong answers');
    expect(cellState({ steps: 1, flag_wrong: 0 }, 6, 'lab')).toEqual({ status: 'reading', label: '1/6 missions' });
  });
  it('shows wrong answers before any mission is solved', () => {
    expect(cellState({ flag_wrong: 1 }, 6, 'lab')).toEqual({ status: 'flag', label: '1 wrong answer' });
  });
  it('reads all six solved as done', () => {
    expect(cellState({ steps: 6, solved: true, flag_wrong: 0 }, 6, 'lab')).toEqual({ status: 'solved', label: 'All solved' });
  });
  it('shows an opened lab with no work', () => {
    expect(cellState({ opened: true }, 6, 'lab').label).toBe('Opened the lab');
  });
});

describe('checked and claimed solves', () => {
  it('marks a solve the database never checked', () => {
    expect(cellState({ solved: true, checked: 0 }, 7)).toEqual({ status: 'claimed', label: 'Solved, not checked' });
    expect(cellState({ solved: true, checked: 1, flag_wrong: 2 }, 7)).toEqual({ status: 'solved', label: 'Solved · 2 wrong tries' });
  });
  it('says how many lab missions were checked when some were not', () => {
    expect(cellState({ steps: 5, checked: 2 }, 6, 'lab').label).toBe('5/6 missions, 2 checked');
    expect(cellState({ steps: 5, checked: 5 }, 6, 'lab').label).toBe('5/6 missions');
    expect(cellState({ steps: 1, checked: 1, solved: true }, 6, 'lab')).toEqual({ status: 'claimed', label: 'All solved, 1 checked' });
    expect(cellState({ steps: 6, checked: 6, solved: true }, 6, 'lab')).toEqual({ status: 'solved', label: 'All solved' });
  });
});

describe('board helpers', () => {
  const cells = [
    { student_id: 'a', module_id: 'sec-intro', solved: true },
    { student_id: 'b', module_id: 'sec-intro', solved: false },
    { student_id: 'b', module_id: 'sec-encoding', solved: true },
  ];
  it('indexes cells by student and room', () => {
    expect(indexCells(cells).get('b#sec-encoding').solved).toBe(true);
  });
  it('counts solves per room', () => {
    expect(solvedCounts(cells)).toEqual({ 'sec-intro': 1, 'sec-encoding': 1 });
  });
});

describe('errors and labels', () => {
  it('tells a missing migration apart from a failure', () => {
    expect(isMissingFunction({ code: 'PGRST202' })).toBe(true);
    expect(isMissingFunction({ code: '42501' })).toBe(false);
    expect(classErrorMessage({ code: 'PGRST202' })).toMatch(/not set up/);
  });
  it('explains a wrong code and rate limiting', () => {
    expect(classErrorMessage({ code: 'P0002' })).toMatch(/No open class/);
    expect(classErrorMessage({ code: '54000' })).toMatch(/Wait a few minutes/);
  });
  it('names mission steps in words', () => {
    expect(stepLabel('learn-2')).toBe('theory part 2');
    expect(stepLabel('flag')).toBe('the flag');
    expect(stepLabel('auth-log')).toBe('the "Read the logs" mission');
  });
  it('says how long ago', () => {
    const now = Date.parse('2026-12-16T10:00:00Z');
    expect(timeAgo('2026-12-16T09:59:50Z', now)).toBe('just now');
    expect(timeAgo('2026-12-16T09:55:00Z', now)).toBe('5 min ago');
    expect(timeAgo(null, now)).toBe('—');
  });
});

import { CLASS_TASKS, LINUX_LAB_TASK_ID, classTaskById, classTaskTitle } from '../utils/classTasks';
import { trackMeta } from '../data/trackMeta';

describe('class task list', () => {
  it('offers every security room in path order, then the Linux Lab', () => {
    const rooms = trackMeta.security.moduleIndex.map((room) => room.id);
    expect(CLASS_TASKS.map((task) => task.id)).toEqual([...rooms, LINUX_LAB_TASK_ID]);
  });
  it('gives every task an id the database accepts, a page and a step count', () => {
    for (const task of CLASS_TASKS) {
      expect(task.id).toMatch(/^[a-z0-9-]{1,64}$/);
      expect(task.path).toMatch(/^\//);
      expect(task.steps).toBeGreaterThan(0);
    }
    expect(new Set(CLASS_TASKS.map((task) => task.id)).size).toBe(CLASS_TASKS.length);
  });
  it('points the Linux Lab at its page and counts every mission', () => {
    expect(classTaskById.get('linux-lab')).toMatchObject({ kind: 'lab', path: '/lab/linux', steps: 25 });
  });
  it('names a task, and shows an unknown id as it is', () => {
    expect(classTaskTitle('sec-intro')).toBe('Room 1: The Security Mindset');
    expect(classTaskTitle('gone-room')).toBe('gone-room');
  });
});
