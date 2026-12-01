import type { z } from 'zod';
import { MAX_BODY_BYTES } from '@/constants/lead.constants';
import { AppError } from '@/lib/errors';

const tooLarge = () =>
  new AppError(413, 'PAYLOAD_TOO_LARGE', 'Request body exceeds 16 KiB.');

export async function readJson(request: Request): Promise<unknown> {
  if (Number(request.headers.get('content-length')) > MAX_BODY_BYTES)
    throw tooLarge();

  const reader = request.body?.getReader();
  if (!reader)
    throw new AppError(
      400,
      'INVALID_JSON',
      'Request body must contain valid JSON.',
    );

  const decoder = new TextDecoder('utf-8', { fatal: true });
  let text = '';
  let bytes = 0;

  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > MAX_BODY_BYTES) throw tooLarge();
      text += decoder.decode(value, { stream: true });
    }
    return JSON.parse(text + decoder.decode()) as unknown;
  } catch (error) {
    void reader.cancel().catch(() => {});
    if (error instanceof AppError) throw error;
    throw new AppError(
      400,
      'INVALID_JSON',
      'Request body must contain valid JSON.',
    );
  } finally {
    reader.releaseLock();
  }
}

export function validate<Schema extends z.ZodType>(
  schema: Schema,
  data: unknown,
): z.output<Schema> {
  const result = schema.safeParse(data);
  if (result.success) return result.data;

  const details = result.error.issues.map(({ path, code, message }) => ({
    path: path.join('.'),
    // Unknown field names come from the caller and can contain sensitive input.
    message:
      code === 'unrecognized_keys'
        ? 'Unexpected field or query parameter.'
        : message,
  }));
  throw new AppError(
    400,
    'VALIDATION_ERROR',
    'Request validation failed.',
    details,
  );
}

export function queryParameters(url: string): Record<string, string> {
  const parameters = new URL(url).searchParams;
  const values: Record<string, string> = Object.create(null);
  for (const [name, value] of parameters) {
    if (name in values) {
      throw new AppError(
        400,
        'VALIDATION_ERROR',
        'Query parameters may appear only once.',
      );
    }
    values[name] = value;
  }
  return values;
}
