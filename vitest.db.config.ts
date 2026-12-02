import { fileURLToPath } from 'node:url';
import { loadEnv } from 'vite';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  test: {
    include: ['tests/database/**/*.test.ts'],
    env: loadEnv('test', process.cwd(), ['SUPABASE_', 'TEST_SUPABASE_']),
    testTimeout: 20_000,
    hookTimeout: 20_000,
  },
});
