import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { app } from '../src/app';
import { prisma } from '../src/lib/prisma';
import { createListingAs, registerUser, type TestUser } from './helpers';
import { resetTestDb } from './setup';

describe('US-05: Seller Listing Lifecycle (My Listings & Status Transitions)', () => {
  let seller: TestUser;
  let otherUser: TestUser;

  beforeEach(async () => {
    await resetTestDb();
    seller = await registerUser('seller@example.com', 'Seller Student');
    otherUser = await registerUser('other@example.com', 'Other Student');
  });

  it('rejects unauthenticated GET /api/listings/mine with 401', async () => {
    const res = await request(app).get('/api/listings/mine');

    expect(res.status).toBe(401);
    expect(res.body).toEqual({ error: 'Authentication required' });
  });

  it('returns only the authenticated owner listings (AVAILABLE + SOLD) ordered by updatedAt DESC', async () => {
    const oldest = await createListingAs(seller, {
      title: 'Oldest Available Book',
      courseCode: 'JPD113',
    });
    const middleSold = await createListingAs(seller, {
      title: 'Middle Sold Book',
      courseCode: 'MAE101',
    });
    const newest = await createListingAs(seller, {
      title: 'Newest Available Book',
      courseCode: 'PRO192',
    });
    await createListingAs(otherUser, {
      title: 'Other User Book',
      courseCode: 'MAD101',
    });

    const t1 = new Date('2026-01-01T00:00:00.000Z');
    const t2 = new Date('2026-01-02T00:00:00.000Z');
    const t3 = new Date('2026-01-03T00:00:00.000Z');

    await prisma.listing.update({
      where: { id: oldest.id },
      data: { updatedAt: t1 },
    });
    await prisma.listing.update({
      where: { id: middleSold.id },
      data: { status: 'SOLD', updatedAt: t2 },
    });
    await prisma.listing.update({
      where: { id: newest.id },
      data: { updatedAt: t3 },
    });

    const res = await request(app)
      .get('/api/listings/mine')
      .set('Authorization', `Bearer ${seller.token}`);

    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(3);
    expect(res.body.map((item: { id: string }) => item.id)).toEqual([
      newest.id,
      middleSold.id,
      oldest.id,
    ]);
    expect(res.body.map((item: { status: string }) => item.status)).toEqual([
      'AVAILABLE',
      'SOLD',
      'AVAILABLE',
    ]);
    expect(
      res.body.every((item: { ownerId: string }) => item.ownerId === seller.id)
    ).toBe(true);
  });

  it('marks an AVAILABLE listing as SOLD, refreshes updatedAt, hides it from public feed, and masks contactInfo for non-owners', async () => {
    const created = await createListingAs(seller, {
      contactInfo: 'Zalo: 0905333444',
    });
    const staleDate = new Date(Date.now() - 20 * 24 * 60 * 60 * 1000);
    await prisma.listing.update({
      where: { id: created.id },
      data: { updatedAt: staleDate },
    });

    const patchRes = await request(app)
      .patch(`/api/listings/${created.id}/status`)
      .set('Authorization', `Bearer ${seller.token}`)
      .send({ status: 'SOLD' });

    expect(patchRes.status).toBe(200);
    expect(patchRes.body.status).toBe('SOLD');
    expect(new Date(patchRes.body.updatedAt).getTime()).toBeGreaterThan(
      staleDate.getTime()
    );

    const feedRes = await request(app).get('/api/listings');
    expect(feedRes.status).toBe(200);
    expect(feedRes.body.items).toHaveLength(0);

    const detailRes = await request(app)
      .get(`/api/listings/${created.id}`)
      .set('Authorization', `Bearer ${otherUser.token}`);
    expect(detailRes.status).toBe(200);
    expect(detailRes.body.status).toBe('SOLD');
    expect(detailRes.body.contactInfo).toBeNull();
  });

  it('reopens a SOLD listing as AVAILABLE, refreshes updatedAt, and restores it to the public feed', async () => {
    const created = await createListingAs(seller);
    const oldDate = new Date(Date.now() - 15 * 24 * 60 * 60 * 1000);
    await prisma.listing.update({
      where: { id: created.id },
      data: { status: 'SOLD', updatedAt: oldDate },
    });

    const beforeFeed = await request(app).get('/api/listings');
    expect(beforeFeed.body.items).toHaveLength(0);

    const reopenRes = await request(app)
      .patch(`/api/listings/${created.id}/status`)
      .set('Authorization', `Bearer ${seller.token}`)
      .send({ status: 'AVAILABLE' });

    expect(reopenRes.status).toBe(200);
    expect(reopenRes.body.status).toBe('AVAILABLE');
    expect(new Date(reopenRes.body.updatedAt).getTime()).toBeGreaterThan(
      oldDate.getTime()
    );

    const afterFeed = await request(app).get('/api/listings');
    expect(afterFeed.status).toBe(200);
    expect(afterFeed.body.items).toHaveLength(1);
    expect(afterFeed.body.items[0].id).toBe(created.id);
  });

  it.each([
    { label: 'invalid status enum', body: { status: 'DELETED' } },
    { label: 'missing status field', body: {} },
    {
      label: 'unexpected extra field (strict schema)',
      body: { status: 'SOLD', extra: true },
    },
  ])('rejects invalid PATCH /api/listings/:id/status ($label) with 400 and keeps status unchanged', async ({ body }) => {
    const created = await createListingAs(seller);

    const res = await request(app)
      .patch(`/api/listings/${created.id}/status`)
      .set('Authorization', `Bearer ${seller.token}`)
      .send(body);

    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: expect.any(String) });

    const stored = await prisma.listing.findUnique({ where: { id: created.id } });
    expect(stored?.status).toBe('AVAILABLE');
  });
});
