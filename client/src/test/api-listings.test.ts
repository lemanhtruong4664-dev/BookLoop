import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { clearStoredToken, setStoredToken } from '../api/auth';
import { fetchListings, updateListingStatus } from '../api/listings';

describe('Listings API client (fetchListings, updateListingStatus)', () => {
  const fetchMock = vi.fn<typeof fetch>();

  beforeEach(() => {
    clearStoredToken();
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    clearStoredToken();
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it('prefixes requests with VITE_API_URL when configured (stripping trailing slash)', async () => {
    vi.stubEnv('VITE_API_URL', 'https://bookloop-api.onrender.com/');
    fetchMock.mockResolvedValueOnce(
      new Response(
        JSON.stringify({ items: [], total: 0, page: 1, totalPages: 0 }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )
    );

    await fetchListings({ page: 1, limit: 10 });

    const [url] = fetchMock.mock.calls[0];
    expect(String(url)).toBe(
      'https://bookloop-api.onrender.com/api/listings?page=1&limit=10'
    );
  });

  it('builds the query string with trimmed q, maxPrice=0 preserved, and default page/limit', async () => {
    fetchMock.mockResolvedValue(
      new Response(
        JSON.stringify({ items: [], total: 0, page: 1, totalPages: 0 }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )
    );

    await fetchListings({ q: ' jpd ', condition: 'GOOD', maxPrice: 0 });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url] = fetchMock.mock.calls[0];
    const parsed = new URL(String(url), 'http://localhost');
    expect(parsed.pathname).toBe('/api/listings');
    expect(parsed.searchParams.get('page')).toBe('1');
    expect(parsed.searchParams.get('limit')).toBe('20');
    expect(parsed.searchParams.get('q')).toBe('jpd');
    expect(parsed.searchParams.get('condition')).toBe('GOOD');
    expect(parsed.searchParams.get('maxPrice')).toBe('0');
  });

  it('attaches Authorization Bearer header when a token is stored and omits it otherwise', async () => {
    const okResponse = () =>
      new Response(
        JSON.stringify({ items: [], total: 0, page: 1, totalPages: 0 }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );

    fetchMock.mockResolvedValueOnce(okResponse());
    await fetchListings();
    const guestHeaders = fetchMock.mock.calls[0][1]?.headers as Record<
      string,
      string
    >;
    expect(guestHeaders.Authorization).toBeUndefined();

    setStoredToken('jwt-test-token');
    fetchMock.mockResolvedValueOnce(okResponse());
    await fetchListings();
    const memberHeaders = fetchMock.mock.calls[1][1]?.headers as Record<
      string,
      string
    >;
    expect(memberHeaders.Authorization).toBe('Bearer jwt-test-token');
  });

  it('throws the server error message on non-OK JSON responses and falls back to status text on non-JSON responses', async () => {
    fetchMock.mockResolvedValueOnce(
      new Response(
        JSON.stringify({ error: 'Forbidden: you do not own this listing' }),
        { status: 403, headers: { 'Content-Type': 'application/json' } }
      )
    );

    await expect(updateListingStatus('listing-1', 'SOLD')).rejects.toThrow(
      'Forbidden: you do not own this listing'
    );

    fetchMock.mockResolvedValueOnce(new Response('Forbidden', { status: 403 }));

    await expect(updateListingStatus('listing-1', 'SOLD')).rejects.toThrow(
      'Request failed (403)'
    );
  });
});
