import type { Lead } from '@/types/lead.types';

type LeadRow = { [Field in keyof Lead]: Lead[Field] };
type RequiredLeadFields = 'name' | 'phone' | 'source';
type LeadRowInsert = Pick<LeadRow, RequiredLeadFields> &
  Partial<Omit<LeadRow, RequiredLeadFields>>;

export type Database = {
  public: {
    Tables: {
      leads: {
        Row: LeadRow;
        Insert: LeadRowInsert;
        Update: Partial<LeadRow>;
        Relationships: [];
      };
    };
    Views: Record<never, never>;
    Functions: {
      list_leads: {
        Args: {
          p_offset: number | string;
          p_limit: number;
          p_status: Lead['status'] | null;
          p_source: Lead['source'] | null;
        };
        Returns: { leads: LeadRow[]; total: number }[];
      };
      update_lead: {
        Args: {
          p_id: string;
          p_status: Lead['status'] | null;
          p_note: string | null;
        };
        Returns: LeadRow[];
      };
    };
    Enums: {
      lead_source: Lead['source'];
      lead_status: Lead['status'];
    };
    CompositeTypes: Record<never, never>;
  };
};
