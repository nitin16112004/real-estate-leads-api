import { createHash, timingSafeEqual } from 'node:crypto';
import { getApiKey } from '@/config/env';
import { AppError } from '@/lib/errors';

function digest(key: string) {
  return createHash('sha256').update(key).digest();
}

export function requireApiKey(request: Request): void {
  const key = request.headers.get('x-api-key');
  if (!key || !timingSafeEqual(digest(key), digest(getApiKey()))) {
    throw new AppError(401, 'UNAUTHORIZED', 'A valid API key is required.');
  }
}
