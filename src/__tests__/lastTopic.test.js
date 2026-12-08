import { describe, it, expect, beforeEach } from 'vitest';
import { LAST_TOPIC_STORAGE_KEY, readLastTopic, rememberLastTopic } from '../utils/lastTopic';

beforeEach(() => localStorage.clear());

describe('last opened lecture-note topic', () => {
  it('remembers a topic per course, as a string', () => {
    rememberLastTopic('cyb224', 12);
    rememberLastTopic('ins224', '3');
    expect(readLastTopic('cyb224')).toBe('12');
    expect(readLastTopic('ins224')).toBe('3');
  });

  it('answers null for a course with nothing remembered, or no course key', () => {
    expect(readLastTopic('cyb224')).toBeNull();
    expect(readLastTopic(null)).toBeNull();
    rememberLastTopic(null, 4);
    expect(localStorage.getItem(LAST_TOPIC_STORAGE_KEY)).toBeNull();
  });

  it('survives a corrupted or wrong-shaped record instead of throwing', () => {
    localStorage.setItem(LAST_TOPIC_STORAGE_KEY, '{not json');
    expect(readLastTopic('cyb224')).toBeNull();
    localStorage.setItem(LAST_TOPIC_STORAGE_KEY, '["cyb224"]');
    expect(readLastTopic('cyb224')).toBeNull();
    rememberLastTopic('cyb224', 5);
    expect(readLastTopic('cyb224')).toBe('5');
  });
});
