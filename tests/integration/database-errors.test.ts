import { beforeEach, describe, expect, it, vi } from 'vitest';
import { GET, POST } from '@/app/api/leads/route';
import { PATCH } from '@/app/api/leads/[id]/route';
import { getSupabaseClient } from '@/lib/supabase';
import {
  apiKey,
  apiRequest,
  collectionPath,
  expectApiError,
  leadPath,
  routeContext,
  validPayload,
} from '../helpers/leads';

vi.mock('@/config/env', () => ({
  getApiKey: () => apiKey,
}));

vi.mock('@/lib/supabase', () => ({
  getSupabaseClient: vi.fn(),
}));

const getClient = vi.mocked(getSupabaseClient);
const single = vi.fn();
const maybeSingle = vi.fn();
const rpc = vi.fn(() => ({ single, maybeSingle }));
const sensitiveError = 'internal database message with fictional private data';

beforeEach(() => {
  single.mockReset();
  maybeSingle.mockReset();
  rpc.mockClear();
  getClient.mockReturnValue({
    from: vi.fn(() => ({
      insert: vi.fn(() => ({ select: vi.fn(() => ({ single })) })),
    })),
    rpc,
  } as unknown as ReturnType<typeof getSupabaseClient>);
});

function databaseFailure(code: string, status: number) {
  return {
    data: null,
    error: {
      code,
      message: sensitiveError,
      details: sensitiveError,
      hint: sensitiveError,
    },
    status,
  };
}

function post() {
  return POST(
    apiRequest('POST', collectionPath, { body: JSON.stringify(validPayload) }),
  );
}

describe('Database error mapping through the routes', () => {
  it('maps PostgreSQL unique violation 23505 during insert to duplicate lead conflict', async () => {
    single.mockResolvedValueOnce(databaseFailure('23505', 409));

    const body = await expectApiError(await post(), 409, 'DUPLICATE_LEAD');
    expect(JSON.stringify(body)).not.toContain(sensitiveError);
    expect(JSON.stringify(body)).not.toContain('23505');
  });

  it('maps a database transition rejection to a 409 without exposing its internals', async () => {
    maybeSingle.mockResolvedValueOnce(databaseFailure('PT409', 409));
    const request = apiRequest('PATCH', leadPath, {
      body: JSON.stringify({
        status: 'closed_won',
        note: 'Needs a follow-up.',
      }),
    });

    const body = await expectApiError(
      await PATCH(request, routeContext()),
      409,
      'INVALID_STATUS_TRANSITION',
    );
    expect(JSON.stringify(body)).not.toContain(sensitiveError);
    expect(JSON.stringify(body)).not.toContain('PT409');
  });

  it.each([
    ['XX000', 500],
    ['PGRST002', 503],
  ])(
    'returns a generic error for database failure %s',
    async (code, status) => {
      single.mockResolvedValueOnce(databaseFailure(code, status));

      const body = await expectApiError(await post(), status, 'DATABASE_ERROR');
      expect(JSON.stringify(body)).not.toContain(sensitiveError);
      expect(JSON.stringify(body)).not.toContain(code);
    },
  );
});

describe('Pagination through the Supabase repository', () => {
  it('serializes an offset beyond the JavaScript safe integer range without rounding', async () => {
    const page = 9_007_199_254_740_990;
    const limit = 99;
    single.mockResolvedValueOnce({
      data: { leads: [], total: 3 },
      error: null,
      status: 200,
    });

    const response = await GET(
      apiRequest(
        'GET',
        `${collectionPath}?page=${page}&limit=${limit}&status=new&source=website`,
      ),
    );

    expect(response.status).toBe(200);
    expect(rpc).toHaveBeenCalledExactlyOnceWith('list_leads', {
      p_offset: (9_007_199_254_740_989n * 99n).toString(),
      p_limit: limit,
      p_status: 'new',
      p_source: 'website',
    });
    expect(await response.json()).toMatchObject({
      data: [],
      pagination: { page, limit, total: 3 },
    });
  });
});
