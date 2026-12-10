import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { app } from '../src/app';
import { prisma } from '../src/lib/prisma';

describe('Server test harness smoke test', () => {
  it('uses isolated test.db and test JWT_SECRET', () => {
    expect(process.env.DATABASE_URL).toBe('file:./test.db');
    expect(process.env.JWT_SECRET).toBe(
      'bookloop-test-jwt-secret-at-least-32-chars'
    );
  });

  it('GET /health responds with 200 ok and test.db is migrated and empty', async () => {
    const res = await request(app).get('/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok' });

    const [userCount, listingCount] = await Promise.all([
      prisma.user.count(),
      prisma.listing.count(),
    ]);
    expect(userCount).toBe(0);
    expect(listingCount).toBe(0);
  });
});
