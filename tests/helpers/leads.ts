import { expect } from 'vitest';
import type { Lead } from '@/types/lead.types';

export const apiKey = 'vitest-fixture-key';
export const leadId = 'd8a871e7-0645-44b5-9148-23e3827cdf57';
export const otherId = 'ab65d078-7785-417f-a8f7-1f68f6234f18';
export const collectionPath = '/api/leads';
export const leadPath = `${collectionPath}/${leadId}`;
export const initialTimestamp = '2026-12-01T10:00:00.000Z';
export const changedTimestamp = '2026-12-01T10:05:00.000Z';
export const initialNote = {
  id: otherId,
  text: 'Prefers a detached home.',
  created_at: initialTimestamp,
};

export const validPayload = {
  name: 'Alex Example',
  phone: '(416) 555-0123',
  source: 'website',
} as const;

export function leadFixture(overrides: Partial<Lead> = {}): Lead {
  return {
    id: leadId,
    name: validPayload.name,
    phone: '+14165550123',
    email: null,
    source: validPayload.source,
    budget: null,
    looking_for: null,
    status: 'new',
    notes: [],
    created_at: initialTimestamp,
    updated_at: initialTimestamp,
    ...overrides,
  };
}

export function apiRequest(
  method: string,
  path: string,
  { key = apiKey, body }: { key?: string | null; body?: string } = {},
): Request {
  const headers = new Headers();
  if (key !== null) headers.set('x-api-key', key);
  if (body !== undefined) headers.set('content-type', 'application/json');
  return new Request(new URL(path, 'http://localhost:3000'), {
    method,
    headers,
    body,
  });
}

export function routeContext(id = leadId) {
  return { params: Promise.resolve({ id }) };
}

export async function expectApiError(
  response: Response,
  status: number,
  code: string,
) {
  expect(response.status).toBe(status);
  expect(response.headers.get('cache-control')).toContain('no-store');
  const body: unknown = await response.json();
  expect(body).toMatchObject({
    success: false,
    error: { code, message: expect.any(String) },
  });
  return body;
}
