import request from 'supertest';
import { expect } from 'vitest';
import { app } from '../src/app';

export interface TestUser {
  token: string;
  id: string;
  email: string;
  displayName: string;
}

export interface ListingPayload {
  title: string;
  courseCode: string;
  price: number;
  condition: 'LIKE_NEW' | 'GOOD' | 'FAIR';
  bookType: 'ORIGINAL' | 'PHOTOCOPY';
  contactInfo: string;
  notes?: string | null;
}

export const VALID_LISTING: ListingPayload = {
  title: 'Minna no Nihongo I',
  courseCode: 'JPD113',
  price: 75000,
  condition: 'GOOD',
  bookType: 'ORIGINAL',
  contactInfo: 'Zalo: 0905123456',
  notes: 'Meet at FPTU Da Nang library',
};

export async function registerUser(
  email: string,
  displayName: string,
  password = 'password123'
): Promise<TestUser> {
  const res = await request(app).post('/api/auth/register').send({
    email,
    password,
    displayName,
  });

  expect(res.status).toBe(201);
  expect(res.body.token).toBeTruthy();

  return {
    token: res.body.token as string,
    id: res.body.user.id as string,
    email: res.body.user.email as string,
    displayName: res.body.user.displayName as string,
  };
}

export async function createListingAs(
  user: TestUser,
  overrides: Partial<ListingPayload> = {}
) {
  const res = await request(app)
    .post('/api/listings')
    .set('Authorization', `Bearer ${user.token}`)
    .send({ ...VALID_LISTING, ...overrides });

  expect(res.status).toBe(201);
  return res.body;
}
