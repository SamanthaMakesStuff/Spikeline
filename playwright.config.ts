import { defineConfig } from '@playwright/test';
import { UNLOCKED_STATE } from './e2e/unlocked';

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  reporter: 'list',
  use: {
    baseURL: 'http://localhost:4173',
    trace: 'off',
    // Most tests are about the app itself, so they start past the beta password screen. e2e/beta.spec.ts tests the screen.
    storageState: UNLOCKED_STATE,
    // Set CHROMIUM_PATH to use a browser you already have installed.
    launchOptions: process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {},
  },
  webServer: { command: 'npm run build && npx vite preview --port 4173', url: 'http://localhost:4173', reuseExistingServer: true, timeout: 120000 },
});
