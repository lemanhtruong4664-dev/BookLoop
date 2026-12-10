import { PrismaClient } from '@prisma/client';

export const E2E_DATABASE_URL = 'file:./test.db';

function assertTestDatabase(dbUrl: string): void {
  if (!dbUrl.includes('test.db')) {
    throw new Error(
      `Refusing to reset non-test database in E2E (url="${dbUrl}"). Expected test.db.`
    );
  }
}

export async function resetE2eDb(): Promise<void> {
  assertTestDatabase(E2E_DATABASE_URL);

  const prisma = new PrismaClient({
    datasources: {
      db: { url: E2E_DATABASE_URL },
    },
  });

  try {
    await prisma.$transaction([
      prisma.listing.deleteMany(),
      prisma.user.deleteMany(),
    ]);
  } finally {
    await prisma.$disconnect();
  }
}
