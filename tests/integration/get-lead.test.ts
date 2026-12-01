import { beforeEach, describe, expect, it, vi } from 'vitest';
import { GET } from '@/app/api/leads/[id]/route';
import { leadRepository } from '@/repositories/lead.repository';
import {
  apiKey,
  apiRequest,
  collectionPath,
  expectApiError,
  leadFixture,
  leadId,
  leadPath,
  routeContext,
} from '../helpers/leads';

vi.mock('@/config/env', () => ({
  getApiKey: () => apiKey,
}));

vi.mock('@/repositories/lead.repository', () => ({
  leadRepository: { get: vi.fn() },
}));

const getLead = vi.mocked(leadRepository.get);

beforeEach(() => {
  getLead.mockReset();
});

describe('GET /api/leads/:id', () => {
  it('returns the matching lead as private, non-cacheable JSON', async () => {
    const lead = leadFixture();
    getLead.mockResolvedValueOnce(lead);
    const response = await GET(apiRequest('GET', leadPath), routeContext());

    expect(response.status).toBe(200);
    expect(response.headers.get('Cache-Control')).toContain('no-store');
    expect(getLead).toHaveBeenCalledExactlyOnceWith(leadId);
    expect(await response.json()).toEqual({ success: true, data: lead });
  });

  it('returns 404 for a well-formed ID with no match', async () => {
    getLead.mockResolvedValueOnce(null);

    await expectApiError(
      await GET(apiRequest('GET', leadPath), routeContext()),
      404,
      'LEAD_NOT_FOUND',
    );
  });

  it('rejects a malformed ID before querying the repository', async () => {
    const request = apiRequest('GET', collectionPath + '/bad-id');
    await expectApiError(
      await GET(request, routeContext('bad-id')),
      400,
      'VALIDATION_ERROR',
    );
    expect(getLead).not.toHaveBeenCalled();
  });

  it('rejects a wrong API key before querying the repository', async () => {
    const request = apiRequest('GET', leadPath, { key: 'invalid-key' });
    await expectApiError(
      await GET(request, routeContext()),
      401,
      'UNAUTHORIZED',
    );
    expect(getLead).not.toHaveBeenCalled();
  });
});
