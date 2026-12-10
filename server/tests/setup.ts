import { afterAll, beforeAll } from 'vitest';
import { prisma } from '../src/lib/prisma';

function assertTestDatabase(): void {
  const dbUrl = process.env.DATABASE_URL ?? '';
  if (!dbUrl.includes('test.db')) {
    throw new Error(
      `Refusing to reset non-test database (DATABASE_URL="${dbUrl}"). Expected test.db.`
    );
  }
}

export async function resetTestDb(): Promise<void> {
  assertTestDatabase();
  await prisma.$transaction([
    prisma.listing.deleteMany(),
    prisma.user.deleteMany(),
  ]);
}

beforeAll(async () => {
  await resetTestDb();
});

afterAll(async () => {
  await prisma.$disconnect();
});
