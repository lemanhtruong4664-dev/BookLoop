import request from 'supertest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { app } from '../src/app';
import { prisma } from '../src/lib/prisma';

describe('Server test harness smoke test', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('uses isolated test.db and test JWT_SECRET', () => {
    expect(process.env.DATABASE_URL).toBe('file:./test.db');
    expect(process.env.JWT_SECRET).toBe(
      'bookloop-test-jwt-secret-at-least-32-chars'
    );
  });

  it('GET /health responds with 200 ok + db ok and test.db is migrated and empty', async () => {
    const res = await request(app).get('/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok', db: 'ok' });

    const [userCount, listingCount] = await Promise.all([
      prisma.user.count(),
      prisma.listing.count(),
    ]);
    expect(userCount).toBe(0);
    expect(listingCount).toBe(0);
  });

  it('GET /health responds with 503 degraded when database is unreachable', async () => {
    vi.spyOn(prisma, '$queryRaw').mockRejectedValueOnce(
      new Error('Connection refused')
    );

    const res = await request(app).get('/health');
    expect(res.status).toBe(503);
    expect(res.body).toEqual({ status: 'degraded', db: 'down' });
  });
});
