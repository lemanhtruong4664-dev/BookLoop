import type { Listing, Prisma } from '@prisma/client';
import { prisma } from '../lib/prisma';
import {
  normalizeCourseCode,
  type ListingInput,
  type ListListingsQuery,
  type ListingSortOption,
  type ListingStatus,
} from '../schemas/listing.schema';

export type PublicListing = Omit<Listing, 'contactInfo'> & {
  contactInfo: string | null;
  sellerDisplayName: string | null;
};

// Only the seller's displayName is ever selected from User (never email or passwordHash).
const sellerDisplayNameInclude = {
  owner: { select: { displayName: true } },
} satisfies Prisma.ListingInclude;

export type ListingWithSeller = Listing & {
  owner: { displayName: string } | null;
};

export interface PaginatedListingsResult {
  items: PublicListing[];
  total: number;
  page: number;
  totalPages: number;
}

export class ListingNotFoundError extends Error {
  constructor() {
    super('Listing not found');
    this.name = 'ListingNotFoundError';
  }
}

export class ListingForbiddenError extends Error {
  constructor() {
    super('Forbidden: you do not own this listing');
    this.name = 'ListingForbiddenError';
  }
}

export class ListingNotAvailableError extends Error {
  constructor() {
    super('Only available listings can be bumped');
    this.name = 'ListingNotAvailableError';
  }
}

export function sanitizeListingForViewer(
  listingWithSeller: ListingWithSeller,
  viewerUserId?: string
): PublicListing {
  const { owner, ...listing } = listingWithSeller;
  const base: PublicListing = {
    ...listing,
    sellerDisplayName: owner?.displayName ?? null,
  };

  if (!viewerUserId) {
    return { ...base, contactInfo: null };
  }

  if (listing.status === 'SOLD') {
    const isOwner = Boolean(listing.ownerId && listing.ownerId === viewerUserId);
    return isOwner ? base : { ...base, contactInfo: null };
  }

  return base;
}

function buildOrderBy(
  sort: ListingSortOption
):
  | Prisma.ListingOrderByWithRelationInput
  | Prisma.ListingOrderByWithRelationInput[] {
  switch (sort) {
    case 'price_asc':
      return [{ price: 'asc' }, { updatedAt: 'desc' }];
    case 'price_desc':
      return [{ price: 'desc' }, { updatedAt: 'desc' }];
    case 'newest':
    default:
      return { updatedAt: 'desc' };
  }
}

export async function listAvailableListings(
  query: ListListingsQuery,
  viewerUserId?: string
): Promise<PaginatedListingsResult> {
  const { page, limit, q, condition, bookType, maxPrice, sort } = query;
  const where: Prisma.ListingWhereInput = { status: 'AVAILABLE' };

  if (condition) {
    where.condition = condition;
  }

  if (bookType) {
    where.bookType = bookType;
  }

  if (maxPrice !== undefined) {
    where.price = { lte: maxPrice };
  }

  if (q) {
    const titleVariants = Array.from(
      new Set([q, q.toLowerCase(), q.toUpperCase()])
    );
    const orConditions: Prisma.ListingWhereInput[] = titleVariants.map(
      (variant) => ({ title: { contains: variant } })
    );

    const normalizedCode = normalizeCourseCode(q);
    if (normalizedCode.length > 0) {
      orConditions.push({ courseCode: { contains: normalizedCode } });
    }

    where.OR = orConditions;
  }

  const [items, total] = await Promise.all([
    prisma.listing.findMany({
      where,
      include: sellerDisplayNameInclude,
      orderBy: buildOrderBy(sort),
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.listing.count({ where }),
  ]);

  const totalPages = Math.ceil(total / limit);

  return {
    items: items.map((item) => sanitizeListingForViewer(item, viewerUserId)),
    total,
    page,
    totalPages,
  };
}

export async function listMyListings(ownerId: string): Promise<Listing[]> {
  return prisma.listing.findMany({
    where: { ownerId },
    orderBy: { updatedAt: 'desc' },
  });
}

export async function getLatestContactInfo(ownerId: string): Promise<string | null> {
  const latest = await prisma.listing.findFirst({
    where: { ownerId },
    orderBy: [{ createdAt: 'desc' }, { updatedAt: 'desc' }],
    select: { contactInfo: true },
  });
  return latest?.contactInfo ?? null;
}

export async function getListingById(
  id: string,
  viewerUserId?: string
): Promise<PublicListing | null> {
  const listing = await prisma.listing.findUnique({
    where: { id },
    include: sellerDisplayNameInclude,
  });

  if (!listing) {
    return null;
  }

  return sanitizeListingForViewer(listing, viewerUserId);
}

export async function createListing(
  data: ListingInput,
  ownerId: string
): Promise<Listing> {
  return prisma.listing.create({
    data: {
      title: data.title,
      courseCode: data.courseCode,
      price: data.price,
      condition: data.condition,
      bookType: data.bookType,
      contactInfo: data.contactInfo,
      notes: data.notes,
      status: 'AVAILABLE',
      ownerId,
    },
  });
}

export async function updateListing(
  id: string,
  data: ListingInput,
  requesterUserId: string
): Promise<Listing> {
  const existing = await prisma.listing.findUnique({
    where: { id },
    select: { id: true, ownerId: true },
  });

  if (!existing) {
    throw new ListingNotFoundError();
  }

  if (!existing.ownerId || existing.ownerId !== requesterUserId) {
    throw new ListingForbiddenError();
  }

  return prisma.listing.update({
    where: { id },
    data: {
      title: data.title,
      courseCode: data.courseCode,
      price: data.price,
      condition: data.condition,
      bookType: data.bookType,
      contactInfo: data.contactInfo,
      notes: data.notes,
    },
  });
}

export async function updateListingStatus(
  id: string,
  status: ListingStatus,
  requesterUserId: string
): Promise<Listing> {
  const existing = await prisma.listing.findUnique({
    where: { id },
    select: { id: true, ownerId: true },
  });

  if (!existing) {
    throw new ListingNotFoundError();
  }

  if (!existing.ownerId || existing.ownerId !== requesterUserId) {
    throw new ListingForbiddenError();
  }

  return prisma.listing.update({
    where: { id },
    data: {
      status,
      updatedAt: new Date(),
    },
  });
}

export async function bumpListing(
  id: string,
  requesterUserId: string
): Promise<PublicListing> {
  const result = await prisma.listing.updateMany({
    where: {
      id,
      ownerId: requesterUserId,
      status: 'AVAILABLE',
    },
    data: { updatedAt: new Date() },
  });

  if (result.count === 0) {
    const existing = await prisma.listing.findUnique({
      where: { id },
      select: { id: true, ownerId: true, status: true },
    });
    if (!existing) throw new ListingNotFoundError();
    if (!existing.ownerId || existing.ownerId !== requesterUserId) {
      throw new ListingForbiddenError();
    }
    throw new ListingNotAvailableError();
  }

  const updated = await prisma.listing.findUnique({
    where: { id },
    include: sellerDisplayNameInclude,
  });
  if (!updated) throw new ListingNotFoundError();

  return sanitizeListingForViewer(updated, requesterUserId);
}

export async function deleteListing(
  id: string,
  requesterUserId: string
): Promise<void> {
  const existing = await prisma.listing.findUnique({
    where: { id },
    select: { id: true, ownerId: true },
  });

  if (!existing) {
    throw new ListingNotFoundError();
  }

  if (!existing.ownerId || existing.ownerId !== requesterUserId) {
    throw new ListingForbiddenError();
  }

  await prisma.listing.delete({
    where: { id },
  });
}
