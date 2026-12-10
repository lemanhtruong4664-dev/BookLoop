import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ListingCard } from '../components/ListingCard';
import type { Listing } from '../types/listing';

describe('Client test harness smoke test', () => {
  it('renders ListingCard in jsdom with jest-dom matchers', () => {
    const sampleListing: Listing = {
      id: 'test-listing-1',
      title: 'Minna no Nihongo I',
      courseCode: 'JPD113',
      price: 60000,
      condition: 'GOOD',
      bookType: 'ORIGINAL',
      status: 'AVAILABLE',
      contactInfo: null,
      notes: 'Meet at FPTU Da Nang library',
      ownerId: 'user-1',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    render(
      <ListingCard
        listing={sampleListing}
        isEditing={false}
        canManage={false}
        isAuthenticated={false}
        onSignIn={vi.fn()}
        onEdit={vi.fn()}
        onDelete={vi.fn()}
      />
    );

    expect(
      screen.getByRole('heading', { name: 'Minna no Nihongo I' })
    ).toBeInTheDocument();
    expect(screen.getByText('JPD113')).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Sign in to view seller contact' })
    ).toBeInTheDocument();
  });
});
