import { beforeEach, describe, expect, it, vi } from 'vitest';
import { GET } from '@/app/api/leads/route';
import { leadRepository } from '@/repositories/lead.repository';
import {
  apiKey,
  apiRequest,
  changedTimestamp,
  collectionPath,
  expectApiError,
  leadFixture,
  otherId,
} from '../helpers/leads';

vi.mock('@/config/env', () => ({
  getApiKey: () => apiKey,
}));

vi.mock('@/repositories/lead.repository', () => ({
  leadRepository: { list: vi.fn() },
}));

const list = vi.mocked(leadRepository.list);

beforeEach(() => {
  list.mockReset();
});

function get(search = '') {
  return GET(apiRequest('GET', collectionPath + search));
}

describe('GET /api/leads', () => {
  it("defaults pagination and preserves the repository's deterministic ordering", async () => {
    const leads = [
      leadFixture({
        id: 'ef99e061-c272-4d18-9409-d4e1104ebc6d',
        created_at: changedTimestamp,
      }),
      leadFixture(),
      leadFixture({ id: otherId }),
    ];
    list.mockResolvedValueOnce({ leads, total: 3 });
    const response = await get();

    expect(response.status).toBe(200);
    expect(response.headers.get('Cache-Control')).toContain('no-store');
    expect(list).toHaveBeenCalledWith({ page: 1, limit: 20 });
    expect(await response.json()).toEqual({
      success: true,
      data: leads,
      pagination: {
        page: 1,
        limit: 20,
        total: 3,
        totalPages: 1,
        hasNextPage: false,
        hasPreviousPage: false,
      },
    });
  });

  it.each([
    ['?status=contacted', { status: 'contacted', page: 1, limit: 20 }],
    ['?source=referral', { source: 'referral', page: 1, limit: 20 }],
    [
      '?status=qualified&source=facebook&page=2&limit=1',
      { status: 'qualified', source: 'facebook', page: 2, limit: 1 },
    ],
  ])(
    'forwards validated filters and pagination for %s',
    async (search, query) => {
      list.mockResolvedValueOnce({ leads: [], total: 0 });

      expect((await get(search)).status).toBe(200);
      expect(list).toHaveBeenCalledWith(query);
    },
  );

  it('uses the matching count across pages when computing metadata', async () => {
    const leads = [leadFixture({ source: 'referral' })];
    list.mockResolvedValueOnce({ leads, total: 3 });
    const response = await get('?source=referral&page=2&limit=1');

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      success: true,
      data: leads,
      pagination: {
        page: 2,
        limit: 1,
        total: 3,
        totalPages: 3,
        hasNextPage: true,
        hasPreviousPage: true,
      },
    });
  });

  it.each([
    ['?status=unknown', 400],
    ['?source=unknown', 400],
    ['?page=0', 400],
    ['?page=1.5', 400],
    ['?limit=101', 400],
    ['?page=1&page=2', 400],
    ['?sort=name', 400],
  ])('rejects an invalid query %s', async (search, status) => {
    await expectApiError(await get(search), status, 'VALIDATION_ERROR');
    expect(list).not.toHaveBeenCalled();
  });

  it('returns an empty result and zero pages when no leads match', async () => {
    list.mockResolvedValueOnce({ leads: [], total: 0 });
    const response = await get('?source=instagram');

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      success: true,
      data: [],
      pagination: {
        page: 1,
        limit: 20,
        total: 0,
        totalPages: 0,
        hasNextPage: false,
        hasPreviousPage: false,
      },
    });
  });

  it('returns an empty page and retains the matching count beyond the last page', async () => {
    list.mockResolvedValueOnce({ leads: [], total: 3 });
    const response = await get('?page=4&limit=1');

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      success: true,
      data: [],
      pagination: {
        page: 4,
        limit: 1,
        total: 3,
        totalPages: 3,
        hasNextPage: false,
        hasPreviousPage: true,
      },
    });
  });

  it('rejects a missing key before processing filters', async () => {
    const request = apiRequest('GET', collectionPath + '?status=unknown', {
      key: null,
    });
    await expectApiError(await GET(request), 401, 'UNAUTHORIZED');
    expect(list).not.toHaveBeenCalled();
  });
});
