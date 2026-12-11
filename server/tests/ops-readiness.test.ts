import { Writable } from 'node:stream';
import request from 'supertest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app';
import { validateEnv } from '../src/env';
import { createLogger } from '../src/lib/logger';
import { prisma } from '../src/lib/prisma';

const STRONG_SECRET = 'b7f2c9a1e4d6830f5a2b9c8d1e7f4a6c9b0d3e5f';

function createMemoryLogStream() {
  const lines: string[] = [];
  const stream = new Writable({
    write(chunk, _encoding, callback) {
      lines.push(chunk.toString('utf8'));
      callback();
    },
  });
  return {
    stream,
    getRecords(): Array<Record<string, unknown>> {
      return lines
        .join('')
        .trim()
        .split('\n')
        .filter(Boolean)
        .map((line) => JSON.parse(line) as Record<string, unknown>);
    },
  };
}

describe('Ops Readiness: Fail-Fast Environment Validation', () => {
  it('lists all missing required variables in production mode', () => {
    expect(() =>
      validateEnv({
        NODE_ENV: 'production',
      })
    ).toThrow(/DATABASE_URL[\s\S]*JWT_SECRET[\s\S]*CORS_ORIGIN or FRONTEND_URL[\s\S]*PORT/);
  });

  it('rejects invalid PORT values', () => {
    expect(() =>
      validateEnv({
        NODE_ENV: 'production',
        DATABASE_URL: 'postgresql://user:pass@host/bookloop',
        JWT_SECRET: STRONG_SECRET,
        FRONTEND_URL: 'https://bookloop.vercel.app',
        PORT: 'not-a-port',
      })
    ).toThrow(/PORT/);
  });

  it('accepts valid production config using FRONTEND_URL and trims trailing slashes', () => {
    const config = validateEnv({
      NODE_ENV: 'production',
      DATABASE_URL: 'postgresql://user:pass@host/bookloop',
      JWT_SECRET: STRONG_SECRET,
      FRONTEND_URL: 'https://bookloop.vercel.app/',
      PORT: '10000',
    });

    expect(config.port).toBe(10000);
    expect(config.corsOrigins).toEqual(['https://bookloop.vercel.app']);
  });

  it('defaults PORT to 3000 and CORS origin to localhost:5173 outside production', () => {
    const config = validateEnv({
      NODE_ENV: 'development',
      DATABASE_URL: 'file:./dev.db',
      JWT_SECRET: STRONG_SECRET,
    });

    expect(config.port).toBe(3000);
    expect(config.corsOrigins).toEqual(['http://localhost:5173']);
  });
});

describe('Ops Readiness: CORS with FRONTEND_URL', () => {
  const originalCorsOrigin = process.env.CORS_ORIGIN;
  const originalFrontendUrl = process.env.FRONTEND_URL;

  afterEach(() => {
    if (originalCorsOrigin === undefined) {
      delete process.env.CORS_ORIGIN;
    } else {
      process.env.CORS_ORIGIN = originalCorsOrigin;
    }

    if (originalFrontendUrl === undefined) {
      delete process.env.FRONTEND_URL;
    } else {
      process.env.FRONTEND_URL = originalFrontendUrl;
    }
  });

  it('allows FRONTEND_URL origin and exposes X-Request-Id', async () => {
    delete process.env.CORS_ORIGIN;
    process.env.FRONTEND_URL = 'https://bookloop.vercel.app/';

    const app = createApp();
    const res = await request(app)
      .get('/health')
      .set('Origin', 'https://bookloop.vercel.app');

    expect(res.status).toBe(200);
    expect(res.headers['access-control-allow-origin']).toBe(
      'https://bookloop.vercel.app'
    );
    expect(res.headers['access-control-expose-headers']).toContain('X-Request-Id');
  });
});

describe('Ops Readiness: Structured JSON Logging & Safe 500 Handler', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('logs 1 JSON line per request with method, path, status, duration, requestId and redacts sensitive headers', async () => {
    const capture = createMemoryLogStream();
    const testLogger = createLogger(capture.stream);
    const app = createApp({ logger: testLogger });

    const res = await request(app)
      .get('/health')
      .set('X-Request-Id', 'req-test-123')
      .set('Authorization', 'Bearer super-secret-jwt-token')
      .set('Cookie', 'session=super-secret-cookie');

    expect(res.status).toBe(200);
    expect(res.headers['x-request-id']).toBe('req-test-123');

    const records = capture.getRecords();
    const httpRecord = records.find((rec) => rec.path === '/health');
    expect(httpRecord).toBeDefined();
    expect(httpRecord?.method).toBe('GET');
    expect(httpRecord?.path).toBe('/health');
    expect(httpRecord?.status).toBe(200);
    expect(typeof httpRecord?.duration).toBe('number');
    expect(httpRecord?.requestId).toBe('req-test-123');

    const serialized = JSON.stringify(records);
    expect(serialized).not.toContain('super-secret-jwt-token');
    expect(serialized).not.toContain('super-secret-cookie');
  });

  it('logs full error + stack on server only and returns 500 with requestId to client', async () => {
    const capture = createMemoryLogStream();
    const testLogger = createLogger(capture.stream);
    const app = createApp({ logger: testLogger });

    vi.spyOn(prisma.listing, 'findMany').mockRejectedValueOnce(
      new Error('Sensitive DB failure details')
    );

    const res = await request(app)
      .get('/api/listings')
      .set('X-Request-Id', 'req-err-500');

    expect(res.status).toBe(500);
    expect(res.headers['x-request-id']).toBe('req-err-500');
    expect(res.body).toEqual({
      error: 'Internal error',
      requestId: 'req-err-500',
    });
    expect(JSON.stringify(res.body)).not.toContain('Sensitive DB failure details');

    const records = capture.getRecords();
    const errRecord = records.find(
      (rec) => rec.msg === 'Unhandled server error'
    );
    expect(errRecord).toBeDefined();
    expect(errRecord?.requestId).toBe('req-err-500');
    const errObj = errRecord?.err as { message?: string; stack?: string } | undefined;
    expect(errObj?.message).toBe('Sensitive DB failure details');
    expect(typeof errObj?.stack).toBe('string');
  });
});
