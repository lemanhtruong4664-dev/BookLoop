import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  bumpListing,
  createListing,
  fetchLatestContactInfo,
  fetchListings,
  fetchMyListings,
} from '../api/listings';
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

  it('retains newly edited Seller Contact after submitting a new listing', async () => {
    vi.mocked(fetchLatestContactInfo).mockResolvedValueOnce({ contactInfo: 'Zalo: 0905111222' });
    vi.mocked(createListing).mockResolvedValueOnce(
      makeListing({
        id: 'created-1',
        title: 'Calculus Early Transcendentals',
        courseCode: 'MAE101',
        price: 80000,
        contactInfo: 'Zalo: 0905999888',
      })
    );

    render(<ListingsPage currentUser={SELLER} />);

    const contactInput = screen.getByLabelText(/Seller Contact/i);
    await waitFor(() => expect(contactInput).toHaveValue('Zalo: 0905111222'));

    fireEvent.change(screen.getByLabelText(/Book Title/i), {
      target: { value: 'Calculus Early Transcendentals' },
    });
    fireEvent.change(screen.getByLabelText(/^Course Code \*/i), {
      target: { value: 'MAE101' },
    });
    fireEvent.change(screen.getByLabelText(/^Price \(VND/i), {
      target: { value: '80000' },
    });
    fireEvent.change(contactInput, { target: { value: 'Zalo: 0905999888' } });

    fireEvent.click(screen.getByRole('button', { name: 'Create Listing' }));

    await waitFor(() =>
      expect(createListing).toHaveBeenCalledWith(
        expect.objectContaining({
          title: 'Calculus Early Transcendentals',
          courseCode: 'MAE101',
          contactInfo: 'Zalo: 0905999888',
        })
      )
    );
    await waitFor(() => expect(screen.getByLabelText(/Book Title/i)).toHaveValue(''));
    expect(contactInput).toHaveValue('Zalo: 0905999888');
  });

  it('displays an error alert when bumpListing fails on MyListingsPage', async () => {
    const stale = makeListing({
      id: 'stale-err-1',
      updatedAt: new Date(Date.now() - 20 * DAY_MS).toISOString(),
    });
    vi.mocked(fetchMyListings).mockResolvedValueOnce([stale]);
    vi.mocked(bumpListing).mockRejectedValueOnce(new Error('Only available listings can be bumped'));

    render(
      <MyListingsPage
        currentUser={SELLER} isAuthLoading={false} onNavigateHome={vi.fn()}
        onNavigateLogin={vi.fn()} onNavigateRegister={vi.fn()} onLogout={vi.fn()}
      />
    );

    const bumpButton = await screen.findByRole('button', { name: 'Still Available' });
    fireEvent.click(bumpButton);

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Only available listings can be bumped');
    expect(screen.queryByRole('button', { name: 'Refreshed!' })).not.toBeInTheDocument();
  });
});
