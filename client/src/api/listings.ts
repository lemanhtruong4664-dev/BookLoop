import type {
  Listing,
  ListingInput,
  PaginatedListingsResponse,
} from '../types/listing';

const BASE_URL = '/api/listings';

async function handleJsonResponse<T>(response: Response): Promise<T> {
  if (!response.ok) {
    let message = `Request failed (${response.status})`;
    try {
      const errData = (await response.json()) as { error?: string };
      if (errData?.error) {
        message = errData.error;
      }
    } catch {
      // keep fallback message
    }
    throw new Error(message);
  }
  return (await response.json()) as T;
}

export async function fetchListings(
  page = 1,
  limit = 20
): Promise<PaginatedListingsResponse> {
  const params = new URLSearchParams({
    page: String(page),
    limit: String(limit),
  });
  const response = await fetch(`${BASE_URL}?${params.toString()}`);
  return handleJsonResponse<PaginatedListingsResponse>(response);
}

export async function fetchListingById(id: string): Promise<Listing> {
  const response = await fetch(`${BASE_URL}/${encodeURIComponent(id)}`);
  return handleJsonResponse<Listing>(response);
}

export async function createListing(input: ListingInput): Promise<Listing> {
  const response = await fetch(BASE_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  return handleJsonResponse<Listing>(response);
}

export async function updateListing(
  id: string,
  input: ListingInput
): Promise<Listing> {
  const response = await fetch(`${BASE_URL}/${encodeURIComponent(id)}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  return handleJsonResponse<Listing>(response);
}

export async function deleteListing(id: string): Promise<void> {
  const response = await fetch(`${BASE_URL}/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });

  if (!response.ok) {
    let message = `Failed to delete listing (${response.status})`;
    try {
      const errData = (await response.json()) as { error?: string };
      if (errData?.error) {
        message = errData.error;
      }
    } catch {
      // keep fallback message
    }
    throw new Error(message);
  }
}
