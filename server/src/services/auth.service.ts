import { Prisma } from '@prisma/client';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { prisma } from '../lib/prisma';
import type { LoginInput, RegisterInput } from '../schemas/auth.schema';

const SALT_ROUNDS = 10;
const JWT_EXPIRES_IN = '7d';

const PUBLIC_USER_SELECT = {
  id: true,
  email: true,
  displayName: true,
} as const;

export interface PublicUser {
  id: string;
  email: string;
  displayName: string;
}

export interface AuthResult {
  token: string;
  user: PublicUser;
}

export class DuplicateEmailError extends Error {
  constructor() {
    super('Email already registered');
    this.name = 'DuplicateEmailError';
  }
}

export class InvalidCredentialsError extends Error {
  constructor() {
    super('Invalid email or password');
    this.name = 'InvalidCredentialsError';
  }
}

function getJwtSecret(): string {
  const secret = process.env.JWT_SECRET?.trim();
  if (!secret) {
    throw new Error('JWT_SECRET environment variable is required');
  }
  return secret;
}

function signAuthToken(userId: string): string {
  return jwt.sign({ sub: userId }, getJwtSecret(), {
    algorithm: 'HS256',
    expiresIn: JWT_EXPIRES_IN,
  });
}

export async function registerUser(input: RegisterInput): Promise<AuthResult> {
  // Fail fast before creating DB records if JWT_SECRET is misconfigured
  getJwtSecret();

  const existing = await prisma.user.findUnique({
    where: { email: input.email },
    select: { id: true },
  });

  if (existing) {
    throw new DuplicateEmailError();
  }

  const passwordHash = await bcrypt.hash(input.password, SALT_ROUNDS);

  try {
    const user = await prisma.user.create({
      data: {
        email: input.email,
        passwordHash,
        displayName: input.displayName,
      },
      select: PUBLIC_USER_SELECT,
    });

    const token = signAuthToken(user.id);
    return { token, user };
  } catch (err) {
    if (
      err instanceof Prisma.PrismaClientKnownRequestError &&
      err.code === 'P2002'
    ) {
      throw new DuplicateEmailError();
    }
    throw err;
  }
}

export async function loginUser(input: LoginInput): Promise<AuthResult> {
  // Fail fast if JWT_SECRET is misconfigured
  getJwtSecret();

  const record = await prisma.user.findUnique({
    where: { email: input.email },
    select: {
      id: true,
      email: true,
      displayName: true,
      passwordHash: true,
    },
  });

  if (!record) {
    throw new InvalidCredentialsError();
  }

  const isPasswordValid = await bcrypt.compare(
    input.password,
    record.passwordHash
  );

  if (!isPasswordValid) {
    throw new InvalidCredentialsError();
  }

  const user: PublicUser = {
    id: record.id,
    email: record.email,
    displayName: record.displayName,
  };

  const token = signAuthToken(user.id);
  return { token, user };
}

export async function getUserFromToken(
  token: string
): Promise<PublicUser | null> {
  const secret = getJwtSecret();

  let decoded: string | jwt.JwtPayload;
  try {
    decoded = jwt.verify(token, secret, { algorithms: ['HS256'] });
  } catch (err) {
    if (err instanceof jwt.JsonWebTokenError) {
      return null;
    }
    throw err;
  }

  if (
    typeof decoded !== 'object' ||
    decoded === null ||
    typeof decoded.sub !== 'string' ||
    decoded.sub.trim() === ''
  ) {
    return null;
  }

  return prisma.user.findUnique({
    where: { id: decoded.sub },
    select: PUBLIC_USER_SELECT,
  });
}
