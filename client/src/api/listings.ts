import { getStoredToken } from './auth';
import { buildApiUrl } from './config';
import type {
  Listing,
  ListingInput,
  ListingsQueryParams,
  ListingStatus,
  PaginatedListingsResponse,
} from '../types/listing';

function buildRequestHeaders(includeJson = false): Record<string, string> {
  const headers: Record<string, string> = {};
  if (includeJson) {
    headers['Content-Type'] = 'application/json';
  }
  const token = getStoredToken();
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  return headers;
}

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
  params: ListingsQueryParams = {},
  signal?: AbortSignal
): Promise<PaginatedListingsResponse> {
  const searchParams = new URLSearchParams({
    page: String(params.page ?? 1),
    limit: String(params.limit ?? 20),
  });

  if (params.q && params.q.trim() !== '') {
    searchParams.set('q', params.q.trim());
  }
  if (params.condition) {
    searchParams.set('condition', params.condition);
  }
  if (params.bookType) {
    searchParams.set('bookType', params.bookType);
  }
  if (params.maxPrice !== undefined) {
    searchParams.set('maxPrice', String(params.maxPrice));
  }
  if (params.sort) {
    searchParams.set('sort', params.sort);
  }

  const response = await fetch(
    buildApiUrl(`/api/listings?${searchParams.toString()}`),
    {
      headers: buildRequestHeaders(),
      signal,
    }
  );
  return handleJsonResponse<PaginatedListingsResponse>(response);
}

export async function fetchMyListings(
  signal?: AbortSignal
): Promise<Listing[]> {
  const response = await fetch(buildApiUrl('/api/listings/mine'), {
    headers: buildRequestHeaders(),
    signal,
  });
  return handleJsonResponse<Listing[]>(response);
}

export async function fetchLatestContactInfo(
  signal?: AbortSignal
): Promise<{ contactInfo: string | null }> {
  const response = await fetch(buildApiUrl('/api/listings/latest-contact'), {
    headers: buildRequestHeaders(),
    signal,
  });
  return handleJsonResponse<{ contactInfo: string | null }>(response);
}

export async function fetchListingById(
  id: string,
  signal?: AbortSignal
): Promise<Listing> {
  const response = await fetch(
    buildApiUrl(`/api/listings/${encodeURIComponent(id)}`),
    {
      headers: buildRequestHeaders(),
      signal,
    }
  );
  return handleJsonResponse<Listing>(response);
}

export async function createListing(input: ListingInput): Promise<Listing> {
  const response = await fetch(buildApiUrl('/api/listings'), {
    method: 'POST',
    headers: buildRequestHeaders(true),
    body: JSON.stringify(input),
  });
  return handleJsonResponse<Listing>(response);
}

export async function updateListing(
  id: string,
  input: ListingInput
): Promise<Listing> {
  const response = await fetch(
    buildApiUrl(`/api/listings/${encodeURIComponent(id)}`),
    {
      method: 'PUT',
      headers: buildRequestHeaders(true),
      body: JSON.stringify(input),
    }
  );
  return handleJsonResponse<Listing>(response);
}

export async function updateListingStatus(
  id: string,
  status: ListingStatus
): Promise<Listing> {
  const response = await fetch(
    buildApiUrl(`/api/listings/${encodeURIComponent(id)}/status`),
    {
      method: 'PATCH',
      headers: buildRequestHeaders(true),
      body: JSON.stringify({ status }),
    }
  );
  return handleJsonResponse<Listing>(response);
}

export async function bumpListing(id: string): Promise<Listing> {
  const response = await fetch(
    buildApiUrl(`/api/listings/${encodeURIComponent(id)}/bump`),
    {
      method: 'POST',
      headers: buildRequestHeaders(),
    }
  );
  return handleJsonResponse<Listing>(response);
}

export async function deleteListing(id: string): Promise<void> {
  const response = await fetch(
    buildApiUrl(`/api/listings/${encodeURIComponent(id)}`),
    {
      method: 'DELETE',
      headers: buildRequestHeaders(),
    }
  );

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
