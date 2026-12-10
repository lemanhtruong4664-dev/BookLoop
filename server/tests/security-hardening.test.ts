import request from 'supertest';
import { afterEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app';
import { validateJwtSecret } from '../src/env';
import { prisma } from '../src/lib/prisma';

describe('Security Hardening: Rate Limiting', () => {
  const originalAuthMax = process.env.AUTH_RATE_LIMIT_MAX;
  const originalApiMax = process.env.API_RATE_LIMIT_MAX;
  const originalWindowMs = process.env.RATE_LIMIT_WINDOW_MS;

  afterEach(() => {
    if (originalAuthMax === undefined) {
      delete process.env.AUTH_RATE_LIMIT_MAX;
    } else {
      process.env.AUTH_RATE_LIMIT_MAX = originalAuthMax;
    }

    if (originalApiMax === undefined) {
      delete process.env.API_RATE_LIMIT_MAX;
    } else {
      process.env.API_RATE_LIMIT_MAX = originalApiMax;
    }

    if (originalWindowMs === undefined) {
      delete process.env.RATE_LIMIT_WINDOW_MS;
    } else {
      process.env.RATE_LIMIT_WINDOW_MS = originalWindowMs;
    }
  });

  it('rate-limits repeated POST /api/auth/login requests past the default limit with 429', async () => {
    delete process.env.AUTH_RATE_LIMIT_MAX;
    delete process.env.RATE_LIMIT_WINDOW_MS;
    const rateLimitedApp = createApp();

    for (let i = 0; i < 10; i++) {
      const res = await request(rateLimitedApp).post('/api/auth/login').send({
        email: 'nonexistent@example.com',
        password: 'wrongpassword',
      });
      expect(res.status).toBe(401);
    }

    const blockedRes = await request(rateLimitedApp).post('/api/auth/login').send({
      email: 'nonexistent@example.com',
      password: 'wrongpassword',
    });

    expect(blockedRes.status).toBe(429);
    expect(blockedRes.body).toEqual({
      error: 'Too many authentication attempts, please try again later',
    });
  });

  it('rate-limits general /api requests past API_RATE_LIMIT_MAX with 429', async () => {
    process.env.API_RATE_LIMIT_MAX = '3';
    delete process.env.RATE_LIMIT_WINDOW_MS;
    const rateLimitedApp = createApp();

    for (let i = 0; i < 3; i++) {
      const res = await request(rateLimitedApp).get('/api/listings');
      expect(res.status).toBe(200);
    }

    const blockedRes = await request(rateLimitedApp).get('/api/listings');

    expect(blockedRes.status).toBe(429);
    expect(blockedRes.body).toEqual({
      error: 'Too many requests, please try again later',
    });
  });
});

describe('Security Hardening: JWT_SECRET Validation', () => {
  it('throws when JWT_SECRET is missing, empty, or whitespace-only', () => {
    expect(() => validateJwtSecret(undefined)).toThrow(/required/i);
    expect(() => validateJwtSecret('')).toThrow(/required/i);
    expect(() => validateJwtSecret('   ')).toThrow(/required/i);
  });

  it('throws when JWT_SECRET is shorter than 32 characters', () => {
    expect(() => validateJwtSecret('short-secret-under-32-chars')).toThrow(
      /at least 32 characters/i
    );
  });

  it('throws when JWT_SECRET uses the .env.example placeholder or known weak values', () => {
    expect(() =>
      validateJwtSecret('replace-with-a-random-secret-at-least-32-chars')
    ).toThrow(/placeholder/i);
    expect(() => validateJwtSecret('changeme')).toThrow(/placeholder/i);
    expect(() => validateJwtSecret('secret')).toThrow(/placeholder/i);
    expect(() => validateJwtSecret('jwt_secret')).toThrow(/placeholder/i);
  });

  it('accepts and returns a strong secret of at least 32 characters', () => {
    const strongSecret = 'b7f2c9a1e4d6830f5a2b9c8d1e7f4a6c9b0d3e5f';
    expect(validateJwtSecret(strongSecret)).toBe(strongSecret);
  });
});

describe('Security Hardening: Security Headers & CORS Allowlist', () => {
  const originalCorsOrigin = process.env.CORS_ORIGIN;

  afterEach(() => {
    if (originalCorsOrigin === undefined) {
      delete process.env.CORS_ORIGIN;
    } else {
      process.env.CORS_ORIGIN = originalCorsOrigin;
    }
  });

  it('includes security headers from helmet and omits x-powered-by', async () => {
    const app = createApp();
    const res = await request(app).get('/health');

    expect(res.status).toBe(200);
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['x-powered-by']).toBeUndefined();
    expect(res.headers['referrer-policy']).toBeDefined();
    expect(res.headers['x-frame-options'] ?? res.headers['content-security-policy']).toBeDefined();
  });

  it('allows requests from the default allowed origin and blocks untrusted origins', async () => {
    delete process.env.CORS_ORIGIN;
    const app = createApp();

    const allowedRes = await request(app)
      .get('/health')
      .set('Origin', 'http://localhost:5173');

    expect(allowedRes.status).toBe(200);
    expect(allowedRes.headers['access-control-allow-origin']).toBe('http://localhost:5173');

    const blockedRes = await request(app)
      .get('/health')
      .set('Origin', 'https://evil.example.com');

    expect(blockedRes.status).toBe(200);
    expect(blockedRes.headers['access-control-allow-origin']).toBeUndefined();
  });

  it('supports comma-separated origins in CORS_ORIGIN', async () => {
    process.env.CORS_ORIGIN = 'http://localhost:5173, https://bookloop.example.edu';
    const app = createApp();

    const allowedRes = await request(app)
      .get('/health')
      .set('Origin', 'https://bookloop.example.edu');

    expect(allowedRes.status).toBe(200);
    expect(allowedRes.headers['access-control-allow-origin']).toBe('https://bookloop.example.edu');

    const blockedRes = await request(app)
      .get('/health')
      .set('Origin', 'https://evil.example.com');

    expect(blockedRes.status).toBe(200);
    expect(blockedRes.headers['access-control-allow-origin']).toBeUndefined();
  });
});

