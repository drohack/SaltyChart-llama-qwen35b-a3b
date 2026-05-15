import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import path from 'node:path';

process.env.NODE_ENV = 'test';

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, 'vite-app/src'),
    },
  },
  test: {
    environment: 'jsdom',
    include: ['__tests__/unit/**/*.{test,spec}.{js,ts,tsx}', '__tests__/unit/**/*.{test,spec}.{js,ts}'],
    exclude: ['__tests__/integration/**/*.{test,spec}.{js,ts}'],
    setupFiles: ['./__tests__/setup.ts'],
    globals: true,
  },
});
