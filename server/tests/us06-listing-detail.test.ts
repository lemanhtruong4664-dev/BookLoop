import { describe, it, expect, beforeEach } from "vitest";
import request from "supertest";
import { app } from "../src/app";
import { prisma } from "../src/lib/prisma";
import { resetTestDb } from "./setup";

interface TestUser {
  token: string;
  id: string;
  email: string;
  displayName: string;
}

async function registerUser(
  email: string,
  displayName: string
): Promise<TestUser> {
  const res = await request(app).post("/api/auth/register").send({
    email,
    password: "password123",
    displayName,
  });

  expect(res.status).toBe(201);
  expect(res.body.token).toBeTruthy();
  return {
    token: res.body.token,
    id: res.body.user.id,
    email: res.body.user.email,
    displayName: res.body.user.displayName,
  };
}

const MINNA_LISTING = {
  title: "Minna no Nihongo I",
  courseCode: "jpd-113",
  price: 75000,
  condition: "GOOD",
  bookType: "ORIGINAL",
  contactInfo: "Zalo: 0905123456",
  notes: "Meet at FPTU Da Nang library",
};

const CALCULUS_LISTING = {
  title: "Calculus MAE101",
  courseCode: "MAE101",
  price: 50000,
  condition: "LIKE_NEW",
  bookType: "ORIGINAL",
  contactInfo: "Zalo: 0905999888",
};

async function createListingAs(
  user: TestUser,
  body: Record<string, unknown>
): Promise<string> {
  const created = await request(app)
    .post("/api/listings")
    .set("Authorization", `Bearer ${user.token}`)
    .send(body);

  expect(created.status).toBe(201);
  const listingId = created.body.id ?? created.body.item?.id;
  expect(listingId).toBeTruthy();
  return listingId;
}

describe("US-06: Listing Detail View API (GET /api/listings/:id)", () => {
  let seller: TestUser;

  beforeEach(async () => {
    await resetTestDb();
    seller = await registerUser("seller@example.com", "Seller Student");
  });

  it("returns 404 when listing id does not exist", async () => {
    const res = await request(app).get("/api/listings/non-existent-id-999");

    expect(res.status).toBe(404);
    expect(res.body).toHaveProperty("error");
    expect(String(res.body.error)).toMatch(/not found/i);
  });

  it("rejects unauthenticated POST /api/listings with 401 and writes nothing (US-04)", async () => {
    const res = await request(app).post("/api/listings").send(MINNA_LISTING);

    expect(res.status).toBe(401);
    expect(res.body).toEqual({ error: "Authentication required" });
    expect(await prisma.listing.count()).toBe(0);
  });

  it("returns full listing details and seller displayName with contactInfo masked (null) for an unauthenticated Guest", async () => {
    const listingId = await createListingAs(seller, MINNA_LISTING);

    const res = await request(app).get(`/api/listings/${listingId}`);

    expect(res.status).toBe(200);
    const listing = res.body.item ?? res.body;
    expect(listing.id).toBe(listingId);
    expect(listing.title).toBe("Minna no Nihongo I");
    expect(listing.courseCode).toBe("JPD113");
    expect(listing.price).toBe(75000);
    expect(listing.condition).toBe("GOOD");
    expect(listing.bookType).toBe("ORIGINAL");
    expect(listing.status).toBe("AVAILABLE");
    expect(listing.notes).toBe("Meet at FPTU Da Nang library");
    expect(listing.updatedAt).toBeTruthy();
    expect(listing.sellerDisplayName).toBe("Seller Student");
    expect(listing.contactInfo).toBeNull();
  });

  it("never exposes seller email or passwordHash in the detail payload", async () => {
    const listingId = await createListingAs(seller, MINNA_LISTING);

    const res = await request(app).get(`/api/listings/${listingId}`);

    expect(res.status).toBe(200);
    const raw = JSON.stringify(res.body);
    expect(raw).not.toContain("passwordHash");
    expect(raw).not.toContain(seller.email);
  });

  it("shows contactInfo and seller displayName to a signed-in non-owner Member on an AVAILABLE listing", async () => {
    const listingId = await createListingAs(seller, MINNA_LISTING);
    const buyer = await registerUser("buyer@example.com", "Buyer Student");

    const res = await request(app)
      .get(`/api/listings/${listingId}`)
      .set("Authorization", `Bearer ${buyer.token}`);

    expect(res.status).toBe(200);
    const listing = res.body.item ?? res.body;
    expect(listing.status).toBe("AVAILABLE");
    expect(listing.contactInfo).toBe("Zalo: 0905123456");
    expect(listing.sellerDisplayName).toBe("Seller Student");
  });

  it("masks contactInfo (null) for Guests and non-owner Members when listing status is SOLD, but not for the owner", async () => {
    const listingId = await createListingAs(seller, CALCULUS_LISTING);
    const buyer = await registerUser("buyer@example.com", "Buyer Student");

    const patched = await request(app)
      .patch(`/api/listings/${listingId}/status`)
      .set("Authorization", `Bearer ${seller.token}`)
      .send({ status: "SOLD" });
    expect(patched.status).toBe(200);
    expect(patched.body.status).toBe("SOLD");

    // Guest
    const guestRes = await request(app).get(`/api/listings/${listingId}`);
    expect(guestRes.status).toBe(200);
    const guestListing = guestRes.body.item ?? guestRes.body;
    expect(guestListing.status).toBe("SOLD");
    expect(guestListing.contactInfo).toBeNull();
    expect(guestListing.sellerDisplayName).toBe("Seller Student");

    // Signed-in non-owner Member
    const buyerRes = await request(app)
      .get(`/api/listings/${listingId}`)
      .set("Authorization", `Bearer ${buyer.token}`);
    expect(buyerRes.status).toBe(200);
    const buyerListing = buyerRes.body.item ?? buyerRes.body;
    expect(buyerListing.status).toBe("SOLD");
    expect(buyerListing.contactInfo).toBeNull();

    // Owner still sees their own contactInfo
    const ownerRes = await request(app)
      .get(`/api/listings/${listingId}`)
      .set("Authorization", `Bearer ${seller.token}`);
    expect(ownerRes.status).toBe(200);
    const ownerListing = ownerRes.body.item ?? ownerRes.body;
    expect(ownerListing.status).toBe("SOLD");
    expect(ownerListing.contactInfo).toBe("Zalo: 0905999888");
  });
});
