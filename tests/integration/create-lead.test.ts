import { beforeEach, describe, expect, it, vi } from 'vitest';
import { POST } from '@/app/api/leads/route';
import { AppError } from '@/lib/errors';
import { leadRepository } from '@/repositories/lead.repository';
import {
  apiKey,
  apiRequest,
  collectionPath,
  expectApiError,
  leadFixture,
  leadPath,
  validPayload,
} from '../helpers/leads';

vi.mock('@/config/env', () => ({
  getApiKey: () => apiKey,
}));

vi.mock('@/repositories/lead.repository', () => ({
  leadRepository: { create: vi.fn() },
}));

const create = vi.mocked(leadRepository.create);

beforeEach(() => {
  create.mockReset();
});

function post(payload: unknown) {
  return POST(
    apiRequest('POST', collectionPath, { body: JSON.stringify(payload) }),
  );
}

describe('POST /api/leads', () => {
  it('normalizes the complete payload, adds a timestamped note and returns a Location', async () => {
    create.mockImplementationOnce(async (input) => leadFixture(input));
    const response = await post({
      ...validPayload,
      name: '  Alex Example  ',
      email: ' ALEX@EXAMPLE.COM ',
      budget: 750000.25,
      looking_for: '  Detached home in Brampton  ',
      notes: '  Prefers evenings  ',
    });

    expect(response.status).toBe(201);
    expect(response.headers.get('Location')).toBe(leadPath);
    expect(response.headers.get('Cache-Control')).toContain('no-store');

    const insert = create.mock.calls[0]?.[0];
    expect(insert).toMatchObject({
      name: 'Alex Example',
      phone: '+14165550123',
      email: 'alex@example.com',
      source: 'website',
      budget: 750000.25,
      looking_for: 'Detached home in Brampton',
    });
    const [note] = insert?.notes ?? [];
    expect(insert?.notes).toHaveLength(1);
    expect(note?.id).toMatch(/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i);
    expect(note?.text).toBe('Prefers evenings');
    expect(note && new Date(note.created_at).toISOString()).toBe(
      note?.created_at,
    );
    expect(await response.json()).toEqual({
      success: true,
      data: leadFixture(insert),
    });
  });

  it('accepts only the required fields and responds with the server defaults', async () => {
    const lead = leadFixture();
    create.mockResolvedValueOnce(lead);
    const response = await post(validPayload);

    expect(response.status).toBe(201);
    expect(await response.json()).toEqual({ success: true, data: lead });
    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({ phone: lead.phone }),
    );
    expect(create.mock.calls[0]?.[0]).not.toHaveProperty('status');
    expect(create.mock.calls[0]?.[0]).not.toHaveProperty('id');
  });

  it.each([
    ['missing name', { name: undefined }],
    ['missing phone', { phone: undefined }],
    ['invalid email', { email: 'example.com' }],
    ['invalid source', { source: 'manual' }],
    ['negative budget', { budget: -1 }],
    ['wrong field type', { budget: '750000' }],
    ['client-supplied status', { status: 'new' }],
    ['non-Canadian phone', { phone: '+1 212 555 0123' }],
    ['unexpected field', { comment: 'Follow up' }],
  ])('rejects %s before attempting an insert', async (_label, overrides) => {
    await expectApiError(
      await post({ ...validPayload, ...overrides }),
      400,
      'VALIDATION_ERROR',
    );
    expect(create).not.toHaveBeenCalled();
  });

  it('returns a conflict for an existing phone submitted in a different format', async () => {
    const existing = leadFixture();
    create
      .mockResolvedValueOnce(existing)
      .mockRejectedValueOnce(
        new AppError(
          409,
          'DUPLICATE_LEAD',
          'A lead with this phone number already exists.',
        ),
      );

    expect((await post(validPayload)).status).toBe(201);
    await expectApiError(
      await post({ ...validPayload, phone: '+1 416 555 0123' }),
      409,
      'DUPLICATE_LEAD',
    );
    expect(create.mock.calls.map(([input]) => input.phone)).toEqual([
      existing.phone,
      existing.phone,
    ]);
  });

  it('returns a distinct error for invalid JSON', async () => {
    const response = await POST(
      apiRequest('POST', collectionPath, { body: '{' }),
    );
    await expectApiError(response, 400, 'INVALID_JSON');
    expect(create).not.toHaveBeenCalled();
  });

  it('enforces the body byte limit without a Content-Length header', async () => {
    const body = JSON.stringify({ ...validPayload, notes: 'é'.repeat(9_000) });
    const response = await POST(apiRequest('POST', collectionPath, { body }));
    await expectApiError(response, 413, 'PAYLOAD_TOO_LARGE');
    expect(create).not.toHaveBeenCalled();
  });

  it.each([null, 'invalid-key'])(
    'authenticates before parsing any body (%j)',
    async (key) => {
      const response = await POST(
        apiRequest('POST', collectionPath, { key, body: '{' }),
      );
      await expectApiError(response, 401, 'UNAUTHORIZED');
      expect(create).not.toHaveBeenCalled();
    },
  );
});
