import { defineConfig, devices } from '@playwright/test'

// End-to-end checks against the production build served by `vite preview`.
// Run: npm run e2e   (CI installs Chromium first; locally set PW_CHROMIUM_PATH to use another binary)
const executablePath = process.env.PW_CHROMIUM_PATH || undefined

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: 0,
  reporter: process.env.CI ? [['list'], ['github']] : 'list',
  use: {
    baseURL: 'http://localhost:4173/CCDV-P/',
    trace: 'off',
    launchOptions: { executablePath, args: ['--no-proxy-server'] },
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1360, height: 900 } } },
    { name: 'mobile-dark', use: { ...devices['Pixel 7'], colorScheme: 'dark' }, grep: /@mobile/ },
  ],
  webServer: {
    command: 'npx vite preview --port 4173 --strictPort',
    url: 'http://localhost:4173/CCDV-P/',
    reuseExistingServer: !process.env.CI,
    timeout: 60_000,
  },
})
