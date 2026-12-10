import { describe, it, expect, beforeEach } from "vitest";
import request from "supertest";
import { app } from "../src/app";
import { resetTestDb } from "./setup";

describe("US-06: Listing Detail View API (GET /api/listings/:id)", () => {
  beforeEach(async () => {
    await resetTestDb();
  });

  it("returns 404 when listing id does not exist", async () => {
    const res = await request(app).get("/api/listings/non-existent-id-999");

    expect(res.status).toBe(404);
    expect(res.body).toHaveProperty("error");
    expect(String(res.body.error)).toMatch(/not found/i);
  });

  it("returns listing details with contactInfo masked (null) for an unauthenticated Guest", async () => {
    const created = await request(app)
      .post("/api/listings")
      .send({
        title: "Minna no Nihongo I",
        courseCode: "jpd-113",
        price: 75000,
        condition: "GOOD",
        bookType: "ORIGINAL",
        contactInfo: "Zalo: 0905123456",
        notes: "Meet at FPTU Da Nang library",
      });

    expect(created.status).toBe(201);
    const listingId = created.body.id ?? created.body.item?.id;
    expect(listingId).toBeTruthy();

    const res = await request(app).get(`/api/listings/${listingId}`);

    expect(res.status).toBe(200);
    const listing = res.body.item ?? res.body;
    expect(listing.title).toBe("Minna no Nihongo I");
    expect(listing.courseCode).toBe("JPD113");
    expect(listing.notes).toBe("Meet at FPTU Da Nang library");
    expect(listing.contactInfo).toBeNull();
  });

  it("masks contactInfo (null) when listing status is SOLD", async () => {
    const created = await request(app)
      .post("/api/listings")
      .send({
        title: "Calculus MAE101",
        courseCode: "MAE101",
        price: 50000,
        condition: "LIKE_NEW",
        bookType: "ORIGINAL",
        contactInfo: "Zalo: 0905999888",
      });

    expect(created.status).toBe(201);
    const listingId = created.body.id ?? created.body.item?.id;

    // Mark as SOLD if endpoint exists; even if endpoint is not yet implemented, test will fail clearly
    await request(app)
      .patch(`/api/listings/${listingId}/status`)
      .send({ status: "SOLD" });

    const res = await request(app).get(`/api/listings/${listingId}`);
    expect(res.status).toBe(200);
    const listing = res.body.item ?? res.body;
    expect(listing.status).toBe("SOLD");
    expect(listing.contactInfo).toBeNull();
  });
});