import { useCallback, useEffect, useRef, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import {
  bumpListing,
  deleteListing,
  fetchListingById,
  fetchMyListings,
  updateListing,
  updateListingStatus,
} from '../api/listings';
import { ListingCard } from '../components/ListingCard';
import { ListingForm } from '../components/ListingForm';
import { SiteHeader } from '../components/SiteHeader';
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
  const [bumpingIds, setBumpingIds] = useState<Record<string, boolean>>({});
  const [refreshedId, setRefreshedId] = useState<string | null>(null);
  const refreshedTimerRef = useRef<number | null>(null);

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

  useEffect(() => () => {
    if (refreshedTimerRef.current !== null) window.clearTimeout(refreshedTimerRef.current);
  }, []);

  async function handleBump(listing: Listing) {
    setBumpingIds((prev) => ({ ...prev, [listing.id]: true }));
    setListError(null);
    try {
      const updated = await bumpListing(listing.id);
      setItems((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
      setRefreshedId(updated.id);
      if (refreshedTimerRef.current !== null) window.clearTimeout(refreshedTimerRef.current);
      refreshedTimerRef.current = window.setTimeout(() => {
        setRefreshedId((curr) => (curr === updated.id ? null : curr));
      }, 2500);
    } catch (err) {
      setListError(err instanceof Error ? err.message : 'Failed to refresh listing');
    } finally {
      setBumpingIds((prev) => {
        const next = { ...prev };
        delete next[listing.id];
        return next;
      });
    }
  }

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
    <div className="flex min-h-screen flex-col bg-canvas text-ink">
      <SiteHeader
        currentUser={currentUser}
        isAuthLoading={isAuthLoading}
        availableCount={currentUser ? availableCount : undefined}
        soldCount={currentUser ? soldCount : undefined}
        backButton={{
          label: '← Browse Textbooks',
          onClick: onNavigateHome,
        }}
        onNavigateHome={onNavigateHome}
        onNavigateLogin={onNavigateLogin}
        onNavigateRegister={onNavigateRegister}
        onLogout={onLogout}
      />

      <div className="mx-auto w-full max-w-6xl flex-1 px-s4 py-s5 sm:px-s5">
        {isAuthLoading ? (
          <main id="main-content" className="mx-auto max-w-4xl">
            <section className="rounded-2xl border border-line bg-card p-s5 shadow-xs">
              <p
                className="m-0 py-s6 text-center text-sm text-ink-muted"
                role="status"
                aria-live="polite"
              >
                Checking your session...
              </p>
            </section>
          </main>
        ) : !currentUser ? (
          <main id="main-content" className="mx-auto max-w-2xl">
            <section className="rounded-2xl border border-line bg-card p-s5 shadow-xs">
              <h2 className="mt-0 mb-s2 font-bold tracking-tight text-ink">
                Sign in to view My Listings
              </h2>
              <p className="mt-0 mb-s5 text-sm leading-relaxed text-ink-secondary">
                Sign in to manage your active and sold textbooks, mark handoffs
                as sold in one click, or reopen listings if a buyer no-shows.
              </p>
              <div className="flex flex-wrap gap-s2">
                <button
                  type="button"
                  className="cursor-pointer rounded-xl bg-accent-dark px-s4 py-s2 text-sm font-semibold text-on-dark shadow-sm transition hover:bg-accent-darker"
                  onClick={onNavigateLogin}
                >
                  Sign in
                </button>
                <button
                  type="button"
                  className="cursor-pointer rounded-xl border border-line bg-card px-s4 py-s2 text-sm font-semibold text-ink-secondary transition hover:bg-canvas"
                  onClick={onNavigateRegister}
                >
                  Create an account
                </button>
                <button
                  type="button"
                  className="cursor-pointer rounded-xl border border-line bg-card px-s4 py-s2 text-sm font-semibold text-ink-secondary transition hover:bg-canvas"
                  onClick={onNavigateHome}
                >
                  Browse available textbooks
                </button>
              </div>
            </section>
          </main>
        ) : (
          <main
            id="main-content"
            className={
              editingListing
                ? 'grid grid-cols-1 items-start gap-s5 lg:grid-cols-[360px_1fr]'
                : 'mx-auto max-w-4xl'
            }
          >
            {editingListing && (
              <ListingForm
                editingListing={editingListing}
                isSubmitting={isSubmittingEdit}
                errorMessage={formError}
                onSubmit={handleEditSubmit}
                onCancelEdit={handleCancelEdit}
              />
            )}

            <section className="rounded-2xl border border-line bg-card p-s5 shadow-xs">
              <div className="mb-s5 flex flex-wrap items-center justify-between gap-s3">
                <h2 className="m-0 font-bold tracking-tight text-ink">
                  My Listings ({items.length})
                </h2>
                <div className="flex flex-wrap items-center gap-s2">
                  <button
                    type="button"
                    className="cursor-pointer rounded-lg bg-accent-dark px-s3 py-s2 text-xs font-semibold text-on-dark shadow-xs transition hover:bg-accent-darker"
                    onClick={onNavigateHome}
                  >
                    + Post a Textbook
                  </button>
                  <button
                    type="button"
                    className="inline-flex cursor-pointer items-center gap-s2 rounded-lg border border-line bg-card px-s3 py-s2 text-xs font-semibold text-ink-secondary transition hover:bg-canvas disabled:cursor-not-allowed disabled:opacity-60"
                    onClick={() => void loadMyListings()}
                    disabled={isLoading}
                  >
                    <RefreshCw
                      className={`h-3.5 w-3.5 ${isLoading ? 'animate-spin' : ''}`}
                      aria-hidden="true"
                    />
                    Refresh
                  </button>
                </div>
              </div>

              {listError && (
                <div
                  className="mb-s4 rounded-xl border border-err-line bg-err-bg px-s3 py-s2 text-sm text-err-ink"
                  role="alert"
                >
                  {listError}
                </div>
              )}

              {isLoading ? (
                <p
                  className="m-0 py-s6 text-center text-sm text-ink-muted"
                  role="status"
                  aria-live="polite"
                >
                  Loading your listings...
                </p>
              ) : items.length === 0 ? (
                <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-line bg-canvas px-s4 py-s6 text-center">
                  <p className="mt-0 mb-s4 text-sm text-ink-secondary">
                    You have not posted any textbooks yet.
                  </p>
                  <button
                    type="button"
                    className="cursor-pointer rounded-xl bg-accent-dark px-s4 py-s2 text-sm font-semibold text-on-dark shadow-xs transition hover:bg-accent-darker"
                    onClick={onNavigateHome}
                  >
                    Post your first textbook
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-s4 sm:grid-cols-2">
                  {items.map((listing) => (
                    <ListingCard
                      key={listing.id}
                      listing={listing}
                      isEditing={editingListing?.id === listing.id}
                      canManage={true}
                      isAuthenticated={true}
                      showStatusBadge={true}
                      isUpdatingStatus={updatingStatusId === listing.id}
                      isBumping={Boolean(bumpingIds[listing.id])}
                      isRecentlyBumped={refreshedId === listing.id}
                      onToggleStatus={(item) => void handleToggleStatus(item)}
                      onBump={(item) => void handleBump(item)}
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

      <footer className="mt-auto border-t border-line bg-card/80">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-s2 px-s4 py-s4 text-xs text-ink-muted sm:px-s5">
          <span className="font-bold text-ink-secondary">BookLoop</span>
          <span>Second-hand textbook exchange for FPT University Da Nang</span>
        </div>
      </footer>
    </div>
  );
}
