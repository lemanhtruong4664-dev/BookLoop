import { Router } from 'express';
import type { ZodError } from 'zod';
import {
  loginInputSchema,
  registerInputSchema,
} from '../schemas/auth.schema';
import {
  DuplicateEmailError,
  getUserFromToken,
  InvalidCredentialsError,
  loginUser,
  registerUser,
} from '../services/auth.service';

export const authRouter = Router();

function formatZodError(error: ZodError): string {
  return error.issues
    .map((issue) => {
      const path = issue.path.join('.');
      return path ? `${path}: ${issue.message}` : issue.message;
    })
    .join('; ');
}

function extractBearerToken(authorizationHeader: string | undefined): string | null {
  if (!authorizationHeader) {
    return null;
  }
  const match = /^Bearer\s+(\S+)$/i.exec(authorizationHeader.trim());
  return match ? match[1] : null;
}

// POST /api/auth/register
authRouter.post('/register', async (req, res, next) => {
  try {
    const parsedBody = registerInputSchema.safeParse(req.body);
    if (!parsedBody.success) {
      res.status(400).json({ error: formatZodError(parsedBody.error) });
      return;
    }

    const result = await registerUser(parsedBody.data);
    res.status(201).json(result);
  } catch (err) {
    if (err instanceof DuplicateEmailError) {
      res.status(409).json({ error: 'Email already registered' });
      return;
    }
    next(err);
  }
});

// POST /api/auth/login
authRouter.post('/login', async (req, res, next) => {
  try {
    const parsedBody = loginInputSchema.safeParse(req.body);
    if (!parsedBody.success) {
      res.status(400).json({ error: formatZodError(parsedBody.error) });
      return;
    }

    const result = await loginUser(parsedBody.data);
    res.status(200).json(result);
  } catch (err) {
    if (err instanceof InvalidCredentialsError) {
      res.status(401).json({ error: 'Invalid email or password' });
      return;
    }
    next(err);
  }
});

// GET /api/auth/me
authRouter.get('/me', async (req, res, next) => {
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

    res.status(200).json({ user });
  } catch (err) {
    next(err);
  }
});

// POST /api/auth/logout
authRouter.post('/logout', (_req, res) => {
  res.status(200).json({ message: 'Logged out' });
});
