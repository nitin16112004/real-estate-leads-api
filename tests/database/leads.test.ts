import { randomInt, randomUUID } from 'node:crypto';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import {
  afterAll,
  afterEach,
  beforeAll,
  describe,
  expect,
  it,
  vi,
} from 'vitest';
import { leadRepository } from '@/repositories/lead.repository';
import { getEnv } from '@/config/env';
import type { Database } from '@/types/database.types';
import type { Lead, LeadInsert } from '@/types/lead.types';

const dedicated = process.env.TEST_SUPABASE_DEDICATED === 'true';
const isolated = process.env.TEST_SUPABASE_ISOLATED === 'true';
const enabled = dedicated || isolated;
const publicKey = isolated
  ? process.env.SUPABASE_PUBLISHABLE_KEY
  : process.env.TEST_SUPABASE_PUBLISHABLE_KEY;
const fixtureName = `Fictional hosted test lead ${randomUUID()}`;
const usedPhones = new Set<string>();
let fixturesIssued = false;
let privileged: SupabaseClient<Database>;
let publicClient: SupabaseClient<Database>;

function fixture(source: Lead['source'] = 'website'): LeadInsert {
  const areaCodes = ['416', '647', '437', '905', '289', '365'];
  let phone: string;
  do {
    phone = `+1${areaCodes[randomInt(areaCodes.length)]}555${randomInt(100, 200).toString().padStart(4, '0')}`;
  } while (usedPhones.has(phone));
  usedPhones.add(phone);
  fixturesIssued = true;
  return { name: fixtureName, phone, source };
}

function create(input = fixture()) {
  return leadRepository.create(input);
}

