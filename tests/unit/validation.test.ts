import { describe, expect, it } from 'vitest';
import {
  createLeadSchema,
  leadIdSchema,
  listLeadsSchema,
  updateLeadSchema,
} from '@/validators/lead.schema';
import { leadId, validPayload } from '../helpers/leads';

describe('lead payload validation', () => {
  it('trims text and normalizes the contact fields', () => {
    expect(
      createLeadSchema.parse({
        ...validPayload,
        name: '  Alex Example  ',
        email: ' ALEX@EXAMPLE.COM ',
        looking_for: '  Detached home in Brampton  ',
        notes: '  Prefers evenings  ',
      }),
    ).toMatchObject({
      name: 'Alex Example',
      phone: '+14165550123',
      email: 'alex@example.com',
      looking_for: 'Detached home in Brampton',
      notes: 'Prefers evenings',
    });
  });

  it.each([0, 0.07, 750000.25, 999_999_999_999.99])(
    'accepts a numeric CAD budget of %s within database precision',
    (budget) => {
      expect(
        createLeadSchema.safeParse({ ...validPayload, budget }).success,
      ).toBe(true);
    },
  );

  it.each([
    -0.01,
    0.001,
    1_000_000_000_000,
    Number.POSITIVE_INFINITY,
    '750000',
    null,
  ])('rejects a budget outside the field contract: %j', (budget) => {
    expect(
      createLeadSchema.safeParse({ ...validPayload, budget }).success,
    ).toBe(false);
  });

  it.each([
    { name: '   ' },
    { name: 'x'.repeat(121) },
    { phone: '1'.repeat(51) },
    { email: null },
    { looking_for: 'x'.repeat(1001) },
    { notes: 'x'.repeat(2001) },
    { notes: '   ' },
    { id: leadId },
    { created_at: '2026-12-01T10:00:00Z' },
    { updated_at: '2026-12-01T10:00:00Z' },
  ])(
    'rejects a disallowed field value or a server-owned field',
    (overrides) => {
      expect(
        createLeadSchema.safeParse({ ...validPayload, ...overrides }).success,
      ).toBe(false);
    },
  );

  it('accepts only the supported patch fields and trims note text', () => {
    expect(
      updateLeadSchema.parse({ status: 'contacted', note: '  Called today  ' }),
    ).toEqual({
      status: 'contacted',
      note: 'Called today',
    });
    expect(updateLeadSchema.safeParse({ phone: '+14165550123' }).success).toBe(
      false,
    );
    expect(updateLeadSchema.safeParse({ note: null }).success).toBe(false);
    expect(updateLeadSchema.safeParse({ note: 'x'.repeat(2001) }).success).toBe(
      false,
    );
  });
});

describe('lead query validation', () => {
  it('defaults pagination and converts explicit query parameters to numbers', () => {
    expect(listLeadsSchema.parse({})).toMatchObject({ page: 1, limit: 20 });
    expect(listLeadsSchema.parse({ page: '2', limit: '100' })).toMatchObject({
      page: 2,
      limit: 100,
    });
  });

  it.each(['0', '-1', '1.5', '1e2', '', '9007199254740992'])(
    'rejects an invalid page value of %j',
    (page) => {
      expect(listLeadsSchema.safeParse({ page }).success).toBe(false);
    },
  );

  it('accepts UUIDs and rejects malformed path parameters', () => {
    expect(leadIdSchema.safeParse(leadId).success).toBe(true);
    expect(leadIdSchema.safeParse('bad-id').success).toBe(false);
  });
});
