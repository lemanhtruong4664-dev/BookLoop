import crypto from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';
import pino, { type DestinationStream, type Logger } from 'pino';
import pinoHttp from 'pino-http';

const SAFE_REQUEST_ID_PATTERN = /^[a-zA-Z0-9._-]{1,128}$/;

export function resolveRequestId(req: IncomingMessage): string {
  const headerValue = req.headers['x-request-id'];
  const candidate = Array.isArray(headerValue) ? headerValue[0] : headerValue;
  if (candidate && SAFE_REQUEST_ID_PATTERN.test(candidate.trim())) {
    return candidate.trim();
  }
  return crypto.randomUUID();
}

export function createLogger(destination?: DestinationStream): Logger {
  const level =
    process.env.LOG_LEVEL ??
    (process.env.NODE_ENV === 'test' && !destination ? 'silent' : 'info');

  const options: pino.LoggerOptions = {
    level,
    redact: {
      paths: [
        'req.headers.authorization',
        'req.headers.cookie',
        'res.headers["set-cookie"]',
        '*.password',
        '*.passwordHash',
        '*.token',
      ],
      censor: '[REDACTED]',
    },
    serializers: {
      err: pino.stdSerializers.err,
    },
  };

  return destination ? pino(options, destination) : pino(options);
}

export const logger = createLogger();

export function createHttpLogger(customLogger: Logger = logger) {
  return pinoHttp({
    logger: customLogger,
    genReqId(req: IncomingMessage, res: ServerResponse) {
      const id = resolveRequestId(req);
      res.setHeader('X-Request-Id', id);
      return id;
    },
    customAttributeKeys: {
      responseTime: 'duration',
    },
    customProps(req: IncomingMessage, res: ServerResponse) {
      return {
        method: req.method,
        path: req.url,
        status: res.statusCode,
        requestId: String(req.id),
      };
    },
    customLogLevel(_req, res, err) {
      if (err || res.statusCode >= 500) {
        return 'error';
      }
      if (res.statusCode >= 400) {
        return 'warn';
      }
      return 'info';
    },
  });
}
