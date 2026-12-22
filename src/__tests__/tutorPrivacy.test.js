import { describe, expect, it, vi } from 'vitest';
import { buildStudentContext, buildSystemPrompt } from '../../api/tutor.js';
import { buildRedactor, redactorFor } from '../../api/_lib/redact.js';

const studentWith = (result) => {
  const query = { select: () => query, eq: () => query, maybeSingle: async () => result };
  return { user: { id: 'u1', email: 'ada@example.com' }, db: { from: () => query } };
};
const PROFILE = { full_name: 'Ada Ime Okon', reg_number: 'CYB/21/1234', level: '100L', department: 'cybersecurity' };

describe('what the tutor tells the AI provider about a student', () => {
  it('includes the level, never the name, email or reg number', async () => {
    const { text } = await buildStudentContext(studentWith({ data: PROFILE }));
    expect(text).toContain('100L');
    expect(text).not.toMatch(/@|Ada|Okon|1234/);
  });

  it('does not ask the model to use a name', () => {
    expect(buildSystemPrompt('', 'x', false)).not.toMatch(/first name/i);
  });

  it('hands back a cleaner built from the same profile', async () => {
    const { redact } = await buildStudentContext(studentWith({ data: PROFILE }));
    expect(redact('I am Ada Okon, CYB/21/1234')).toBe('I am [student name], [reg number]');
  });
});

describe('buildRedactor', () => {
  const redact = buildRedactor({ email: 'ada@example.com', fullName: 'Ada Ime Okon', regNumber: 'CYB/21/1234' });

  it('cleans an assignment header, however the reg number is written', () => {
    expect(redact('// Name: OKON, Ada Ime\n// Reg: cyb-21-1234\n// ADA@example.com 0803 123 4567'))
      .toBe('// Name: [student name]\n// Reg: [reg number]\n// [student email] [phone number]');
    expect(redact('CYB211234 and CYB 21 1234')).toBe('[reg number] and [reg number]');
    expect(redact('call +2348031234567')).toBe('call [phone number]');
  });

  it('leaves course work alone', () => {
    const code = 'String email = "student@uniuyo.edu.ng"; int ada = 21; long n = 12345678901L; // CYB 211, 2021/2022';
    expect(redact(code)).toBe(code);
  });

  it('does not treat a one-word name, or a missing profile, as something to remove', () => {
    expect(buildRedactor({ fullName: 'Grace' })('Grace Hopper')).toBe('Grace Hopper');
    expect(buildRedactor()('plain text')).toBe('plain text');
  });

  it('treats special characters in a name as text', () => {
    expect(buildRedactor({ fullName: "O'Neil (Jnr) Bassey" })("by O'Neil (Jnr) Bassey.")).toBe('by [student name].');
  });
});

describe('redactorFor', () => {
  it('still removes the email when the profile cannot be read', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    const redact = await redactorFor(studentWith({ data: null, error: { message: 'down' } }));
    expect(redact('ada@example.com')).toBe('[student email]');
    expect(log).toHaveBeenCalled();
    log.mockRestore();
  });
});
