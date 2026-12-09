import { useCallback, useEffect, useState } from 'react';
import {
  createListing,
  deleteListing,
  fetchListingById,
  fetchListings,
  updateListing,
} from '../api/listings';
import { ListingCard } from '../components/ListingCard';
import { ListingForm } from '../components/ListingForm';
import type { Listing, ListingInput } from '../types/listing';

export function ListingsPage() {
  const [items, setItems] = useState<Listing[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [listError, setListError] = useState<string | null>(null);

  const [editingListing, setEditingListing] = useState<Listing | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const loadListings = useCallback(async (targetPage: number) => {
    setIsLoading(true);
    setListError(null);
    try {
      const data = await fetchListings(targetPage);
      setItems(data.items);
      setTotal(data.total);
      setPage(data.page);
      setTotalPages(data.totalPages);
    } catch (err) {
      setListError(
        err instanceof Error ? err.message : 'Failed to load textbook listings'
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadListings(page);
  }, [loadListings, page]);

  async function handleFormSubmit(input: ListingInput): Promise<boolean> {
    setIsSubmitting(true);
    setFormError(null);
    try {
      if (editingListing) {
        await updateListing(editingListing.id, input);
        setEditingListing(null);
        await loadListings(page);
      } else {
        await createListing(input);
        setPage(1);
        await loadListings(1);
      }
      return true;
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'Failed to save listing'
      );
      return false;
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleStartEdit(listing: Listing) {
    setFormError(null);
    try {
      const freshListing = await fetchListingById(listing.id);
      setEditingListing(freshListing);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      setListError(
        err instanceof Error ? err.message : 'Could not load listing for editing'
      );
    }
  }

  function handleCancelEdit() {
    setEditingListing(null);
    setFormError(null);
  }

  async function handleDelete(listing: Listing) {
    const confirmed = window.confirm(
      `Permanently delete "${listing.title}" (${listing.courseCode})?`
    );
    if (!confirmed) {
      return;
    }

    setListError(null);
    try {
      await deleteListing(listing.id);
      if (editingListing?.id === listing.id) {
        setEditingListing(null);
        setFormError(null);
      }

      const nextPage = items.length === 1 && page > 1 ? page - 1 : page;
      setPage(nextPage);
      await loadListings(nextPage);
    } catch (err) {
      setListError(
        err instanceof Error ? err.message : 'Failed to delete listing'
      );
    }
  }

  return (
    <div className="page-container">
      <header className="site-header">
        <div>
          <h1>BookLoop</h1>
          <p className="subtitle">
            FPT University (Da Nang) – Second-Hand Campus Textbook Exchange
          </p>
        </div>
        <span className="stats-pill">{total} available</span>
      </header>

      <main className="main-grid">
        <ListingForm
          editingListing={editingListing}
          isSubmitting={isSubmitting}
          errorMessage={formError}
          onSubmit={handleFormSubmit}
          onCancelEdit={handleCancelEdit}
        />

        <section className="panel">
          <div className="panel-header">
            <h2>Available Textbooks</h2>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => void loadListings(page)}
              disabled={isLoading}
            >
              Refresh
            </button>
          </div>

          {listError && (
            <div className="alert alert-error" role="alert">
              {listError}
            </div>
          )}

          {isLoading ? (
            <p className="empty-state">Loading listings...</p>
          ) : items.length === 0 ? (
            <p className="empty-state">
              No textbooks listed yet. Use the form to post the first book!
            </p>
          ) : (
            <div className="listings-list">
              {items.map((listing) => (
                <ListingCard
                  key={listing.id}
                  listing={listing}
                  isEditing={editingListing?.id === listing.id}
                  onEdit={(item) => void handleStartEdit(item)}
                  onDelete={(item) => void handleDelete(item)}
                />
              ))}
            </div>
          )}

          {totalPages > 1 && (
            <div className="pagination">
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                disabled={page <= 1 || isLoading}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                Previous
              </button>
              <span className="pagination-info">
                Page {page} of {totalPages}
              </span>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                disabled={page >= totalPages || isLoading}
                onClick={() => setPage((p) => p + 1)}
              >
                Next
              </button>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
