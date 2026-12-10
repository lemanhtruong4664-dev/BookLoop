import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ListingCard } from '../components/ListingCard';
import type { Listing } from '../types/listing';

const DAY_MS = 24 * 60 * 60 * 1000;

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
    contactInfo: 'Zalo: 0905123456',
    notes: 'Meet at FPTU Da Nang library',
    ownerId: 'seller-1',
    sellerDisplayName: 'Seller Student',
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}

describe('ListingCard component behavior', () => {
  it('shows "Hidden (listing sold)", a Sold badge, and no stale badge for a signed-in viewer on a SOLD listing', () => {
    const staleSoldListing = makeListing({
      status: 'SOLD',
      contactInfo: null,
      updatedAt: new Date(Date.now() - 20 * DAY_MS).toISOString(),
    });

    render(
      <ListingCard
        listing={staleSoldListing}
        isEditing={false}
        canManage={false}
        isAuthenticated={true}
        onEdit={vi.fn()}
        onDelete={vi.fn()}
      />
    );

    expect(screen.getByText('Hidden (listing sold)')).toBeInTheDocument();
    expect(screen.getByText('Sold')).toBeInTheDocument();
    expect(
      screen.queryByText('14+ days old — confirm availability')
    ).not.toBeInTheDocument();
  });

  it('invokes owner action callbacks and disables buttons while isUpdatingStatus is true', () => {
    const listing = makeListing();
    const onToggleStatus = vi.fn();
    const onEdit = vi.fn();
    const onDelete = vi.fn();

    const { rerender } = render(
      <ListingCard
        listing={listing}
        isEditing={false}
        canManage={true}
        isAuthenticated={true}
        isUpdatingStatus={false}
        onToggleStatus={onToggleStatus}
        onEdit={onEdit}
        onDelete={onDelete}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: 'Mark as Sold' }));
    expect(onToggleStatus).toHaveBeenCalledWith(listing);

    fireEvent.click(screen.getByRole('button', { name: 'Edit' }));
    expect(onEdit).toHaveBeenCalledWith(listing);

    fireEvent.click(screen.getByRole('button', { name: 'Delete' }));
    expect(onDelete).toHaveBeenCalledWith(listing);

    rerender(
      <ListingCard
        listing={listing}
        isEditing={false}
        canManage={true}
        isAuthenticated={true}
        isUpdatingStatus={true}
        onToggleStatus={onToggleStatus}
        onEdit={onEdit}
        onDelete={onDelete}
      />
    );

    expect(screen.getByRole('button', { name: 'Updating...' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Edit' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Delete' })).toBeDisabled();
  });

  it('hides Edit, Delete, and status buttons when canManage is false', () => {
    render(
      <ListingCard
        listing={makeListing()}
        isEditing={false}
        canManage={false}
        isAuthenticated={true}
        onToggleStatus={vi.fn()}
        onEdit={vi.fn()}
        onDelete={vi.fn()}
      />
    );

    expect(
      screen.queryByRole('button', { name: 'Mark as Sold' })
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Edit' })
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Delete' })
    ).not.toBeInTheDocument();
  });

  it('calls onOpenDetail on plain title click and leaves ctrl-click to native browser navigation', () => {
    const listing = makeListing();
    const onOpenDetail = vi.fn();

    render(
      <ListingCard
        listing={listing}
        isEditing={false}
        canManage={false}
        isAuthenticated={false}
        onOpenDetail={onOpenDetail}
        onEdit={vi.fn()}
        onDelete={vi.fn()}
      />
    );

    const link = screen.getByRole('link', { name: listing.title });

    fireEvent.click(link, { ctrlKey: true });
    expect(onOpenDetail).not.toHaveBeenCalled();

    fireEvent.click(link);
    expect(onOpenDetail).toHaveBeenCalledTimes(1);
    expect(onOpenDetail).toHaveBeenCalledWith(listing);
  });
});
