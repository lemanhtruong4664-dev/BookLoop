import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fetchListings } from '../api/listings';
import { ListingsPage } from '../pages/ListingsPage';
import type { Listing, PaginatedListingsResponse } from '../types/listing';

vi.mock('../api/listings', () => ({
  fetchListings: vi.fn(),
  fetchListingById: vi.fn(),
  createListing: vi.fn(),
  updateListing: vi.fn(),
  deleteListing: vi.fn(),
}));

const mockedFetchListings = vi.mocked(fetchListings);

function makeListing(overrides: Partial<Listing> = {}): Listing {
  const now = new Date().toISOString();
  return {
    id: 'listing-1',
    title: 'Minna no Nihongo I',
    courseCode: 'JPD113',
    price: 65000,
    condition: 'GOOD',
    bookType: 'ORIGINAL',
    status: 'AVAILABLE',
    contactInfo: null,
    notes: 'Meet at FPTU library',
    ownerId: 'seller-1',
    sellerDisplayName: 'Seller Student',
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}

function makeResponse(
  items: Listing[],
  overrides: Partial<PaginatedListingsResponse> = {}
): PaginatedListingsResponse {
  return {
    items,
    total: items.length,
    page: 1,
    totalPages: items.length > 0 ? 1 : 0,
    ...overrides,
  };
}

describe('US-07: Quick FPTU Course Chips, Filter Reset & URL Sync', () => {
  beforeEach(() => {
    window.history.replaceState({}, '', '/');
    mockedFetchListings.mockReset();
  });

  afterEach(() => {
    window.history.replaceState({}, '', '/');
    vi.clearAllMocks();
  });

  it('renders all 5 FPTU course chips, filters immediately on click, and syncs URL', async () => {
    const jpdListing = makeListing({
      id: 'jpd-1',
      title: 'Minna no Nihongo I',
      courseCode: 'JPD113',
    });

    mockedFetchListings
      .mockResolvedValueOnce(makeResponse([jpdListing]))
      .mockResolvedValueOnce(makeResponse([jpdListing]));

    render(<ListingsPage />);

    for (const code of ['JPD113', 'JPD123', 'MAE101', 'MAD101', 'PRO192']) {
      expect(screen.getByRole('button', { name: code })).toBeInTheDocument();
    }

    await waitFor(() => {
      expect(mockedFetchListings).toHaveBeenCalledTimes(1);
    });

    const jpdChip = screen.getByRole('button', { name: 'JPD113' });
    expect(jpdChip).toHaveAttribute('aria-pressed', 'false');

    fireEvent.click(jpdChip);

    await waitFor(() => {
      expect(mockedFetchListings).toHaveBeenCalledTimes(2);
    });

    expect(mockedFetchListings).toHaveBeenLastCalledWith(
      {
        page: 1,
        q: 'JPD113',
        condition: undefined,
        bookType: undefined,
        maxPrice: undefined,
        sort: 'newest',
      },
      expect.any(AbortSignal)
    );
    expect(jpdChip).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByLabelText('Search Title or Course Code')).toHaveValue(
      'JPD113'
    );
    expect(window.location.search).toBe('?q=JPD113');
  });

  it('matches active chip case/space-insensitively and toggles off to clear q and URL', async () => {
    window.history.replaceState({}, '', '/?q=jpd%20113');

    mockedFetchListings.mockResolvedValue(makeResponse([makeListing()]));

    render(<ListingsPage />);

    await waitFor(() => {
      expect(mockedFetchListings).toHaveBeenCalledTimes(1);
    });

    const jpdChip = screen.getByRole('button', { name: 'JPD113' });
    expect(jpdChip).toHaveAttribute('aria-pressed', 'true');

    fireEvent.click(jpdChip);

    await waitFor(() => {
      expect(mockedFetchListings).toHaveBeenCalledTimes(2);
    });

    expect(mockedFetchListings).toHaveBeenLastCalledWith(
      {
        page: 1,
        q: undefined,
        condition: undefined,
        bookType: undefined,
        maxPrice: undefined,
        sort: 'newest',
      },
      expect.any(AbortSignal)
    );
    expect(jpdChip).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByLabelText('Search Title or Course Code')).toHaveValue('');
    expect(window.location.search).toBe('');
    expect(window.location.pathname).toBe('/');
  });

  it('shows empty-state "Clear Filters" on 0 results and resets all filters, sort, page, and URL', async () => {
    window.history.replaceState(
      {},
      '',
      '/?q=PRO192&condition=LIKE_NEW&bookType=ORIGINAL&maxPrice=50000&sort=price_asc&page=2'
    );

    mockedFetchListings
      .mockResolvedValueOnce(makeResponse([], { total: 0, page: 2, totalPages: 0 }))
      .mockResolvedValueOnce(makeResponse([makeListing()]));

    render(<ListingsPage />);

    const emptyMessage = await screen.findByText(
      'No available textbooks match your search or filters.'
    );
    const emptyStateContainer = emptyMessage.closest('.empty-state') as HTMLElement;
    expect(emptyStateContainer).not.toBeNull();

    const clearBtn = within(emptyStateContainer).getByRole('button', {
      name: 'Clear Filters',
    });
    fireEvent.click(clearBtn);

    await waitFor(() => {
      expect(mockedFetchListings).toHaveBeenLastCalledWith(
        {
          page: 1,
          q: undefined,
          condition: undefined,
          bookType: undefined,
          maxPrice: undefined,
          sort: 'newest',
        },
        expect.any(AbortSignal)
      );
    });

    expect(screen.getByLabelText('Search Title or Course Code')).toHaveValue('');
    expect(screen.getByLabelText('Condition')).toHaveValue('');
    expect(screen.getByLabelText('Book Type')).toHaveValue('');
    expect(screen.getByLabelText('Max Price (VND)')).toHaveValue(null);
    expect(screen.getByLabelText('Sort By')).toHaveValue('newest');
    expect(window.location.search).toBe('');
    expect(window.location.pathname).toBe('/');
  });

  it('hydrates initial filter/sort state from URL query params on mount', async () => {
    window.history.replaceState({}, '', '/?q=MAE101&sort=price_asc');

    const maeListing = makeListing({
      id: 'mae-1',
      title: 'Mathematics for Engineering',
      courseCode: 'MAE101',
      price: 55000,
    });
    mockedFetchListings.mockResolvedValueOnce(makeResponse([maeListing]));

    render(<ListingsPage />);

    expect(
      await screen.findByRole('heading', { name: 'Mathematics for Engineering' })
    ).toBeInTheDocument();

    expect(mockedFetchListings).toHaveBeenCalledWith(
      {
        page: 1,
        q: 'MAE101',
        condition: undefined,
        bookType: undefined,
        maxPrice: undefined,
        sort: 'price_asc',
      },
      expect.any(AbortSignal)
    );
    expect(screen.getByLabelText('Search Title or Course Code')).toHaveValue(
      'MAE101'
    );
    expect(screen.getByLabelText('Sort By')).toHaveValue('price_asc');
    expect(screen.getByRole('button', { name: 'MAE101' })).toHaveAttribute(
      'aria-pressed',
      'true'
    );
    expect(window.location.search).toBe('?q=MAE101&sort=price_asc');
  });
});
