import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

export const TEST_DATABASE_URL = 'file:./test.db';
export const TEST_JWT_SECRET = 'bookloop-test-jwt-secret-at-least-32-chars';

const SERVER_ROOT = path.resolve(__dirname, '..');
const TEST_DB_BASE = path.resolve(SERVER_ROOT, 'prisma', 'test.db');

function removeStaleTestDbFiles(): void {
  for (const suffix of ['', '-journal', '-wal', '-shm']) {
    const target = `${TEST_DB_BASE}${suffix}`;
    if (fs.existsSync(target)) {
      fs.rmSync(target, { force: true });
    }
  }
}

export default function setup(): void {
  removeStaleTestDbFiles();

  const testEnv = {
    ...process.env,
    NODE_ENV: 'test',
    DATABASE_URL: TEST_DATABASE_URL,
    JWT_SECRET: TEST_JWT_SECRET,
  };

  execSync('npx prisma generate --schema=prisma/schema.sqlite.prisma', {
    cwd: SERVER_ROOT,
    stdio: 'pipe',
    env: testEnv,
  });

  execSync(
    'npx prisma db push --schema=prisma/schema.sqlite.prisma --force-reset --skip-generate',
    {
      cwd: SERVER_ROOT,
      stdio: 'pipe',
      env: testEnv,
    }
  );
}
