import { randomUUID } from 'node:crypto';
import type { z } from 'zod';
import { AppError } from '@/lib/errors';
import { leadRepository } from '@/repositories/lead.repository';
import type { LeadListQuery, UpdateLeadInput } from '@/types/lead.types';
import { paginationMetadata } from '@/utils/pagination';
import type { createLeadSchema } from '@/validators/lead.schema';

export function createLead({
  notes,
  ...fields
}: z.output<typeof createLeadSchema>) {
  return leadRepository.create({
    ...fields,
    ...(notes && {
      notes: [
        { id: randomUUID(), text: notes, created_at: new Date().toISOString() },
      ],
    }),
  });
}

export async function listLeads(query: LeadListQuery) {
  const { leads, total } = await leadRepository.list(query);
  return {
    data: leads,
    pagination: paginationMetadata(query.page, query.limit, total),
  };
}

export async function getLead(id: string) {
  const lead = await leadRepository.get(id);
  if (!lead) throw new AppError(404, 'LEAD_NOT_FOUND', 'Lead not found.');
  return lead;
}

export async function updateLead(id: string, input: UpdateLeadInput) {
  const lead = await leadRepository.update(id, input);
  if (!lead) throw new AppError(404, 'LEAD_NOT_FOUND', 'Lead not found.');
  return lead;
}
