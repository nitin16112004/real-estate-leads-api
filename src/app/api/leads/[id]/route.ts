import { readJson, validate } from '@/lib/request';
import { protectedResponse, reply, unsupportedMethods } from '@/lib/response';
import { getLead, updateLead } from '@/services/lead.service';
import { leadIdSchema, updateLeadSchema } from '@/validators/lead.schema';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type LeadRouteContext = { params: Promise<{ id: string }> };

export function GET(request: Request, { params }: LeadRouteContext) {
  return protectedResponse(request, async () => {
    const id = validate(leadIdSchema, (await params).id);
    const lead = await getLead(id);
    return reply({ success: true, data: lead });
  });
}

export function PATCH(request: Request, { params }: LeadRouteContext) {
  return protectedResponse(request, async () => {
    const id = validate(leadIdSchema, (await params).id);
    const input = validate(updateLeadSchema, await readJson(request));
    const lead = await updateLead(id, input);
    return reply({ success: true, data: lead });
  });
}

const rejectMethod = unsupportedMethods('GET, PATCH');
export {
  rejectMethod as POST,
  rejectMethod as PUT,
  rejectMethod as DELETE,
  rejectMethod as HEAD,
  rejectMethod as OPTIONS,
};
