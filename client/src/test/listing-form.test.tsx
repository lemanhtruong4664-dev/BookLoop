import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ListingForm } from '../components/ListingForm';
import type { Listing } from '../types/listing';

const EXISTING_LISTING: Listing = {
  id: 'listing-42',
  title: 'Calculus MAE101',
  courseCode: 'MAE101',
  price: 50000,
  condition: 'LIKE_NEW',
  bookType: 'PHOTOCOPY',
  status: 'AVAILABLE',
  contactInfo: 'Zalo: 0905999888',
  notes: 'Pickup at Beta lobby',
  ownerId: 'user-1',
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
};

describe('ListingForm component behavior', () => {
  it('shows live normalized courseCode preview and updates notes character counter', () => {
    render(
      <ListingForm
        editingListing={null}
        isSubmitting={false}
        errorMessage={null}
        onSubmit={vi.fn().mockResolvedValue(true)}
        onCancelEdit={vi.fn()}
      />
    );

    fireEvent.change(screen.getByLabelText(/Course Code/i), {
      target: { value: ' jpd-113 ' },
    });
    expect(screen.getByText('Preview: JPD113')).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/Notes & Campus Meetup Spot/i), {
      target: { value: 'hello' },
    });
    expect(screen.getByText('5 / 300')).toBeInTheDocument();
  });

  it('submits structured ListingInput with numeric price and null blank notes, then resets in create mode', async () => {
    const onSubmit = vi.fn().mockResolvedValue(true);

    render(
      <ListingForm
        editingListing={null}
        isSubmitting={false}
        errorMessage={null}
        onSubmit={onSubmit}
        onCancelEdit={vi.fn()}
      />
    );

    fireEvent.change(screen.getByLabelText(/Book Title/i), {
      target: { value: 'Minna no Nihongo I' },
    });
    fireEvent.change(screen.getByLabelText(/Course Code/i), {
      target: { value: 'jpd-113' },
    });
    fireEvent.change(screen.getByLabelText(/Price/i), {
      target: { value: '65000' },
    });
    fireEvent.change(screen.getByLabelText(/Condition/i), {
      target: { value: 'FAIR' },
    });
    fireEvent.change(screen.getByLabelText(/Book Type/i), {
      target: { value: 'PHOTOCOPY' },
    });
    fireEvent.change(screen.getByLabelText(/Seller Contact/i), {
      target: { value: 'Zalo: 0905123456' },
    });
    fireEvent.change(screen.getByLabelText(/Notes & Campus Meetup Spot/i), {
      target: { value: '   ' },
    });

    fireEvent.click(screen.getByRole('button', { name: 'Create Listing' }));

    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith({
        title: 'Minna no Nihongo I',
        courseCode: 'jpd-113',
        price: 65000,
        condition: 'FAIR',
        bookType: 'PHOTOCOPY',
        contactInfo: 'Zalo: 0905123456',
        notes: null,
      });
    });

    // Form resets after successful creation
    await waitFor(() => {
      expect(screen.getByLabelText(/Book Title/i)).toHaveValue('');
      expect(screen.getByLabelText(/Course Code/i)).toHaveValue('');
      expect(screen.getByLabelText(/Price/i)).toHaveValue(0);
    });
  });

  it('pre-fills fields in edit mode, preserves input on failed submit, and renders errorMessage in alert', async () => {
    const onSubmit = vi.fn().mockResolvedValue(false);
    const onCancelEdit = vi.fn();

    render(
      <ListingForm
        editingListing={EXISTING_LISTING}
        isSubmitting={false}
        errorMessage="Price must be an integer >= 0"
        onSubmit={onSubmit}
        onCancelEdit={onCancelEdit}
      />
    );

    expect(
      screen.getByRole('heading', { name: 'Edit Textbook Listing' })
    ).toBeInTheDocument();
    expect(screen.getByLabelText(/Book Title/i)).toHaveValue('Calculus MAE101');
    expect(screen.getByLabelText(/Course Code/i)).toHaveValue('MAE101');
    expect(screen.getByLabelText(/Price/i)).toHaveValue(50000);
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Price must be an integer >= 0'
    );

    fireEvent.change(screen.getByLabelText(/Book Title/i), {
      target: { value: 'Calculus MAE101 Updated' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save Changes' }));

    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledTimes(1);
    });
    expect(screen.getByLabelText(/Book Title/i)).toHaveValue(
      'Calculus MAE101 Updated'
    );

    fireEvent.click(screen.getByRole('button', { name: 'Cancel Edit' }));
    expect(onCancelEdit).toHaveBeenCalledTimes(1);
  });
});
