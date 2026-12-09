export type ListingCondition = 'LIKE_NEW' | 'GOOD' | 'FAIR';
export type BookType = 'ORIGINAL' | 'PHOTOCOPY';
export type ListingStatus = 'AVAILABLE' | 'SOLD';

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

export interface PaginatedListingsResponse {
  items: Listing[];
  total: number;
  page: number;
  totalPages: number;
}
