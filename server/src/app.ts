import express, { type NextFunction, type Request, type Response } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { rateLimit } from 'express-rate-limit';
import type { Logger } from 'pino';
import { parseAllowedOrigins } from './env';
import { createHttpLogger, logger as defaultLogger } from './lib/logger';
import { prisma } from './lib/prisma';
import { authRouter } from './routes/auth.routes';
import { listingsRouter } from './routes/listings.routes';

const DEFAULT_RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000;
const DEFAULT_API_RATE_LIMIT_MAX = 200;
const DEFAULT_AUTH_RATE_LIMIT_MAX = 10;

function parsePositiveInt(value: string | undefined, fallback: number): number {
  if (!value) {
    return fallback;
  }
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

export interface CreateAppOptions {
  logger?: Logger;
}

export function createApp(options: CreateAppOptions = {}) {
  const app = express();
  const appLogger = options.logger ?? defaultLogger;

  app.set('trust proxy', 1);

  const windowMs = parsePositiveInt(
    process.env.RATE_LIMIT_WINDOW_MS,
    DEFAULT_RATE_LIMIT_WINDOW_MS
  );
  const apiRateLimitMax = parsePositiveInt(
    process.env.API_RATE_LIMIT_MAX,
    DEFAULT_API_RATE_LIMIT_MAX
  );
  const authRateLimitMax = parsePositiveInt(
    process.env.AUTH_RATE_LIMIT_MAX,
    DEFAULT_AUTH_RATE_LIMIT_MAX
  );

  const apiRateLimiter = rateLimit({
    windowMs,
    limit: apiRateLimitMax,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Too many requests, please try again later' },
  });

  const authRateLimiter = rateLimit({
    windowMs,
    limit: authRateLimitMax,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Too many authentication attempts, please try again later' },
  });

  const allowedOrigins = parseAllowedOrigins(
    process.env.CORS_ORIGIN,
    process.env.FRONTEND_URL
  );

  app.use(createHttpLogger(appLogger));
  app.use(helmet());
  app.use(
    cors({
      origin: allowedOrigins,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization', 'X-Request-Id'],
      exposedHeaders: ['X-Request-Id'],
    })
  );
  app.use(express.json({ limit: '16kb' }));

  app.get('/health', async (req, res) => {
    try {
      await prisma.$queryRaw`SELECT 1`;
      res.status(200).json({ status: 'ok', db: 'ok' });
    } catch (err) {
      req.log.error({ err, requestId: String(req.id) }, 'Health check database query failed');
      res.status(503).json({ status: 'degraded', db: 'down' });
    }
  });

  app.use('/api', apiRateLimiter);
  app.use('/api/auth/login', authRateLimiter);
  app.use('/api/auth/register', authRateLimiter);
  app.use('/api/auth', authRouter);
  app.use('/api/listings', listingsRouter);

  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'Endpoint not found' });
  });

  app.use((err: unknown, req: Request, res: Response, _next: NextFunction) => {
    if (
      err &&
      typeof err === 'object' &&
      ((err as { type?: string }).type === 'entity.too.large' ||
        (err as { status?: number }).status === 413)
    ) {
      res.status(413).json({ error: 'Request body too large' });
      return;
    }

    if (
      err instanceof SyntaxError &&
      'status' in err &&
      (err as { status?: number }).status === 400
    ) {
      res.status(400).json({ error: 'Invalid JSON request body' });
      return;
    }

    const requestId = req.id ? String(req.id) : 'unknown';
    if (req.log) {
      req.log.error({ err, requestId }, 'Unhandled server error');
    } else {
      appLogger.error({ err, requestId }, 'Unhandled server error');
    }

    res.status(500).json({ error: 'Internal error', requestId });
  });

  return app;
}

export const app = createApp();
