import { describe, expect, it } from 'vitest';
import { buildStudentContext } from '../../api/tutor.js';

describe('what the tutor tells the AI provider about a student', () => {
  it('includes first name and level, never the email or surname', async () => {
    const query = { select: () => query, eq: () => query, maybeSingle: async () => ({ data: { full_name: 'Ada Okon', level: '100L', department: 'cybersecurity' } }) };
    const { text } = await buildStudentContext({ user: { id: 'u1', email: 'ada@example.com' }, db: { from: () => query } });
    expect(text).toContain('Ada');
    expect(text).toContain('100L');
    expect(text).not.toMatch(/@|Okon/);
  });
});
