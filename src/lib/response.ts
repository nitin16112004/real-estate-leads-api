import { requireApiKey } from '@/lib/auth';
import { AppError, ConfigurationError } from '@/lib/errors';
import { logRequestFailure } from '@/lib/logger';

const noCache = { 'Cache-Control': 'no-store', Vary: 'x-api-key' };

export function reply(
  body: object,
  status = 200,
  headers: Record<string, string> = {},
): Response {
  return Response.json(body, { status, headers: { ...noCache, ...headers } });
}

export async function protectedResponse(
  request: Request,
  handler: () => Promise<Response> | Response,
): Promise<Response> {
  try {
    requireApiKey(request);
    return await handler();
  } catch (caught) {
    const error =
      caught instanceof AppError
        ? caught
        : new AppError(
            500,
            'INTERNAL_SERVER_ERROR',
            'An unexpected error occurred.',
          );
    if (error.status >= 500) {
      logRequestFailure(
        error.code,
        caught instanceof ConfigurationError ? caught.variables : undefined,
      );
    }
    return reply(
      {
        success: false,
        error: {
          code: error.code,
          message: error.message,
          ...(error.details && { details: error.details }),
        },
      },
      error.status,
    );
  }
}

export function unsupportedMethods(allow: string) {
  return (request: Request) =>
    protectedResponse(request, () =>
      reply(
        {
          success: false,
          error: { code: 'METHOD_NOT_ALLOWED', message: 'Method not allowed.' },
        },
        405,
        { Allow: allow },
      ),
    );
}
