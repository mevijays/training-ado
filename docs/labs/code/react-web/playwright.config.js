import { defineConfig } from '@playwright/test';

// BASE_URL set: test a deployed site. Not set: serve the local build (npm run build first).
const baseURL = process.env.BASE_URL || 'http://localhost:4173';

export default defineConfig({
  testDir: 'e2e',
  retries: process.env.CI ? 1 : 0,
  reporter: [['list'], ['junit', { outputFile: 'test-results/e2e.xml' }]],
  use: { baseURL, trace: 'retain-on-failure' },
  projects: [{ name: 'chromium', use: { browserName: 'chromium' } }],
  webServer: process.env.BASE_URL ? undefined : { command: 'npm run preview', url: baseURL },
});
