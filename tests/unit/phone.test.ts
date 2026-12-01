import { describe, expect, it } from 'vitest';
import { normalizeCanadianPhone } from '@/utils/phone';

describe('Canadian phone numbers', () => {
  it.each([
    '(416) 555-0123',
    '416-555-0123',
    '4165550123',
    '+1 416 555 0123',
    '14165550123',
  ])('normalizes %s into the same E.164 identity', (phone) => {
    expect(normalizeCanadianPhone(phone)).toBe('+14165550123');
  });

  it.each([
    '',
    'not a number',
    '416-555-01',
    'Office: 416-555-0123',
    '+1 212 555 0123',
    '+44 7700 900123',
    '+1 800 555 0123',
    '416-555-0123 x42',
  ])('rejects malformed, ambiguous or non-Canadian input %j', (phone) => {
    expect(normalizeCanadianPhone(phone)).toBeNull();
  });
});
