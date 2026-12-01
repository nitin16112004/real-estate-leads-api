import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { requireApiKey } from '@/lib/auth';
import { apiKey, apiRequest, collectionPath } from '../helpers/leads';

beforeEach(() => {
  vi.stubEnv('API_KEY', apiKey);
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('API key authentication', () => {
  it('accepts the configured API key', () => {
    expect(() =>
      requireApiKey(apiRequest('GET', collectionPath)),
    ).not.toThrow();
  });

  it.each([
    ['missing', null],
    ['incorrect', 'vitest-invalid-key'],
    ['wrong length', 'x'],
  ])('rejects a %s key with 401', (_label, key) => {
    expect(() =>
      requireApiKey(apiRequest('GET', collectionPath, { key })),
    ).toThrow(expect.objectContaining({ status: 401, code: 'UNAUTHORIZED' }));
  });

  it('ignores API keys placed in the query string', () => {
    const request = apiRequest('GET', `${collectionPath}?api_key=${apiKey}`, {
      key: null,
    });
    expect(() => requireApiKey(request)).toThrow(
      expect.objectContaining({ status: 401, code: 'UNAUTHORIZED' }),
    );
  });
});
