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

describe('US-04: Contact Privacy & Ownership Enforcement', () => {
  let owner: TestUser;
  let otherUser: TestUser;

  beforeEach(async () => {
    await resetTestDb();
    owner = await registerUser('owner@example.com', 'Owner Student');
    otherUser = await registerUser('other@example.com', 'Other Student');
  });

  it('masks contactInfo (null) for Guests on GET /api/listings feed and exposes it to signed-in Members', async () => {
    const created = await createListingAs(owner, {
      contactInfo: 'Zalo: 0905111222',
    });

    const guestRes = await request(app).get('/api/listings');
    expect(guestRes.status).toBe(200);
    expect(guestRes.body.items).toHaveLength(1);
    expect(guestRes.body.items[0].id).toBe(created.id);
    expect(guestRes.body.items[0].contactInfo).toBeNull();

    const memberRes = await request(app)
      .get('/api/listings')
      .set('Authorization', `Bearer ${otherUser.token}`);
    expect(memberRes.status).toBe(200);
    expect(memberRes.body.items).toHaveLength(1);
    expect(memberRes.body.items[0].contactInfo).toBe('Zalo: 0905111222');
  });

  it('rejects unauthenticated and malformed-token PUT, PATCH /status, and DELETE with 401', async () => {
    const created = await createListingAs(owner);

    for (const authHeader of [undefined, 'Bearer invalid.jwt.token']) {
      const putReq = request(app)
        .put(`/api/listings/${created.id}`)
        .send({ ...VALID_LISTING, title: 'Hacked Title' });
      const patchReq = request(app)
        .patch(`/api/listings/${created.id}/status`)
        .send({ status: 'SOLD' });
      const delReq = request(app).delete(`/api/listings/${created.id}`);

      if (authHeader) {
        putReq.set('Authorization', authHeader);
        patchReq.set('Authorization', authHeader);
        delReq.set('Authorization', authHeader);
      }

      const [putRes, patchRes, delRes] = await Promise.all([
        putReq,
        patchReq,
        delReq,
      ]);

      expect(putRes.status).toBe(401);
      expect(putRes.body).toEqual({ error: 'Authentication required' });
      expect(patchRes.status).toBe(401);
      expect(patchRes.body).toEqual({ error: 'Authentication required' });
      expect(delRes.status).toBe(401);
      expect(delRes.body).toEqual({ error: 'Authentication required' });
    }

    const stored = await prisma.listing.findUnique({ where: { id: created.id } });
    expect(stored?.title).toBe(VALID_LISTING.title);
    expect(stored?.status).toBe('AVAILABLE');
  });

  it('rejects PUT /api/listings/:id by a non-owner with 403 and leaves the listing unchanged', async () => {
    const created = await createListingAs(owner);

    const res = await request(app)
      .put(`/api/listings/${created.id}`)
      .set('Authorization', `Bearer ${otherUser.token}`)
      .send({ ...VALID_LISTING, title: 'Unauthorized Edit', price: 1000 });

    expect(res.status).toBe(403);
    expect(res.body).toEqual({
      error: 'Forbidden: you do not own this listing',
    });

    const stored = await prisma.listing.findUnique({ where: { id: created.id } });
    expect(stored?.title).toBe(VALID_LISTING.title);
    expect(stored?.price).toBe(VALID_LISTING.price);
  });

  it('rejects DELETE /api/listings/:id by a non-owner with 403 and preserves the listing', async () => {
    const created = await createListingAs(owner);

    const res = await request(app)
      .delete(`/api/listings/${created.id}`)
      .set('Authorization', `Bearer ${otherUser.token}`);

    expect(res.status).toBe(403);
    expect(res.body).toEqual({
      error: 'Forbidden: you do not own this listing',
    });

    const stored = await prisma.listing.findUnique({ where: { id: created.id } });
    expect(stored).not.toBeNull();
  });

  it('rejects PATCH /api/listings/:id/status by a non-owner with 403 and keeps status AVAILABLE', async () => {
    const created = await createListingAs(owner);

    const res = await request(app)
      .patch(`/api/listings/${created.id}/status`)
      .set('Authorization', `Bearer ${otherUser.token}`)
      .send({ status: 'SOLD' });

    expect(res.status).toBe(403);
    expect(res.body).toEqual({
      error: 'Forbidden: you do not own this listing',
    });

    const stored = await prisma.listing.findUnique({ where: { id: created.id } });
    expect(stored?.status).toBe('AVAILABLE');
  });
});