describe('Security Hardening: Input Bounds & Request Body Size Limit', () => {
  const testEmail = 'bounds-check@example.com';

  afterEach(async () => {
    await prisma.listing.deleteMany({
      where: { owner: { email: testEmail } },
    });
    await prisma.user.deleteMany({
      where: { email: testEmail },
    });
  });

  it('rejects POST /api/listings when price exceeds 100,000,000 with HTTP 400', async () => {
    const app = createApp();

    const registerRes = await request(app).post('/api/auth/register').send({
      email: testEmail,
      password: 'password123',
      displayName: 'Bounds Tester',
    });
    expect(registerRes.status).toBe(201);
    const token = registerRes.body.token as string;

    const res = await request(app)
      .post('/api/listings')
      .set('Authorization', `Bearer ${token}`)
      .send({
        title: 'Minna no Nihongo I',
        courseCode: 'JPD113',
        price: 9999999999,
        condition: 'GOOD',
        bookType: 'ORIGINAL',
        contactInfo: 'Zalo: 0905123456',
      });

    expect(res.status).toBe(400);
    expect(typeof res.body.error).toBe('string');
    expect(res.body.error).toMatch(/price/i);
  });

  it('rejects GET /api/listings with oversized page or q query params with HTTP 400', async () => {
    const app = createApp();

    const pageRes = await request(app).get('/api/listings?page=9999999999');
    expect(pageRes.status).toBe(400);
    expect(typeof pageRes.body.error).toBe('string');
    expect(pageRes.body.error).toMatch(/page/i);

    const longQuery = 'a'.repeat(121);
    const qRes = await request(app).get(`/api/listings?q=${longQuery}`);
    expect(qRes.status).toBe(400);
    expect(typeof qRes.body.error).toBe('string');
    expect(qRes.body.error).toMatch(/q/i);
  });

  it('rejects oversized JSON request bodies (> 16kb) with HTTP 413', async () => {
    const app = createApp();
    const oversizedPayload = {
      email: 'user@example.com',
      password: 'a'.repeat(20 * 1024),
    };

    const res = await request(app)
      .post('/api/auth/login')
      .send(oversizedPayload);

    expect(res.status).toBe(413);
    expect(res.body).toEqual({ error: 'Request body too large' });
  });
});
