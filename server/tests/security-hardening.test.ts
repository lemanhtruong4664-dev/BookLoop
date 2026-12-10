import request from 'supertest';
import { afterEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app';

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
