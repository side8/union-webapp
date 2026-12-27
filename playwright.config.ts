import { defineConfig } from '@playwright/test'

// Browser checks against the BUILT site, served by the Workers runtime
// (`astro preview`), because the defects they catch (clipped text, a missing
// 404, a third-party font request) can't be seen in the source.
// Run `npm run build` first.
const PORT = 4473

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  reporter: [['list']],
  use: { baseURL: `http://127.0.0.1:${PORT}`, browserName: 'chromium' },
  webServer: {
    command: `npm run preview -- --host 127.0.0.1 --port ${PORT}`,
    // Astro moves the server to the background when a coding agent runs it,
    // which Playwright reads as a crash. This keeps it in the foreground.
    env: { ASTRO_PREVIEW_BACKGROUND: '0' },
    url: `http://127.0.0.1:${PORT}/`,
    // Never test whatever else happens to be listening on the port.
    reuseExistingServer: false,
    timeout: 60_000,
  },
})
