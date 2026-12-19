import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['src/**/*.test.ts'],
    setupFiles: ['./src/__tests__/setup.ts'],
    globalSetup: ['../db/src/testGlobalSetup.ts'],
    passWithNoTests: true,
    testTimeout: 30_000,
    hookTimeout: 180_000,
    fileParallelism: false,
  },
});
