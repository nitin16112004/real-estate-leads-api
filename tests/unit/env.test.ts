import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getApiKey, getEnv } from '@/config/env';
import { apiKey } from '../helpers/leads';

const fixtureServerKey = ['sb', 'secret', 'vitest-fixture'].join('_');

beforeEach(() => {
  vi.stubEnv('API_KEY', apiKey);
  vi.stubEnv('SUPABASE_URL', 'https://example.supabase.co');
  vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY', fixtureServerKey);
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('runtime configuration', () => {
  it('validates and returns the server-side settings', () => {
    expect(getApiKey()).toBe(apiKey);
    expect(getEnv()).toMatchObject({
      API_KEY: apiKey,
      SUPABASE_SERVICE_ROLE_KEY: fixtureServerKey,
    });
  });

  it('identifies missing required settings without emitting their values', () => {
    vi.stubEnv('SUPABASE_URL', undefined);
    expect(() => getEnv()).toThrow(
      expect.objectContaining({ variables: ['SUPABASE_URL'] }),
    );
  });

  it('rejects the placeholder API key', () => {
    vi.stubEnv('API_KEY', 'replace-with-a-secure-random-key');
    expect(() => getApiKey()).toThrow(
      expect.objectContaining({ variables: ['API_KEY'] }),
    );
  });

  it('rejects the placeholder Supabase project URL', () => {
    vi.stubEnv('SUPABASE_URL', 'https://your-project.supabase.co/');
    expect(() => getEnv()).toThrow(
      expect.objectContaining({ variables: ['SUPABASE_URL'] }),
    );
  });

  it('refuses a public Supabase key and a non-local HTTP URL', () => {
    vi.stubEnv(
      'SUPABASE_SERVICE_ROLE_KEY',
      ['sb', 'publishable', 'vitest-fixture'].join('_'),
    );
    vi.stubEnv('SUPABASE_URL', 'http://example.supabase.co');
    expect(() => getEnv()).toThrow(
      expect.objectContaining({
        variables: ['SUPABASE_URL', 'SUPABASE_SERVICE_ROLE_KEY'],
      }),
    );
  });
});
