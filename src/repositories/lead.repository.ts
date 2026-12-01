import { AppError } from '@/lib/errors';
import { getSupabaseClient } from '@/lib/supabase';
import type {
  Lead,
  LeadInsert,
  LeadListQuery,
  UpdateLeadInput,
} from '@/types/lead.types';

function databaseError(status: number): AppError {
  if (status === 503) {
    return new AppError(
      503,
      'DATABASE_ERROR',
      'The database is temporarily unavailable.',
    );
  }

  return new AppError(500, 'DATABASE_ERROR', 'The database operation failed.');
}

export const leadRepository = {
  async create(input: LeadInsert): Promise<Lead> {
    const { data, error, status } = await getSupabaseClient()
      .from('leads')
      .insert(input)
      .select()
      .single();

    if (error?.code === '23505') {
      throw new AppError(
        409,
        'DUPLICATE_LEAD',
        'A lead with this phone number already exists.',
      );
    }
    if (error) {
      throw databaseError(status);
    }

    return data;
  },

  async list(query: LeadListQuery): Promise<{ leads: Lead[]; total: number }> {
    const offset = BigInt(query.page - 1) * BigInt(query.limit);
    // PostgREST also accepts the exact decimal string for a PostgreSQL bigint.
    const serializedOffset =
      offset <= BigInt(Number.MAX_SAFE_INTEGER)
        ? Number(offset)
        : String(offset);
    const { data, error, status } = await getSupabaseClient()
      .rpc('list_leads', {
        p_offset: serializedOffset,
        p_limit: query.limit,
        p_status: query.status ?? null,
        p_source: query.source ?? null,
      })
      .single();

    if (error) {
      throw databaseError(status);
    }

    return data;
  },

  async get(id: string): Promise<Lead | null> {
    const { data, error, status } = await getSupabaseClient()
      .from('leads')
      .select()
      .eq('id', id)
      .maybeSingle();

    if (error) {
      throw databaseError(status);
    }

    return data;
  },

  async update(id: string, input: UpdateLeadInput): Promise<Lead | null> {
    const { data, error, status } = await getSupabaseClient()
      .rpc('update_lead', {
        p_id: id,
        p_status: input.status ?? null,
        p_note: input.note ?? null,
      })
      .maybeSingle();

    if (error?.code === 'PT409') {
      throw new AppError(
        409,
        'INVALID_STATUS_TRANSITION',
        'That status transition is not allowed.',
      );
    }
    if (error) {
      throw databaseError(status);
    }

    return data;
  },
};
