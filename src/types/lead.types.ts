import type { LEAD_SOURCES, LEAD_STATUSES } from '@/constants/lead.constants';

export type LeadSource = (typeof LEAD_SOURCES)[number];
export type LeadStatus = (typeof LEAD_STATUSES)[number];

export interface LeadNote {
  id: string;
  text: string;
  created_at: string;
}

export interface Lead {
  id: string;
  name: string;
  phone: string;
  email: string | null;
  source: LeadSource;
  budget: number | null;
  looking_for: string | null;
  status: LeadStatus;
  notes: LeadNote[];
  created_at: string;
  updated_at: string;
}

export interface LeadInsert {
  name: string;
  phone: string;
  email?: string;
  source: LeadSource;
  budget?: number;
  looking_for?: string;
  notes?: LeadNote[];
}

export interface LeadListQuery {
  status?: LeadStatus;
  source?: LeadSource;
  page: number;
  limit: number;
}

export interface UpdateLeadInput {
  status?: LeadStatus;
  note?: string;
}
