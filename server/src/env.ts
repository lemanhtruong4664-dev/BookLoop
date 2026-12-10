import path from 'node:path';
import dotenv from 'dotenv';

// Load root .env first, then allow server/.env as fallback
dotenv.config({ path: path.resolve(__dirname, '../../.env') });
dotenv.config({ path: path.resolve(__dirname, '../.env') });

const MIN_JWT_SECRET_LENGTH = 32;

const INSECURE_JWT_SECRETS = new Set([
  'replace-with-a-random-secret-at-least-32-chars',
  'changeme',
  'secret',
  'jwt_secret',
]);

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
