import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './__tests__/e2e',
  timeout: 30_000,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  use: {
    baseURL: 'http://localhost:3000',
    trace: 'on-first-retry',
  },
  projects: [
    { name: 'setup', testMatch: /setup/ },
    { name: 'e2e', testMatch: /[^s]etup|home/, dependsOn: ['setup'] },
  ],
  testMatch: /.*\.spec\.ts/,
});
