import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ListingFilters } from '../components/ListingFilters';

function makeHandlers() {
  return {
    onSearchChange: vi.fn(),
    onConditionChange: vi.fn(),
    onBookTypeChange: vi.fn(),
    onMaxPriceChange: vi.fn(),
    onSortChange: vi.fn(),
    onSubmit: vi.fn(),
    onReset: vi.fn(),
  };
}

describe('ListingFilters component behavior', () => {
  it('shows "Clear Filters" only when hasActiveFilters is true and calls onReset on click', () => {
    const handlers = makeHandlers();
    const { rerender } = render(
      <ListingFilters
        q=""
        condition=""
        bookType=""
        maxPriceText=""
        sort="newest"
        hasActiveFilters={false}
        {...handlers}
      />
    );

    expect(
      screen.queryByRole('button', { name: 'Clear Filters' })
    ).not.toBeInTheDocument();

    rerender(
      <ListingFilters
        q="JPD113"
        condition=""
        bookType=""
        maxPriceText=""
        sort="newest"
        hasActiveFilters={true}
        {...handlers}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: 'Clear Filters' }));
    expect(handlers.onReset).toHaveBeenCalledTimes(1);
  });

  it('propagates filter changes and form submit to the corresponding handlers', () => {
    const handlers = makeHandlers();

    render(
      <ListingFilters
        q=""
        condition=""
        bookType=""
        maxPriceText=""
        sort="newest"
        hasActiveFilters={false}
        {...handlers}
      />
    );

    fireEvent.change(screen.getByLabelText('Search Title or Course Code'), {
      target: { value: 'jpd 113' },
    });
    expect(handlers.onSearchChange).toHaveBeenCalledWith('jpd 113');

    fireEvent.change(screen.getByLabelText('Condition'), {
      target: { value: 'GOOD' },
    });
    expect(handlers.onConditionChange).toHaveBeenCalledWith('GOOD');

    fireEvent.change(screen.getByLabelText('Book Type'), {
      target: { value: 'ORIGINAL' },
    });
    expect(handlers.onBookTypeChange).toHaveBeenCalledWith('ORIGINAL');

    fireEvent.change(screen.getByLabelText('Max Price (VND)'), {
      target: { value: '80000' },
    });
    expect(handlers.onMaxPriceChange).toHaveBeenCalledWith('80000');

    fireEvent.change(screen.getByLabelText('Sort By'), {
      target: { value: 'price_asc' },
    });
    expect(handlers.onSortChange).toHaveBeenCalledWith('price_asc');

    fireEvent.submit(screen.getByRole('search'));
    expect(handlers.onSubmit).toHaveBeenCalledTimes(1);
  });
});
