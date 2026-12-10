import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { app } from '../src/app';
import { prisma } from '../src/lib/prisma';
import { resetTestDb } from './setup';

describe('US-03: Member Sign-up & Login (/api/auth)', () => {
  beforeEach(async () => {
    await resetTestDb();
  });

  it('registers a valid member, trims/lowercases email, hashes password, and never returns passwordHash', async () => {
    const res = await request(app).post('/api/auth/register').send({
      email: '  Student.K19@Gmail.com  ',
      password: 'password123',
      displayName: '  Nguyen Van A  ',
    });

    expect(res.status).toBe(201);
    expect(res.body.token).toBeTruthy();
    expect(res.body.user).toEqual({
      id: expect.any(String),
      email: 'student.k19@gmail.com',
      displayName: 'Nguyen Van A',
    });
    expect(JSON.stringify(res.body)).not.toContain('passwordHash');
    expect(res.body.user).not.toHaveProperty('password');

    const stored = await prisma.user.findUnique({
      where: { id: res.body.user.id },
    });
    expect(stored).not.toBeNull();
    expect(stored!.email).toBe('student.k19@gmail.com');
    expect(stored!.passwordHash).not.toBe('password123');
    expect(stored!.passwordHash).toMatch(/^\$2[aby]\$10\$/);
  });

  it.each([
    {
      label: 'password shorter than 8 characters',
      body: { email: 'short@example.com', password: 'short', displayName: 'Student A' },
    },
    {
      label: 'invalid email format',
      body: { email: 'not-an-email', password: 'password123', displayName: 'Student A' },
    },
    {
      label: 'displayName shorter than 2 characters',
      body: { email: 'short-name@example.com', password: 'password123', displayName: 'A' },
    },
    {
      label: 'missing required fields',
      body: { email: 'missing@example.com' },
    },
  ])('rejects registration with 400 when $label and writes nothing to DB', async ({ body }) => {
    const res = await request(app).post('/api/auth/register').send(body);

    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: expect.any(String) });
    expect(res.body.error.length).toBeGreaterThan(0);
    expect(await prisma.user.count()).toBe(0);
  });

  it('rejects duplicate email registration case-insensitively with 409', async () => {
    const first = await request(app).post('/api/auth/register').send({
      email: 'seller@example.com',
      password: 'password123',
      displayName: 'First User',
    });
    expect(first.status).toBe(201);

    const dup = await request(app).post('/api/auth/register').send({
      email: '  Seller@Example.COM ',
      password: 'anotherpassword',
      displayName: 'Second User',
    });

    expect(dup.status).toBe(409);
    expect(dup.body).toEqual({ error: 'Email already registered' });
    expect(await prisma.user.count()).toBe(1);
  });

  it('logs in with valid credentials and returns a JWT accepted by protected routes', async () => {
    await request(app).post('/api/auth/register').send({
      email: 'buyer@example.com',
      password: 'password123',
      displayName: 'Buyer Student',
    });

    const loginRes = await request(app).post('/api/auth/login').send({
      email: '  BUYER@example.com ',
      password: 'password123',
    });

    expect(loginRes.status).toBe(200);
    expect(loginRes.body.token).toBeTruthy();
    expect(loginRes.body.user).toEqual({
      id: expect.any(String),
      email: 'buyer@example.com',
      displayName: 'Buyer Student',
    });
    expect(JSON.stringify(loginRes.body)).not.toContain('passwordHash');

    const mineRes = await request(app)
      .get('/api/listings/mine')
      .set('Authorization', `Bearer ${loginRes.body.token}`);
    expect(mineRes.status).toBe(200);
    expect(mineRes.body).toEqual([]);
  });

  it('rejects login with 401 for wrong password or unknown email', async () => {
    await request(app).post('/api/auth/register').send({
      email: 'member@example.com',
      password: 'password123',
      displayName: 'Member Student',
    });

    const wrongPw = await request(app).post('/api/auth/login').send({
      email: 'member@example.com',
      password: 'wrongpassword',
    });
    expect(wrongPw.status).toBe(401);
    expect(wrongPw.body).toEqual({ error: 'Invalid email or password' });

    const unknownEmail = await request(app).post('/api/auth/login').send({
      email: 'nobody@example.com',
      password: 'password123',
    });
    expect(unknownEmail.status).toBe(401);
    expect(unknownEmail.body).toEqual({ error: 'Invalid email or password' });
  });
});
