import type { Listing } from '@prisma/client';
import { prisma } from '../lib/prisma';
import type { ListingInput, ListListingsQuery } from '../schemas/listing.schema';

export interface PaginatedListingsResult {
  items: Listing[];
  total: number;
  page: number;
  totalPages: number;
}

export async function listAvailableListings(
  query: ListListingsQuery
): Promise<PaginatedListingsResult> {
  const { page, limit } = query;
  const where = { status: 'AVAILABLE' };

  const [items, total] = await Promise.all([
    prisma.listing.findMany({
      where,
      orderBy: { updatedAt: 'desc' },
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
