import { defineConfig, devices } from '@playwright/test';

const TEST_DATABASE_URL = 'file:./test.db';
const TEST_JWT_SECRET = 'bookloop-test-jwt-secret-at-least-32-chars';

export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  workers: 1,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: 'list',
  globalSetup: './e2e/global-setup.ts',
  use: {
    baseURL: 'http://localhost:5173',
    trace: 'on-first-retry',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
  webServer: [
    {
      command:
        'npx prisma generate --schema=prisma/schema.sqlite.prisma && npx prisma db push --schema=prisma/schema.sqlite.prisma --skip-generate && npx tsx src/index.ts',
      cwd: './server',
      url: 'http://localhost:3000/health',
      reuseExistingServer: false,
      timeout: 60_000,
      env: {
        NODE_ENV: 'test',
        PORT: '3000',
        DATABASE_URL: TEST_DATABASE_URL,
        JWT_SECRET: TEST_JWT_SECRET,
      },
    },
    {
      command: 'npm run dev --workspace=client',
      url: 'http://localhost:5173',
      reuseExistingServer: !process.env.CI,
      timeout: 60_000,
    },
  ],
});
