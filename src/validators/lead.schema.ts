import { z } from 'zod';
import {
  DEFAULT_PAGE_SIZE,
  LEAD_SOURCES,
  LEAD_STATUSES,
  MAX_PAGE_SIZE,
} from '@/constants/lead.constants';
import { normalizeCanadianPhone } from '@/utils/phone';

function trimmedText(max: number) {
  return z
    .string()
    .trim()
    .min(1)
    .max(max)
    .refine((value) => value.isWellFormed() && !value.includes('\0'), {
      message: 'Text contains invalid characters.',
    });
}

const note = trimmedText(2000);
const phone = trimmedText(50).transform((value, context) => {
  const normalized = normalizeCanadianPhone(value);
  if (normalized !== null) return normalized;
  context.addIssue({
    code: 'custom',
    message: 'Provide a valid Canadian phone number.',
  });
  return z.NEVER;
});
const budget = z
  .number()
  .nonnegative()
  .refine((value) => /^\d{1,12}(?:\.\d{1,2})?$/.test(String(value)), {
    message:
      'Budget must be at most 999999999999.99 with up to two decimal places.',
  });

export const createLeadSchema = z.strictObject({
  name: trimmedText(120),
  phone,
  email: z
    .string()
    .trim()
    .max(254)
    .pipe(z.email())
    .transform((value) => value.toLowerCase())
    .optional(),
  source: z.enum(LEAD_SOURCES),
  budget: budget.optional(),
  looking_for: trimmedText(1000).optional(),
  notes: note.optional(),
});

export const updateLeadSchema = z
  .strictObject({
    status: z.enum(LEAD_STATUSES).optional(),
    note: note.optional(),
  })
  .refine((input) => input.status !== undefined || input.note !== undefined, {
    message: 'Provide a status, a note, or both.',
  });

function positiveIntegerParameter(max: number) {
  return z
    .string()
    .regex(/^\d+$/)
    .transform(Number)
    .pipe(z.number().int().min(1).max(max));
}

export const listLeadsSchema = z.strictObject({
  status: z.enum(LEAD_STATUSES).optional(),
  source: z.enum(LEAD_SOURCES).optional(),
  page: positiveIntegerParameter(Number.MAX_SAFE_INTEGER).default(1),
  limit: positiveIntegerParameter(MAX_PAGE_SIZE).default(DEFAULT_PAGE_SIZE),
});

export const leadIdSchema = z.uuid();
