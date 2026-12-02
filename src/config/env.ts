import { z } from 'zod';
import { ConfigurationError } from '@/lib/errors';

const apiKeySchema = z
  .string()
  .min(1)
  .regex(/^[!-~]+$/)
  .refine((key) => key !== 'replace-with-a-secure-random-key');
const envSchema = z.object({
  SUPABASE_URL: z
    .url({ protocol: /^https?$/, normalize: true })
    .refine((value) => {
      const url = new URL(value);
      return (
        url.hostname !== 'your-project.supabase.co' &&
        (url.protocol === 'https:' ||
          ['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname))
      );
    }),
  SUPABASE_SERVICE_ROLE_KEY: z.string().refine((key) => {
    if (/^sb_secret_[\w-]+$/.test(key)) return true;
    if (!/^[\w-]+\.[\w-]+\.[\w-]+$/.test(key)) return false;
    try {
      const claims: unknown = JSON.parse(
        Buffer.from(key.split('.')[1], 'base64url').toString(),
      );
      return (
        typeof claims === 'object' &&
        claims !== null &&
        'role' in claims &&
        claims.role === 'service_role'
      );
    } catch {
      return false;
    }
  }),
  API_KEY: apiKeySchema,
});

export function getApiKey(): string {
  const result = apiKeySchema.safeParse(process.env.API_KEY);
  if (!result.success) throw new ConfigurationError(['API_KEY']);
  return result.data;
}

export function getEnv() {
  const result = envSchema.safeParse(process.env);
  if (!result.success) {
    const missingOrInvalid = result.error.issues.map((issue) =>
      issue.path.join('.'),
    );
    throw new ConfigurationError(missingOrInvalid);
  }
  return result.data;
}
