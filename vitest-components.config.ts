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
    name: 'components',
    environment: 'jsdom',
    include: ['__tests__/unit/components/**/*.{test,spec}.{js,ts,tsx}', '__tests__/unit/pages/**/*.{test,spec}.{js,ts,tsx}'],
    setupFiles: ['./__tests__/setup.ts'],
    globals: true,
  },
});
