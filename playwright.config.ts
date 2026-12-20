import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: './e2e',
  use: { baseURL: 'http://localhost:3000' },
  webServer: [
    {
      command: 'pnpm build && pnpm start',
      url: 'http://localhost:3000',
      reuseExistingServer: !process.env.CI,
      env: {
        // Eksplisit: env proses mengalahkan .env.local, yang di mesin owner boleh berisi LANDING_ONLY=true.
        LANDING_ONLY: 'false',
        USE_MOCK_DATA: 'true',
        BETTER_AUTH_SECRET: 'e2e-secret-e2e-secret-e2e-secret-00',
        NEXT_PUBLIC_APP_URL: 'http://localhost:3000',
      },
      timeout: 180_000,
    },
    {
      // Mode landing (docs/landing.md §9): build sendiri di .next-landing, tanpa database. `next build` tetap meng-prerender
      // rute aplikasi yang memvalidasi env, jadi BETTER_AUTH_SECRET perlu ada saat build (nilai apa saja ≥32 huruf).
      command: 'pnpm build && pnpm exec next start -p 3200',
      url: 'http://localhost:3200',
      reuseExistingServer: !process.env.CI,
      env: {
        LANDING_ONLY: 'true',
        USE_MOCK_DATA: 'true',
        BETTER_AUTH_SECRET: 'e2e-secret-e2e-secret-e2e-secret-00',
        NEXT_DIST_DIR: '.next-landing',
        NEXT_PUBLIC_APP_URL: 'http://localhost:3200',
      },
      timeout: 240_000,
    },
  ],
})
