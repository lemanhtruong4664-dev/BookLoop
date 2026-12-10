import type { NextFunction, Request, Response } from 'express';
import { getUserFromToken, type PublicUser } from '../services/auth.service';

declare global {
  namespace Express {
    interface Request {
      user?: PublicUser;
    }
  }
}

export function extractBearerToken(
  authorizationHeader: string | undefined
): string | null {
  if (!authorizationHeader) {
    return null;
  }
  const match = /^Bearer\s+(\S+)$/i.exec(authorizationHeader.trim());
  return match ? match[1] : null;
}

export async function requireAuth(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const token = extractBearerToken(req.headers.authorization);
    if (!token) {
      res.status(401).json({ error: 'Authentication required' });
      return;
    }

    const user = await getUserFromToken(token);
    if (!user) {
      res.status(401).json({ error: 'Authentication required' });
      return;
    }

    req.user = user;
    next();
  } catch (err) {
    next(err);
  }
}

export async function optionalAuth(
  req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const token = extractBearerToken(req.headers.authorization);
    if (!token) {
      next();
      return;
    }

    const user = await getUserFromToken(token);
    if (user) {
      req.user = user;
    }

    next();
  } catch (err) {
    next(err);
  }
}
