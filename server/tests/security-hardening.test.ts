import request from 'supertest';
import { afterEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app';
import { validateJwtSecret } from '../src/env';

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
