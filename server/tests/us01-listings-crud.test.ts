import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { app } from '../src/app';
import { prisma } from '../src/lib/prisma';
import {
  createListingAs,
  registerUser,
  VALID_LISTING,
  type TestUser,
} from './helpers';
import { resetTestDb } from './setup';

describe('US-01 & US-02: Listings CRUD and Validation (/api/listings)', () => {
  let seller: TestUser;

  beforeEach(async () => {
    await resetTestDb();
    seller = await registerUser('seller@example.com', 'Seller Student');
  });

  it('creates a listing with normalized courseCode, AVAILABLE status, and ownerId (201)', async () => {
    const res = await request(app)
      .post('/api/listings')
      .set('Authorization', `Bearer ${seller.token}`)
      .send({
        ...VALID_LISTING,
        courseCode: ' jpd-113 ',
        price: 0,
      });

    expect(res.status).toBe(201);
    expect(res.body.id).toBeTruthy();
    expect(res.body.courseCode).toBe('JPD113');
    expect(res.body.price).toBe(0);
    expect(res.body.status).toBe('AVAILABLE');
    expect(res.body.ownerId).toBe(seller.id);

    expect(await prisma.listing.count()).toBe(1);
  });

  it.each([
    {
      label: 'missing title',
      overrides: { title: '' },
    },
    {
      label: 'negative price (-1)',
      overrides: { price: -1 },
    },
    {
      label: 'non-integer price (1.5)',
      overrides: { price: 1.5 },
    },
    {
      label: 'invalid condition',
      overrides: { condition: 'MINT' },
    },
    {
      label: 'invalid bookType',
      overrides: { bookType: 'EBOOK' },
    },
    {
      label: 'notes exceeding 300 characters',
      overrides: { notes: 'a'.repeat(301) },
    },
    {
      label: 'invalid courseCode ("BOOK1")',
      overrides: { courseCode: 'BOOK1' },
    },
    {
      label: 'numeric-only courseCode ("12345")',
      overrides: { courseCode: '12345' },
    },
  ])('rejects invalid POST /api/listings ($label) with 400 and writes nothing', async ({ overrides }) => {
    const res = await request(app)
      .post('/api/listings')
      .set('Authorization', `Bearer ${seller.token}`)
      .send({ ...VALID_LISTING, ...overrides });

    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: expect.any(String) });
    expect(res.body.error.length).toBeGreaterThan(0);
    expect(await prisma.listing.count()).toBe(0);
  });

  it('updates an existing listing via PUT, normalizes courseCode, and refreshes updatedAt (200)', async () => {
    const created = await createListingAs(seller);
    const pastDate = new Date(Date.now() - 60_000);
    await prisma.listing.update({
      where: { id: created.id },
      data: { updatedAt: pastDate },
    });

    const res = await request(app)
      .put(`/api/listings/${created.id}`)
      .set('Authorization', `Bearer ${seller.token}`)
      .send({
        title: 'Minna no Nihongo II',
        courseCode: '  jpd 123 ',
        price: 85000,
        condition: 'LIKE_NEW',
        bookType: 'PHOTOCOPY',
        contactInfo: 'Zalo: 0905000111',
        notes: 'Pickup at Alpha building',
      });

    expect(res.status).toBe(200);
    expect(res.body.title).toBe('Minna no Nihongo II');
    expect(res.body.courseCode).toBe('JPD123');
    expect(res.body.price).toBe(85000);
    expect(res.body.condition).toBe('LIKE_NEW');
    expect(res.body.bookType).toBe('PHOTOCOPY');
    expect(res.body.notes).toBe('Pickup at Alpha building');
    expect(new Date(res.body.updatedAt).getTime()).toBeGreaterThan(
      pastDate.getTime()
    );
  });

  it('rejects invalid PUT /api/listings/:id with 400 and leaves the DB row unchanged', async () => {
    const created = await createListingAs(seller);

    const res = await request(app)
      .put(`/api/listings/${created.id}`)
      .set('Authorization', `Bearer ${seller.token}`)
      .send({ ...VALID_LISTING, price: -500 });

    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: expect.any(String) });

    const stored = await prisma.listing.findUnique({ where: { id: created.id } });
    expect(stored?.title).toBe(VALID_LISTING.title);
    expect(stored?.price).toBe(VALID_LISTING.price);
  });

  it('permanently deletes an owned listing (204) and returns 404 on subsequent GET', async () => {
    const created = await createListingAs(seller);

    const delRes = await request(app)
      .delete(`/api/listings/${created.id}`)
      .set('Authorization', `Bearer ${seller.token}`);
    expect(delRes.status).toBe(204);

    const getRes = await request(app).get(`/api/listings/${created.id}`);
    expect(getRes.status).toBe(404);
    expect(getRes.body).toEqual({ error: 'Listing not found' });
    expect(await prisma.listing.count()).toBe(0);
  });

  it('returns 404 on PUT, PATCH /status, and DELETE for a non-existent listing id', async () => {
    const missingId = 'non-existent-listing-id';

    const putRes = await request(app)
      .put(`/api/listings/${missingId}`)
      .set('Authorization', `Bearer ${seller.token}`)
      .send(VALID_LISTING);
    expect(putRes.status).toBe(404);
    expect(putRes.body).toEqual({ error: 'Listing not found' });

    const patchRes = await request(app)
      .patch(`/api/listings/${missingId}/status`)
      .set('Authorization', `Bearer ${seller.token}`)
      .send({ status: 'SOLD' });
    expect(patchRes.status).toBe(404);
    expect(patchRes.body).toEqual({ error: 'Listing not found' });

    const delRes = await request(app)
      .delete(`/api/listings/${missingId}`)
      .set('Authorization', `Bearer ${seller.token}`);
    expect(delRes.status).toBe(404);
    expect(delRes.body).toEqual({ error: 'Listing not found' });
  });

  it.each([
    { label: 'invalid sort value', query: 'sort=bogus' },
    { label: 'limit exceeding max (51)', query: 'limit=51' },
    { label: 'unknown query parameter', query: 'foo=bar' },
    { label: 'negative maxPrice', query: 'maxPrice=-10' },
  ])('rejects invalid GET /api/listings query ($label) with 400', async ({ query }) => {
    const res = await request(app).get(`/api/listings?${query}`);

    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: expect.any(String) });
    expect(res.body.error.length).toBeGreaterThan(0);
  });
});
