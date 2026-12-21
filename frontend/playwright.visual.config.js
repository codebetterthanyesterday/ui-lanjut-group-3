import { defineConfig } from '@playwright/test'
import base from './playwright.config.js'

/** Koleksi screenshot untuk visual acceptance review, terpisah dari functional test. */
const PORT = 4174
export default defineConfig({
  ...base,
  testDir: './e2e/visual-review',
  testMatch: '**/*.visual.js',
  outputDir: './test-results/visual-review',
  reporter: 'list',
  workers: 1,
  timeout: 90_000,
  retries: 0,
  use: {
    ...base.use,
    baseURL: `http://localhost:${PORT}`,
    trace: 'off',
    screenshot: 'only-on-failure',
  },
  webServer: {
    command: `npm run dev -- --port ${PORT} --strictPort --bypass-lock`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: false,
    env: { VITE_API_URL: 'http://localhost:8000/api' },
  },
})
