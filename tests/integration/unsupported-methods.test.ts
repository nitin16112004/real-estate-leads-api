import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PUT } from '@/app/api/leads/route';
import { DELETE } from '@/app/api/leads/[id]/route';
import {
  apiKey,
  apiRequest,
  collectionPath,
  expectApiError,
  leadPath,
} from '../helpers/leads';

beforeEach(() => {
  vi.stubEnv('API_KEY', apiKey);
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('Recognized but unsupported lead methods', () => {
  it.each([
    ['PUT', collectionPath, PUT, 'GET, POST'],
    ['DELETE', leadPath, DELETE, 'GET, PATCH'],
  ] as const)(
    'returns 405 and Allow for %s',
    async (method, path, handler, allow) => {
      const response = await handler(apiRequest(method, path));

      expect(response.headers.get('Allow')).toBe(allow);
      await expectApiError(response, 405, 'METHOD_NOT_ALLOWED');
    },
  );

  it('requires the API key before responding to unsupported methods', async () => {
    await expectApiError(
      await PUT(apiRequest('PUT', collectionPath, { key: null })),
      401,
      'UNAUTHORIZED',
    );
  });
});
