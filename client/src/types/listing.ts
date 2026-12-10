export type ListingCondition = 'LIKE_NEW' | 'GOOD' | 'FAIR';
export type BookType = 'ORIGINAL' | 'PHOTOCOPY';
export type ListingStatus = 'AVAILABLE' | 'SOLD';
export type ListingSortOption = 'newest' | 'price_asc' | 'price_desc';

export interface Listing {
  id: string;
  title: string;
  courseCode: string;
  price: number;
  condition: ListingCondition;
  bookType: BookType;
  status: ListingStatus;
  contactInfo: string | null;
  notes: string | null;
  ownerId: string | null;
  /** Seller's public display name (present on GET /api/listings and GET /api/listings/:id). */
  sellerDisplayName?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ListingInput {
  title: string;
  courseCode: string;
  price: number;
  condition: ListingCondition;
  bookType: BookType;
  contactInfo: string;
  notes?: string | null;
}

export interface ListingsQueryParams {
  q?: string;
  condition?: ListingCondition;
  bookType?: BookType;
  maxPrice?: number;
  sort?: ListingSortOption;
  page?: number;
  limit?: number;
}

export interface PaginatedListingsResponse {
  items: Listing[];
  total: number;
  page: number;
  totalPages: number;
}
