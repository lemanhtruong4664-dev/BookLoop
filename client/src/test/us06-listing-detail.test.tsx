import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fetchListingById } from '../api/listings';
import { ListingDetailPage } from '../pages/ListingDetailPage';
import type { AuthUser } from '../types/auth';
import type { Listing } from '../types/listing';

vi.mock('../api/listings', () => ({
  fetchListingById: vi.fn(),
  updateListing: vi.fn(),
  updateListingStatus: vi.fn(),
  deleteListing: vi.fn(),
}));

const mockedFetchListingById = vi.mocked(fetchListingById);

const DAY_MS = 24 * 60 * 60 * 1000;

const SELLER: AuthUser = {
  id: 'seller-1',
  email: 'seller@example.com',
  displayName: 'Seller Student',
};

const BUYER: AuthUser = {
  id: 'buyer-1',
  email: 'buyer@example.com',
  displayName: 'Buyer Student',
};

function makeListing(overrides: Partial<Listing> = {}): Listing {
  const now = new Date().toISOString();
  return {
    id: 'listing-1',
    title: 'Minna no Nihongo I',
    courseCode: 'JPD113',
    price: 75000,
    condition: 'GOOD',
    bookType: 'ORIGINAL',
    status: 'AVAILABLE',
    contactInfo: null,
    notes: 'Meet at FPTU Da Nang library',
    ownerId: SELLER.id,
    sellerDisplayName: 'Seller Student',
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}

function renderPage(currentUser: AuthUser | null = null) {
  const handlers = {
    onNavigateHome: vi.fn(),
    onNavigateLogin: vi.fn(),
    onNavigateRegister: vi.fn(),
    onNavigateMyListings: vi.fn(),
    onLogout: vi.fn(),
  };
  render(
    <ListingDetailPage
      listingId="listing-1"
      currentUser={currentUser}
      isAuthLoading={false}
      {...handlers}
    />
  );
  return handlers;
}

describe('US-06: ListingDetailPage (/listings/:id)', () => {
  let writeText: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    mockedFetchListingById.mockReset();
    writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText },
      configurable: true,
    });
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  it('renders all book fields, seller displayName and relative updatedAt', async () => {
    mockedFetchListingById.mockResolvedValue(makeListing());

    renderPage();

    expect(
      await screen.findByRole('heading', { name: 'Minna no Nihongo I' })
    ).toBeInTheDocument();
    expect(mockedFetchListingById).toHaveBeenCalledWith(
      'listing-1',
      expect.any(AbortSignal)
    );
    expect(screen.getAllByText('JPD113').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Good').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Original').length).toBeGreaterThan(0);
    expect(screen.getAllByText(/75\.000 VND/).length).toBeGreaterThan(0);
    expect(screen.getByText('Meet at FPTU Da Nang library')).toBeInTheDocument();
    expect(screen.getByText('Seller Student')).toBeInTheDocument();
    expect(screen.getByText('Updated just now')).toBeInTheDocument();
    expect(
      screen.queryByText('14+ days old — confirm availability')
    ).not.toBeInTheDocument();
  });

  it('shows the 14+ days stale badge for an AVAILABLE listing older than 14 days', async () => {
    const fifteenDaysAgo = new Date(Date.now() - 15 * DAY_MS).toISOString();
    mockedFetchListingById.mockResolvedValue(
      makeListing({ updatedAt: fifteenDaysAgo })
    );

    renderPage();

    expect(
      await screen.findByText('14+ days old — confirm availability')
    ).toBeInTheDocument();
    expect(screen.getByText('Updated 15d ago')).toBeInTheDocument();
  });

  it('shows a Guest the "Sign in to view seller contact" CTA, which triggers sign-in navigation', async () => {
    mockedFetchListingById.mockResolvedValue(makeListing({ contactInfo: null }));

    const handlers = renderPage(null);

    const cta = await screen.findByRole('button', {
      name: 'Sign in to view seller contact',
    });
    expect(
      screen.queryByRole('button', { name: 'Copy Contact' })
    ).not.toBeInTheDocument();

    fireEvent.click(cta);
    expect(handlers.onNavigateLogin).toHaveBeenCalledTimes(1);
  });

  it('lets a signed-in Member copy contactInfo on an AVAILABLE listing in one click and shows "Copied!"', async () => {
    mockedFetchListingById.mockResolvedValue(
      makeListing({ contactInfo: 'Zalo: 0905123456' })
    );

    renderPage(BUYER);

    expect(await screen.findByText('Zalo: 0905123456')).toBeInTheDocument();
    const copyButton = screen.getByRole('button', { name: 'Copy Contact' });

    fireEvent.click(copyButton);

    await waitFor(() => {
      expect(writeText).toHaveBeenCalledWith('Zalo: 0905123456');
    });
    expect(
      await screen.findByRole('button', { name: 'Copied!' })
    ).toBeInTheDocument();
  });

  it('masks contact for a non-owner on a SOLD listing and hides Copy Contact and owner actions', async () => {
    mockedFetchListingById.mockResolvedValue(
      makeListing({ status: 'SOLD', contactInfo: null })
    );

    renderPage(BUYER);

    expect(
      await screen.findByText('Hidden — this textbook has been sold.')
    ).toBeInTheDocument();
    expect(screen.getByText('Sold')).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Copy Contact' })
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Reopen as Available' })
    ).not.toBeInTheDocument();
    expect(
      screen.queryByText('14+ days old — confirm availability')
    ).not.toBeInTheDocument();
  });

  it('shows owner actions to the owner', async () => {
    mockedFetchListingById.mockResolvedValue(
      makeListing({ contactInfo: 'Zalo: 0905123456' })
    );

    renderPage(SELLER);

    expect(
      await screen.findByRole('button', { name: 'Mark as Sold' })
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Edit' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Delete' })).toBeInTheDocument();
  });

  it('shows a not-found message with a way back when the listing does not exist (404)', async () => {
    mockedFetchListingById.mockRejectedValue(new Error('Listing not found'));

    const handlers = renderPage();

    expect(
      await screen.findByText('This listing does not exist or has been deleted.')
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Back to textbooks' }));
    expect(handlers.onNavigateHome).toHaveBeenCalledTimes(1);
  });
});
