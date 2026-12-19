import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

const serverUrl = `http://localhost:${process.env.PORT ?? 3939}`;

export default defineConfig({
  plugins: [react()],
  server: {
    port: Number(process.env.CLIENT_PORT ?? 5173),
    strictPort: true,
    proxy: {
      '/api': serverUrl,
      '/fake-riskshield': serverUrl,
    },
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./vitest.setup.ts'],
    include: ['src/**/*.test.{ts,tsx}'],
    passWithNoTests: true,
    css: false,
  },
});
