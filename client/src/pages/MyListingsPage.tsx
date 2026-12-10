import { useCallback, useEffect, useState } from 'react';
import {
  deleteListing,
  fetchListingById,
  fetchMyListings,
  updateListing,
  updateListingStatus,
} from '../api/listings';
import { ListingCard } from '../components/ListingCard';
import { ListingForm } from '../components/ListingForm';
import type { AuthUser } from '../types/auth';
import type { Listing, ListingInput } from '../types/listing';

interface MyListingsPageProps {
  currentUser: AuthUser | null;
  isAuthLoading: boolean;
  onNavigateHome: () => void;
  onNavigateLogin: () => void;
  onNavigateRegister: () => void;
  onNavigateListing?: (id: string) => void;
  onLogout: () => void;
}

export function MyListingsPage({
  currentUser,
  isAuthLoading,
  onNavigateHome,
  onNavigateLogin,
  onNavigateRegister,
  onNavigateListing,
  onLogout,
}: MyListingsPageProps) {
  const [items, setItems] = useState<Listing[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [listError, setListError] = useState<string | null>(null);
  const [updatingStatusId, setUpdatingStatusId] = useState<string | null>(null);

  const [editingListing, setEditingListing] = useState<Listing | null>(null);
  const [isSubmittingEdit, setIsSubmittingEdit] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const currentUserId = currentUser?.id ?? null;

  const loadMyListings = useCallback(async (signal?: AbortSignal) => {
    setIsLoading(true);
    setListError(null);
    try {
      const data = await fetchMyListings(signal);
      if (signal?.aborted) {
        return;
      }
      setItems(data);
    } catch (err) {
      if (
        signal?.aborted ||
        (err instanceof DOMException && err.name === 'AbortError')
      ) {
        return;
      }
      setListError(
        err instanceof Error ? err.message : 'Failed to load your listings'
      );
    } finally {
      if (!signal?.aborted) {
        setIsLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    if (isAuthLoading) {
      return;
    }

    if (!currentUserId) {
      setItems([]);
      setEditingListing(null);
      setFormError(null);
      setListError(null);
      setIsLoading(false);
      return;
    }

    const controller = new AbortController();
    void loadMyListings(controller.signal);
    return () => {
      controller.abort();
    };
  }, [currentUserId, isAuthLoading, loadMyListings]);

  async function handleToggleStatus(listing: Listing) {
    const nextStatus = listing.status === 'AVAILABLE' ? 'SOLD' : 'AVAILABLE';
    setUpdatingStatusId(listing.id);
    setListError(null);
    try {
      const updated = await updateListingStatus(listing.id, nextStatus);
      if (editingListing?.id === listing.id) {
        setEditingListing(updated);
      }
      await loadMyListings();
    } catch (err) {
      setListError(
        err instanceof Error ? err.message : 'Failed to update listing status'
      );
    } finally {
      setUpdatingStatusId(null);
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

  async function handleEditSubmit(input: ListingInput): Promise<boolean> {
    if (!editingListing) {
      return false;
    }

    setIsSubmittingEdit(true);
    setFormError(null);
    try {
      await updateListing(editingListing.id, input);
      setEditingListing(null);
      await loadMyListings();
      return true;
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'Failed to save listing changes'
      );
      return false;
    } finally {
      setIsSubmittingEdit(false);
    }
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
      await loadMyListings();
    } catch (err) {
      setListError(
        err instanceof Error ? err.message : 'Failed to delete listing'
      );
    }
  }

  const availableCount = items.filter((item) => item.status === 'AVAILABLE').length;
  const soldCount = items.filter((item) => item.status === 'SOLD').length;

  return (
    <div className="page-container">
      <header className="site-header">
        <div>
          <h1>BookLoop</h1>
          <p className="subtitle">
            FPT University (Da Nang) – Second-Hand Campus Textbook Exchange
          </p>
        </div>
        <div className="header-right">
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={onNavigateHome}
          >
            ← Browse Textbooks
          </button>
          {currentUser && (
            <>
              <span className="stats-pill">{availableCount} available</span>
              <span className="stats-pill-muted">{soldCount} sold</span>
            </>
          )}
          <div className="auth-bar">
            {isAuthLoading ? (
              <span className="auth-status-muted">Checking session...</span>
            ) : currentUser ? (
              <>
                <span className="auth-user-chip" title={currentUser.email}>
                  {currentUser.displayName}
                </span>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={onLogout}
                >
                  Log out
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={onNavigateLogin}
                >
                  Sign in
                </button>
                <button
                  type="button"
                  className="btn btn-primary btn-sm btn-inline"
                  onClick={onNavigateRegister}
                >
                  Register
                </button>
              </>
            )}
          </div>
        </div>
      </header>

      {isAuthLoading ? (
        <main className="my-listings-single">
          <section className="panel">
            <p className="empty-state">Checking your session...</p>
          </section>
        </main>
      ) : !currentUser ? (
        <main className="my-listings-single">
          <section className="panel">
            <div className="panel-header">
              <h2>Sign in to view My Listings</h2>
            </div>
            <p className="guest-prompt-text">
              Sign in to manage your active and sold textbooks, mark handoffs as
              sold in one click, or reopen listings if a buyer no-shows.
            </p>
            <div className="guest-prompt-actions">
              <button
                type="button"
                className="btn btn-primary btn-inline"
                onClick={onNavigateLogin}
              >
                Sign in
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={onNavigateRegister}
              >
                Create an account
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={onNavigateHome}
              >
                Browse available textbooks
              </button>
            </div>
          </section>
        </main>
      ) : (
        <main className={editingListing ? 'main-grid' : 'my-listings-single'}>
          {editingListing && (
            <ListingForm
              editingListing={editingListing}
              isSubmitting={isSubmittingEdit}
              errorMessage={formError}
              onSubmit={handleEditSubmit}
              onCancelEdit={handleCancelEdit}
            />
          )}

          <section className="panel">
            <div className="panel-header">
              <h2>My Listings ({items.length})</h2>
              <div className="my-listings-header-actions">
                <button
                  type="button"
                  className="btn btn-primary btn-sm btn-inline"
                  onClick={onNavigateHome}
                >
                  + Post a Textbook
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => void loadMyListings()}
                  disabled={isLoading}
                >
                  Refresh
                </button>
              </div>
            </div>

            {listError && (
              <div className="alert alert-error" role="alert">
                {listError}
              </div>
            )}

            {isLoading ? (
              <p className="empty-state">Loading your listings...</p>
            ) : items.length === 0 ? (
              <div className="empty-state">
                <p>You have not posted any textbooks yet.</p>
                <button
                  type="button"
                  className="btn btn-primary btn-inline"
                  onClick={onNavigateHome}
                >
                  Post your first textbook
                </button>
              </div>
            ) : (
              <div className="listings-list">
                {items.map((listing) => (
                  <ListingCard
                    key={listing.id}
                    listing={listing}
                    isEditing={editingListing?.id === listing.id}
                    canManage={true}
                    isAuthenticated={true}
                    showStatusBadge={true}
                    isUpdatingStatus={updatingStatusId === listing.id}
                    onToggleStatus={(item) => void handleToggleStatus(item)}
                    onOpenDetail={
                      onNavigateListing
                        ? (item) => onNavigateListing(item.id)
                        : undefined
                    }
                    onEdit={(item) => void handleStartEdit(item)}
                    onDelete={(item) => void handleDelete(item)}
                  />
                ))}
              </div>
            )}
          </section>
        </main>
      )}
    </div>
  );
}
