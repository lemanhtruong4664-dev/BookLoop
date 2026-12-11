import path from 'node:path';
import dotenv from 'dotenv';

// Load root .env first, then allow server/.env as fallback
dotenv.config({ path: path.resolve(__dirname, '../../.env') });
dotenv.config({ path: path.resolve(__dirname, '../.env') });

const MIN_JWT_SECRET_LENGTH = 32;
const DEFAULT_PORT = 3000;
const DEFAULT_CORS_ORIGINS = ['http://localhost:5173'];

const INSECURE_JWT_SECRETS = new Set([
  'replace-with-a-random-secret-at-least-32-chars',
  'changeme',
  'secret',
  'jwt_secret',
]);

export interface ValidatedEnv {
  port: number;
  databaseUrl: string;
  jwtSecret: string;
  corsOrigins: string[];
}

export function validateJwtSecret(secret?: string): string {
  const trimmed = secret?.trim();
  if (!trimmed) {
    throw new Error(
      'JWT_SECRET environment variable is required and cannot be empty'
    );
  }

  if (INSECURE_JWT_SECRETS.has(trimmed.toLowerCase())) {
    throw new Error(
      'JWT_SECRET uses an insecure placeholder value; set a strong random secret'
    );
  }

  if (trimmed.length < MIN_JWT_SECRET_LENGTH) {
    throw new Error(
      `JWT_SECRET must be at least ${MIN_JWT_SECRET_LENGTH} characters long`
    );
  }

  return trimmed;
}

export function parseAllowedOrigins(
  corsOrigin?: string,
  frontendUrl?: string
): string[] {
  const rawValues = [corsOrigin, frontendUrl].filter(
    (v): v is string => typeof v === 'string' && v.trim().length > 0
  );

  const origins = Array.from(
    new Set(
      rawValues
        .flatMap((value) => value.split(','))
        .map((origin) => origin.trim().replace(/\/+$/, ''))
        .filter((origin) => origin.length > 0)
    )
  );

  return origins.length > 0 ? origins : DEFAULT_CORS_ORIGINS;
}

export function validateEnv(env: NodeJS.ProcessEnv = process.env): ValidatedEnv {
  const isProduction = env.NODE_ENV === 'production';
  const errors: string[] = [];

  const databaseUrl = env.DATABASE_URL?.trim() ?? '';
  if (!databaseUrl) {
    errors.push('DATABASE_URL is required');
  }

  let jwtSecret = '';
  try {
    jwtSecret = validateJwtSecret(env.JWT_SECRET);
  } catch (err) {
    errors.push(err instanceof Error ? err.message : 'JWT_SECRET is invalid');
  }

  const rawCorsOrigin = env.CORS_ORIGIN?.trim() ?? '';
  const rawFrontendUrl = env.FRONTEND_URL?.trim() ?? '';
  if (isProduction && !rawCorsOrigin && !rawFrontendUrl) {
    errors.push('CORS_ORIGIN or FRONTEND_URL is required in production');
  }
  const corsOrigins = parseAllowedOrigins(env.CORS_ORIGIN, env.FRONTEND_URL);

  const rawPort = env.PORT?.trim() ?? '';
  let port = DEFAULT_PORT;
  if (!rawPort) {
    if (isProduction) {
      errors.push('PORT is required in production');
    }
  } else {
    const parsedPort = Number(rawPort);
    if (
      !Number.isInteger(parsedPort) ||
      parsedPort < 1 ||
      parsedPort > 65535
    ) {
      errors.push('PORT must be a valid integer between 1 and 65535');
    } else {
      port = parsedPort;
    }
  }

  if (errors.length > 0) {
    throw new Error(
      `Invalid environment configuration:\n- ${errors.join('\n- ')}`
    );
  }

  return {
    port,
    databaseUrl,
    jwtSecret,
    corsOrigins,
  };
}
