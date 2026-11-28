import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: 'tests',
  reporter: 'list',
  // Uses the installed Google Chrome, so no browser download is needed.
  use: { channel: 'chrome', contextOptions: { reducedMotion: 'reduce' }, baseURL: 'http://127.0.0.1:4173' },
  webServer: { command: 'npm run build && npm run preview', url: 'http://127.0.0.1:4173', reuseExistingServer: false },
});
