import { queryParameters, readJson, validate } from '@/lib/request';
import { protectedResponse, reply, unsupportedMethods } from '@/lib/response';
import { createLead, listLeads } from '@/services/lead.service';
import { createLeadSchema, listLeadsSchema } from '@/validators/lead.schema';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export function POST(request: Request) {
  return protectedResponse(request, async () => {
    const input = validate(createLeadSchema, await readJson(request));
    const lead = await createLead(input);
    return reply({ success: true, data: lead }, 201, {
      Location: `/api/leads/${lead.id}`,
    });
  });
}

export function GET(request: Request) {
  return protectedResponse(request, async () => {
    const query = validate(listLeadsSchema, queryParameters(request.url));
    const result = await listLeads(query);
    return reply({ success: true, ...result });
  });
}

const rejectMethod = unsupportedMethods('GET, POST');
export {
  rejectMethod as PUT,
  rejectMethod as PATCH,
  rejectMethod as DELETE,
  rejectMethod as HEAD,
  rejectMethod as OPTIONS,
};
