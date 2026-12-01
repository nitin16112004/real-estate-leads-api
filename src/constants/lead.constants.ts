export const LEAD_SOURCES = [
  'website',
  'instagram',
  'facebook',
  'phone',
  'referral',
] as const;
export const LEAD_STATUSES = [
  'new',
  'contacted',
  'qualified',
  'closed_won',
  'closed_lost',
] as const;

export const DEFAULT_PAGE_SIZE = 20;
export const MAX_PAGE_SIZE = 100;
export const MAX_BODY_BYTES = 16 * 1024;
