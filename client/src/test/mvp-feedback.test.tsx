import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { bumpListing, fetchLatestContactInfo, fetchListings, fetchMyListings } from '../api/listings';
import { ListingsPage } from '../pages/ListingsPage';
import { MyListingsPage } from '../pages/MyListingsPage';
import type { AuthUser } from '../types/auth';
import type { Listing } from '../types/listing';

vi.mock('../api/listings', () => ({
  fetchListings: vi.fn(),
  fetchMyListings: vi.fn(),
  fetchLatestContactInfo: vi.fn(),
  fetchListingById: vi.fn(),
  createListing: vi.fn(),
  updateListing: vi.fn(),
  updateListingStatus: vi.fn(),
  bumpListing: vi.fn(),
  deleteListing: vi.fn(),
}));

const SELLER: AuthUser = { id: 'seller-1', email: 's@example.com', displayName: 'Seller' };
const DAY_MS = 24 * 60 * 60 * 1000;

function makeListing(overrides: Partial<Listing> = {}): Listing {
  const now = new Date().toISOString();
  return {
    id: 'listing-1', title: 'Minna no Nihongo I', courseCode: 'JPD113', price: 75000,
    condition: 'GOOD', bookType: 'ORIGINAL', status: 'AVAILABLE',
    contactInfo: 'Zalo: 0905123456', notes: null, ownerId: SELLER.id,
    createdAt: now, updatedAt: now, ...overrides,
  };
}

describe('MVP Feedback UI: contactInfo pre-fill & Still Available bump', () => {
  beforeEach(() => {
    vi.mocked(fetchListings).mockResolvedValue({ items: [], total: 0, page: 1, totalPages: 0 });
  });
  afterEach(() => vi.clearAllMocks());

  it('pre-fills Seller Contact when prior listing exists and leaves empty with placeholder when null', async () => {
    vi.mocked(fetchLatestContactInfo).mockResolvedValueOnce({ contactInfo: 'Zalo: 0905111222' });
    const { unmount } = render(<ListingsPage currentUser={SELLER} />);

    const input = screen.getByLabelText(/Seller Contact/i);
    await waitFor(() => expect(input).toHaveValue('Zalo: 0905111222'));
    fireEvent.change(input, { target: { value: 'Zalo: 0905999888' } });
    expect(input).toHaveValue('Zalo: 0905999888');
    unmount();

    vi.mocked(fetchLatestContactInfo).mockResolvedValueOnce({ contactInfo: null });
    render(<ListingsPage currentUser={SELLER} />);
    await waitFor(() => expect(fetchLatestContactInfo).toHaveBeenCalledTimes(2));
    const emptyInput = screen.getByLabelText(/Seller Contact/i);
    expect(emptyInput).toHaveValue('');
    expect(emptyInput).toHaveAttribute('placeholder', 'Zalo: 09xx... or Messenger link');
  });

  it('bumps an AVAILABLE listing on My Listings, clears stale badge, and displays Refreshed!', async () => {
    const stale = makeListing({ id: 'stale-1', updatedAt: new Date(Date.now() - 20 * DAY_MS).toISOString() });
    const sold = makeListing({ id: 'sold-1', title: 'Sold Book', status: 'SOLD' });
    vi.mocked(fetchMyListings).mockResolvedValueOnce([stale, sold]);
    vi.mocked(bumpListing).mockResolvedValueOnce({ ...stale, updatedAt: new Date().toISOString() });

    render(
      <MyListingsPage
        currentUser={SELLER} isAuthLoading={false} onNavigateHome={vi.fn()}
        onNavigateLogin={vi.fn()} onNavigateRegister={vi.fn()} onLogout={vi.fn()}
      />
    );

    const bumpButtons = await screen.findAllByRole('button', { name: 'Still Available' });
    expect(bumpButtons).toHaveLength(1);
    expect(screen.getByText('14+ days old — confirm availability')).toBeInTheDocument();

    fireEvent.click(bumpButtons[0]);
    await waitFor(() => expect(bumpListing).toHaveBeenCalledWith('stale-1'));
    expect(await screen.findByRole('button', { name: 'Refreshed!' })).toBeInTheDocument();
    expect(screen.queryByText('14+ days old — confirm availability')).not.toBeInTheDocument();
  });
});
