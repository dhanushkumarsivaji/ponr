import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: { include: ['tests/**/*.test.ts'], environment: 'node', env: { PONR_NO_FSYNC: '1' }, testTimeout: 60000, hookTimeout: 60000 },
});