describe.skipIf(!enabled)('leads against hosted Supabase', () => {
  beforeAll(() => {
    if (dedicated && isolated) {
      throw new Error('Choose either dedicated or isolated hosted test mode.');
    }

    const applicationUrl = process.env.SUPABASE_URL;
    const url = isolated ? applicationUrl : process.env.TEST_SUPABASE_URL;
    const secretKey = isolated
      ? process.env.SUPABASE_SERVICE_ROLE_KEY
      : process.env.TEST_SUPABASE_SERVICE_ROLE_KEY;
    if (
      dedicated &&
      url?.replace(/\/$/, '') === applicationUrl?.replace(/\/$/, '')
    ) {
      throw new Error(
        'Use a test project with a different URL from the application project.',
      );
    }
    if (publicKey && secretKey === publicKey) {
      throw new Error(
        'Provide distinct privileged and publishable credentials.',
      );
    }

    const options = {
      auth: { autoRefreshToken: false, persistSession: false },
    };
    vi.stubEnv('SUPABASE_URL', url);
    vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY', secretKey);
    vi.stubEnv('API_KEY', randomUUID());
    const config = getEnv();
    privileged = createClient<Database>(
      config.SUPABASE_URL,
      config.SUPABASE_SERVICE_ROLE_KEY,
      options,
    );
    if (publicKey) {
      publicClient = createClient<Database>(
        config.SUPABASE_URL,
        publicKey,
        options,
      );
    }
  });

  afterEach(async () => {
    if (!fixturesIssued) return;

    // Discover only this run's fixtures, even if an insert response was lost.
    const { data, error: lookupError } = await privileged
      .from('leads')
      .select('id')
      .eq('name', fixtureName);
    if (lookupError) {
      throw new Error(
        `Lead fixture lookup failed with database code ${lookupError.code}.`,
      );
    }
    if (data.length) {
      const { data: deleted, error } = await privileged
        .from('leads')
        .delete()
        .in(
          'id',
          data.map(({ id }) => id),
        )
        .eq('name', fixtureName)
        .select('id');
      if (error || deleted.length !== data.length) {
        throw new Error('Could not confirm removal of all lead fixtures.');
      }
    }
    fixturesIssued = false;
  });

  afterAll(() => {
    vi.unstubAllEnvs();
  });

  it('persists defaults and enforces table constraints', async () => {
    const lead = await create();
    expect(await leadRepository.get(lead.id)).toMatchObject({
      id: lead.id,
      phone: lead.phone,
      status: 'new',
      notes: [],
      email: null,
      budget: null,
      looking_for: null,
    });
    expect(lead.updated_at).toBe(lead.created_at);

    const { error: budgetError } = await privileged
      .from('leads')
      .insert({ ...fixture(), budget: -1 })
      .select('id')
      .maybeSingle();
    expect(budgetError?.code).toBe('23514');

    const { error: phoneError } = await privileged
      .from('leads')
      .insert({ ...fixture(), phone: '4165550199' })
      .select('id')
      .maybeSingle();
    expect(phoneError?.code).toBe('23514');

    const { error: notesError } = await privileged
      .from('leads')
      .insert({ ...fixture(), notes: {} as Lead['notes'] })
      .select('id')
      .maybeSingle();
    expect(notesError?.code).toBe('23514');
  });

  it('allows one of two simultaneous inserts for the same normalized phone', async () => {
    const input = fixture();
    const results = await Promise.allSettled([create(input), create(input)]);
    const successful = results.filter(
      (result) => result.status === 'fulfilled',
    );
    const failed = results.filter((result) => result.status === 'rejected');
    expect(successful).toHaveLength(1);
    expect(failed).toHaveLength(1);
    expect(failed[0].reason).toMatchObject({ code: 'DUPLICATE_LEAD' });

    const { count, error } = await privileged
      .from('leads')
      .select('id', { count: 'exact', head: true })
      .eq('phone', input.phone);
    expect(error).toBeNull();
    expect(count).toBe(1);
  });

  it('preserves all concurrently appended notes with distinct server IDs', async () => {
    const lead = await create();
    const notes = Array.from(
      { length: 8 },
      (_, index) => `Follow-up ${index + 1}`,
    );
    await Promise.all(
      notes.map((note) => leadRepository.update(lead.id, { note })),
    );

    const updated = await leadRepository.get(lead.id);
    expect(updated?.notes.map(({ text }) => text).sort()).toEqual(notes);
    expect(new Set(updated?.notes.map(({ id }) => id)).size).toBe(notes.length);
    expect(updated?.status).toBe('new');
  });

  it('serializes conflicting transitions and rolls back the rejected note', async () => {
    const lead = await create();
    const results = await Promise.allSettled([
      leadRepository.update(lead.id, {
        status: 'contacted',
        note: 'Contacted',
      }),
      leadRepository.update(lead.id, {
        status: 'closed_lost',
        note: 'Closed',
      }),
    ]);

    const updated = await leadRepository.get(lead.id);
    expect(updated?.status).toBe('closed_lost');
    expect(updated?.notes.at(-1)?.text).toBe('Closed');
    if (results[0].status === 'rejected') {
      expect(results[0].reason).toMatchObject({
        code: 'INVALID_STATUS_TRANSITION',
      });
      expect(updated?.notes.map(({ text }) => text)).toEqual(['Closed']);
    } else {
      expect(updated?.notes.map(({ text }) => text)).toEqual([
        'Contacted',
        'Closed',
      ]);
    }
    expect(results[1].status).toBe('fulfilled');
  });

  it('leaves a same-status request unchanged and rejects an invalid combined update', async () => {
    const lead = await create();
    expect(await leadRepository.update(lead.id, { status: 'new' })).toEqual(
      lead,
    );
    await expect(
      leadRepository.update(lead.id, {
        status: 'closed_won',
        note: 'Must roll back',
      }),
    ).rejects.toMatchObject({ code: 'INVALID_STATUS_TRANSITION' });
    expect(await leadRepository.get(lead.id)).toEqual(lead);
    expect(
      await leadRepository.update(randomUUID(), { note: 'Missing lead' }),
    ).toBeNull();
  });

  it('uses the ID tie-breaker and keeps the exact filtered count on empty pages', async () => {
    const filters = { source: 'referral', status: 'new' } as const;
    const before = await leadRepository.list({
      ...filters,
      page: 1,
      limit: 2,
    });
    const createdAt = '2199-01-01T00:00:00.000Z';
    const { data, error } = await privileged
      .from('leads')
      .insert([
        { ...fixture(filters.source), created_at: createdAt, status: 'new' },
        { ...fixture(filters.source), created_at: createdAt, status: 'new' },
        { ...fixture('website'), created_at: createdAt, status: 'new' },
        {
          ...fixture(filters.source),
          created_at: createdAt,
          status: 'closed_lost',
        },
      ])
      .select();
    expect(error).toBeNull();
    const matchingIds = data
      ?.filter(
        ({ source, status }) =>
          source === filters.source && status === filters.status,
      )
      .map(({ id }) => id)
      .sort()
      .reverse();

    const first = await leadRepository.list({
      ...filters,
      page: 1,
      limit: 2,
    });
    expect(first.leads.map(({ id }) => id)).toEqual(matchingIds);
    expect(first.total).toBe(before.total + 2);
    await expect(
      leadRepository.list({
        ...filters,
        page: Number.MAX_SAFE_INTEGER,
        limit: 100,
      }),
    ).resolves.toEqual({ leads: [], total: first.total });
  });

  it.skipIf(!publicKey)(
    'denies public reads, writes and calls to both protected database functions',
    async () => {
      const authSettings = await fetch(
        new URL('/auth/v1/settings', getEnv().SUPABASE_URL),
        {
          headers: { apikey: publicKey! },
          redirect: 'error',
          signal: AbortSignal.timeout(8000),
        },
      );
      await authSettings.body?.cancel();
      expect(
        authSettings.status,
        'The publishable key must be accepted by the gateway',
      ).toBe(200);
      const lead = await create();
      const [read, insert, list, update] = await Promise.all([
        publicClient.from('leads').select('id').eq('id', lead.id),
        publicClient.from('leads').insert(fixture()).select('id').maybeSingle(),
        publicClient
          .rpc('list_leads', {
            p_offset: 0,
            p_limit: 1,
            p_status: null,
            p_source: null,
          })
          .single(),
        publicClient.rpc('update_lead', {
          p_id: lead.id,
          p_status: 'contacted',
          p_note: null,
        }),
      ]);

      for (const response of [read, insert, list, update]) {
        expect([401, 403]).toContain(response.status);
        expect(response.data).toBeNull();
        expect(response.error?.code).toBe('42501');
      }
      expect(await leadRepository.get(lead.id)).toEqual(lead);
    },
  );
});
