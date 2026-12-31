import { describe, expect, it } from 'vitest';
import { HOME_COURSES } from '../data/homeCourses';
import { courses } from '../data/courses';
import { courseMatches } from '../utils/courseSearch';

describe('the courses listed on the home page', () => {
  it.each(HOME_COURSES.map((c) => [c.code, c]))('%s matches the catalogue and has notes and questions', (_code, pick) => {
    const course = courses.find((c) => c.slug === pick.slug);
    for (const key of ['code', 'title', 'notesKey', 'quizKey', 'examPrepKey']) {
      expect(pick[key], key).toBe(course[key]);
    }
    expect(pick.topics).toBeGreaterThan(0);
    expect(pick.questions).toBeGreaterThan(0);
  });
});

describe('courseMatches', () => {
  const find = (q) => courses.filter((c) => courseMatches(c, q)).map((c) => c.code);

  it.each(['GST 121', 'gst121', 'GST-121', ' gst 121 '])('finds a course by its code typed as %j', (q) => {
    expect(find(q)).toContain('GST 121');
  });

  it('finds a course by words from its title in any order', () => {
    expect(find('design systems')).toContain('INS 224');
  });

  it('matches everything on an empty search and nothing on nonsense', () => {
    expect(find('  ')).toHaveLength(courses.length);
    expect(find('zzqqxx')).toEqual([]);
  });
});
