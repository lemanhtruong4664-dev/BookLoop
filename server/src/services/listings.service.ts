import type { Listing, Prisma } from '@prisma/client';
import { prisma } from '../lib/prisma';
import {
  normalizeCourseCode,
  type ListingInput,
  type ListListingsQuery,
  type ListingSortOption,
} from '../schemas/listing.schema';

export interface PaginatedListingsResult {
  items: Listing[];
  total: number;
  page: number;
  totalPages: number;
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
  query: ListListingsQuery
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
      orderBy: buildOrderBy(sort),
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.listing.count({ where }),
  ]);

  const totalPages = Math.ceil(total / limit);

  return {
    items,
    total,
    page,
    totalPages,
  };
}

export async function getListingById(id: string): Promise<Listing | null> {
  return prisma.listing.findUnique({
    where: { id },
  });
}

export async function createListing(data: ListingInput): Promise<Listing> {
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
      ownerId: null,
    },
  });
}

export async function updateListing(
  id: string,
  data: ListingInput
): Promise<Listing | null> {
  const existing = await prisma.listing.findUnique({
    where: { id },
    select: { id: true },
  });

  if (!existing) {
    return null;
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

export async function deleteListing(id: string): Promise<boolean> {
  const existing = await prisma.listing.findUnique({
    where: { id },
    select: { id: true },
  });

  if (!existing) {
    return false;
  }

  await prisma.listing.delete({
    where: { id },
  });

  return true;
}
