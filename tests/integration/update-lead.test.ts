import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PATCH } from '@/app/api/leads/[id]/route';
import { AppError } from '@/lib/errors';
import { leadRepository } from '@/repositories/lead.repository';
import {
  apiKey,
  apiRequest,
  changedTimestamp,
  expectApiError,
  initialNote,
  leadFixture,
  leadId,
  leadPath,
  routeContext,
} from '../helpers/leads';

vi.mock('@/config/env', () => ({
  getApiKey: () => apiKey,
}));

vi.mock('@/repositories/lead.repository', () => ({
  leadRepository: { update: vi.fn() },
}));

const update = vi.mocked(leadRepository.update);
const appendedNote = {
  id: 'd78cc416-89c5-4171-a649-bb00a6c0bacb',
  text: 'Called this morning.',
  created_at: changedTimestamp,
};

beforeEach(() => {
  update.mockReset();
});

function patch(payload: unknown) {
  return PATCH(
    apiRequest('PATCH', leadPath, { body: JSON.stringify(payload) }),
    routeContext(),
  );
}

describe('PATCH /api/leads/:id', () => {
  it('returns the result of a valid status transition', async () => {
    const lead = leadFixture({
      status: 'contacted',
      updated_at: changedTimestamp,
    });
    update.mockResolvedValueOnce(lead);
    const response = await patch({ status: 'contacted' });

    expect(response.status).toBe(200);
    expect(update).toHaveBeenCalledExactlyOnceWith(leadId, {
      status: 'contacted',
    });
    expect(await response.json()).toEqual({ success: true, data: lead });
  });

  it('returns an unchanged row when the repository reports an idempotent transition', async () => {
    const lead = leadFixture({ status: 'contacted', notes: [initialNote] });
    update.mockResolvedValue(lead);

    for (const repeat of [1, 2]) {
      const response = await patch({ status: 'contacted' });
      expect(response.status).toBe(200);
      expect(await response.json()).toEqual({ success: true, data: lead });
      expect(update).toHaveBeenCalledTimes(repeat);
    }
  });

  it('forwards only trimmed note text and returns the full history for a closed lead', async () => {
    const lead = leadFixture({
      status: 'closed_won',
      notes: [initialNote, appendedNote],
      updated_at: changedTimestamp,
    });
    update.mockResolvedValueOnce(lead);
    const response = await patch({ note: '  Called this morning.  ' });

    expect(response.status).toBe(200);
    expect(update).toHaveBeenCalledExactlyOnceWith(leadId, {
      note: 'Called this morning.',
    });
    expect(await response.json()).toEqual({ success: true, data: lead });
  });

  it('submits status and note as a single repository operation', async () => {
    const lead = leadFixture({
      status: 'contacted',
      notes: [initialNote, appendedNote],
      updated_at: changedTimestamp,
    });
    update.mockResolvedValueOnce(lead);
    const response = await patch({
      status: 'contacted',
      note: '  Called this morning.  ',
    });

    expect(response.status).toBe(200);
    expect(update).toHaveBeenCalledExactlyOnceWith(leadId, {
      status: 'contacted',
      note: 'Called this morning.',
    });
    expect(await response.json()).toEqual({ success: true, data: lead });
  });

  it.each([
    ['skipping a status', { status: 'closed_won' }],
    ['reopening a terminal status', { status: 'contacted' }],
    [
      'invalid status with a note',
      { status: 'qualified', note: 'Must roll back.' },
    ],
  ])(
    'returns 409 for %s and makes no follow-up write',
    async (_label, payload) => {
      update.mockRejectedValueOnce(
        new AppError(
          409,
          'INVALID_STATUS_TRANSITION',
          'This status transition is not allowed.',
        ),
      );

      await expectApiError(
        await patch(payload),
        409,
        'INVALID_STATUS_TRANSITION',
      );
      expect(update).toHaveBeenCalledExactlyOnceWith(leadId, payload);
    },
  );

  it.each([
    ['empty object', {}],
    ['empty note', { note: '   ' }],
    ['invalid status value', { status: 'archived' }],
    ['immutable field', { name: 'Changed name', status: 'contacted' }],
    ['notes replacement', { notes: [] }],
    ['null', null],
  ])('rejects an invalid payload (%s)', async (_label, payload) => {
    await expectApiError(await patch(payload), 400, 'VALIDATION_ERROR');
    expect(update).not.toHaveBeenCalled();
  });

  it('rejects an empty HTTP body before updating', async () => {
    const response = await PATCH(apiRequest('PATCH', leadPath), routeContext());
    await expectApiError(response, 400, 'INVALID_JSON');
    expect(update).not.toHaveBeenCalled();
  });

  it('returns 404 if the requested lead does not exist', async () => {
    update.mockResolvedValueOnce(null);
    await expectApiError(
      await patch({ note: 'Follow up.' }),
      404,
      'LEAD_NOT_FOUND',
    );
  });

  it('requires a valid key before updating any lead', async () => {
    const request = apiRequest('PATCH', leadPath, {
      key: null,
      body: JSON.stringify({ note: 'Follow up.' }),
    });
    await expectApiError(
      await PATCH(request, routeContext()),
      401,
      'UNAUTHORIZED',
    );
    expect(update).not.toHaveBeenCalled();
  });
});
