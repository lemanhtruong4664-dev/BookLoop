import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { app } from '../src/app';
import { prisma } from '../src/lib/prisma';
import { createListingAs, registerUser, type TestUser } from './helpers';
import { resetTestDb } from './setup';

describe('MVP Feedback: Latest Contact Pre-fill & Freshness Bump', () => {
  let seller: TestUser;
  let otherUser: TestUser;

  beforeEach(async () => {
    await resetTestDb();
    seller = await registerUser('seller@example.com', 'Seller Student');
    otherUser = await registerUser('other@example.com', 'Other Student');
  });

  it('GET /api/listings/latest-contact returns 401 unauthenticated, null for new user, and latest for returning user', async () => {
    const unauth = await request(app).get('/api/listings/latest-contact');
    expect(unauth.status).toBe(401);
    expect(unauth.body).toEqual({ error: 'Authentication required' });

    await createListingAs(otherUser, { contactInfo: 'Zalo: 0905000000' });
    const empty = await request(app)
      .get('/api/listings/latest-contact')
      .set('Authorization', `Bearer ${seller.token}`);
    expect(empty.status).toBe(200);
    expect(empty.body).toEqual({ contactInfo: null });

    const older = await createListingAs(seller, { contactInfo: 'Zalo: 0905111111' });
    const newer = await createListingAs(seller, { contactInfo: 'Zalo: 0905222222' });
    await prisma.listing.update({ where: { id: older.id }, data: { createdAt: new Date('2026-01-01T00:00:00.000Z') } });
    await prisma.listing.update({ where: { id: newer.id }, data: { createdAt: new Date('2026-01-02T00:00:00.000Z') } });

    const latest = await request(app)
      .get('/api/listings/latest-contact')
      .set('Authorization', `Bearer ${seller.token}`);
    expect(latest.status).toBe(200);
    expect(latest.body).toEqual({ contactInfo: 'Zalo: 0905222222' });
  });

  it('POST /api/listings/:id/bump enforces 401, 404, 403, 400 (SOLD) and refreshes updatedAt on 200', async () => {
    const listing = await createListingAs(seller);

    expect((await request(app).post(`/api/listings/${listing.id}/bump`)).status).toBe(401);
    expect(
      (await request(app).post('/api/listings/nonexistent-id/bump').set('Authorization', `Bearer ${seller.token}`)).status
    ).toBe(404);
    expect(
      (await request(app).post(`/api/listings/${listing.id}/bump`).set('Authorization', `Bearer ${otherUser.token}`)).status
    ).toBe(403);

    const staleDate = new Date(Date.now() - 20 * 24 * 60 * 60 * 1000);
    await prisma.listing.update({ where: { id: listing.id }, data: { updatedAt: staleDate } });

    const bumped = await request(app)
      .post(`/api/listings/${listing.id}/bump`)
      .set('Authorization', `Bearer ${seller.token}`);
    expect(bumped.status).toBe(200);
    expect(new Date(bumped.body.updatedAt).getTime()).toBeGreaterThan(staleDate.getTime());
    expect(bumped.body).toMatchObject({
      id: listing.id,
      title: listing.title,
      courseCode: listing.courseCode,
      price: listing.price,
      condition: listing.condition,
      bookType: listing.bookType,
      status: listing.status,
      contactInfo: listing.contactInfo,
      notes: listing.notes,
      ownerId: listing.ownerId,
      createdAt: listing.createdAt,
      sellerDisplayName: seller.displayName,
    });

    await prisma.listing.update({ where: { id: listing.id }, data: { status: 'SOLD' } });
    const sold = await request(app)
      .post(`/api/listings/${listing.id}/bump`)
      .set('Authorization', `Bearer ${seller.token}`);
    expect(sold.status).toBe(400);
    expect(sold.body).toEqual({ error: 'Only available listings can be bumped' });
  });

  it('POST /api/listings/:id/bump returns 404 for unknown id and 400 for invalid id param', async () => {
    const notFound = await request(app)
      .post('/api/listings/does-not-exist/bump')
      .set('Authorization', `Bearer ${seller.token}`);
    expect(notFound.status).toBe(404);
    expect(notFound.body).toEqual({ error: 'Listing not found' });

    const tooLongId = 'a'.repeat(121);
    const invalidLong = await request(app)
      .post(`/api/listings/${tooLongId}/bump`)
      .set('Authorization', `Bearer ${seller.token}`);
    expect(invalidLong.status).toBe(400);
    expect(invalidLong.body.error).toBeDefined();

    const whitespaceId = await request(app)
      .post('/api/listings/%20%20/bump')
      .set('Authorization', `Bearer ${seller.token}`);
    expect(whitespaceId.status).toBe(400);
    expect(whitespaceId.body.error).toBeDefined();
  });
});
