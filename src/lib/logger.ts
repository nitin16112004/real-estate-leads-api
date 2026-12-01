export function logRequestFailure(
  code: string,
  invalidConfiguration?: string[],
) {
  console.error('[leads-api]', { code, invalidConfiguration });
}
