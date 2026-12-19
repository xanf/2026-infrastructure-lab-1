import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['src/**/*.test.ts'],
    globalSetup: ['./src/testGlobalSetup.ts'],
    passWithNoTests: true,
    testTimeout: 30_000,
    hookTimeout: 180_000,
    fileParallelism: false,
  },
});
