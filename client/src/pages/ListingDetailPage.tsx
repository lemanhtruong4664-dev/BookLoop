import { useCallback, useEffect, useRef, useState } from 'react';
import {
  deleteListing,
  fetchListingById,
  updateListing,
  updateListingStatus,
} from '../api/listings';
import {
  CONDITION_LABELS,
  formatPriceVnd,
  formatRelativeAge,
} from '../components/ListingCard';
import { ListingForm } from '../components/ListingForm';
import type { AuthUser } from '../types/auth';
import type { Listing, ListingInput } from '../types/listing';

interface ListingDetailPageProps {
  listingId: string;
  currentUser: AuthUser | null;
  isAuthLoading: boolean;
  onNavigateHome: () => void;
  /** Should route to /login and return to /listings/:id after sign-in. */
  onNavigateLogin: () => void;
  /** Should route to /register and return to /listings/:id after sign-up. */
  onNavigateRegister: () => void;
  onNavigateMyListings?: () => void;
  onLogout: () => void;
}

type CopyState = 'idle' | 'copied' | 'error';

const COPIED_RESET_MS = 2000;

export function ListingDetailPage({
  listingId,
  currentUser,
  isAuthLoading,
  onNavigateHome,
  onNavigateLogin,
  onNavigateRegister,
  onNavigateMyListings,
  onLogout,
}: ListingDetailPageProps) {
  const [listing, setListing] = useState<Listing | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const [copyState, setCopyState] = useState<CopyState>('idle');
  const copyTimerRef = useRef<number | null>(null);

  const [isEditing, setIsEditing] = useState(false);
  const [isSubmittingEdit, setIsSubmittingEdit] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  const currentUserId = currentUser?.id ?? null;

  const loadListing = useCallback(
    async (signal?: AbortSignal) => {
      setIsLoading(true);
      setLoadError(null);
      try {
        const data = await fetchListingById(listingId, signal);
        if (signal?.aborted) {
          return;
        }
        setListing(data);
      } catch (err) {
        if (
          signal?.aborted ||
          (err instanceof DOMException && err.name === 'AbortError')
        ) {
          return;
        }
        setListing(null);
        setLoadError(
          err instanceof Error ? err.message : 'Failed to load listing'
        );
      } finally {
        if (!signal?.aborted) {
          setIsLoading(false);
        }
      }
    },
    [listingId]
  );

  // Re-fetch when the listing id or signed-in user changes, because
  // contactInfo visibility is decided server-side per viewer (US-04).
  useEffect(() => {
    if (isAuthLoading) {
      return;
    }
    const controller = new AbortController();
    void loadListing(controller.signal);
    return () => {
      controller.abort();
    };
  }, [loadListing, isAuthLoading, currentUserId]);

  // Reset transient UI state when navigating to a different listing or user.
  useEffect(() => {
    setIsEditing(false);
    setFormError(null);
    setActionError(null);
    setCopyState('idle');
  }, [listingId, currentUserId]);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  const isOwner = Boolean(
    currentUser && listing?.ownerId && listing.ownerId === currentUser.id
  );

  async function handleCopyContact() {
    if (!listing?.contactInfo) {
      return;
    }
    try {
      if (!navigator.clipboard?.writeText) {
        throw new Error('Clipboard not available');
      }
      await navigator.clipboard.writeText(listing.contactInfo);
      setCopyState('copied');
    } catch {
      setCopyState('error');
    }
    if (copyTimerRef.current !== null) {
      window.clearTimeout(copyTimerRef.current);
    }
    copyTimerRef.current = window.setTimeout(() => {
      setCopyState('idle');
      copyTimerRef.current = null;
    }, COPIED_RESET_MS);
  }

  async function handleToggleStatus() {
    if (!listing) {
      return;
    }
    const nextStatus = listing.status === 'AVAILABLE' ? 'SOLD' : 'AVAILABLE';
    setIsUpdatingStatus(true);
    setActionError(null);
    try {
      await updateListingStatus(listing.id, nextStatus);
      await loadListing();
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'Failed to update listing status'
      );
    } finally {
      setIsUpdatingStatus(false);
    }
  }

  async function handleEditSubmit(input: ListingInput): Promise<boolean> {
    if (!listing) {
      return false;
    }
    setIsSubmittingEdit(true);
    setFormError(null);
    try {
      await updateListing(listing.id, input);
      setIsEditing(false);
      await loadListing();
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

  async function handleDelete() {
    if (!listing) {
      return;
    }
    const confirmed = window.confirm(
      `Permanently delete "${listing.title}" (${listing.courseCode})?`
    );
    if (!confirmed) {
      return;
    }
    setIsDeleting(true);
    setActionError(null);
    try {
      await deleteListing(listing.id);
      if (onNavigateMyListings) {
        onNavigateMyListings();
      } else {
        onNavigateHome();
      }
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'Failed to delete listing'
      );
      setIsDeleting(false);
    }
  }

  function renderContactSection(current: Listing) {
    const isSold = current.status === 'SOLD';

    if (current.contactInfo) {
      return (
        <div className="detail-contact">
          <span className="detail-contact-value">{current.contactInfo}</span>
          {!isSold && (
            <button
              type="button"
              className="btn btn-primary btn-sm btn-inline"
              onClick={() => void handleCopyContact()}
              aria-live="polite"
            >
              {copyState === 'copied'
                ? 'Copied!'
                : copyState === 'error'
                  ? 'Copy failed'
                  : 'Copy Contact'}
            </button>
          )}
          {isSold && isOwner && (
            <span className="detail-contact-hint">
              Only you can see this while the listing is sold.
            </span>
          )}
        </div>
      );
    }

    if (isSold) {
      return (
        <p className="detail-contact-hint">
          Hidden — this textbook has been sold.
        </p>
      );
    }

    if (!currentUser) {
      return (
        <div className="detail-contact">
          <button type="button" className="btn-link" onClick={onNavigateLogin}>
            Sign in to view seller contact
          </button>
        </div>
      );
    }

    return <p className="detail-contact-hint">Contact unavailable.</p>;
  }

  function renderBody() {
    if (isAuthLoading || (isLoading && !listing)) {
      return <p className="empty-state">Loading listing...</p>;
    }

    if (loadError || !listing) {
      const notFound = /not found/i.test(loadError ?? '');
      return (
        <div className="empty-state">
          <p>
            {notFound
              ? 'This listing does not exist or has been deleted.'
              : loadError ?? 'Failed to load listing'}
          </p>
          <button
            type="button"
            className="btn btn-secondary btn-inline"
            onClick={onNavigateHome}
          >
            Back to textbooks
          </button>
        </div>
      );
    }

    const isSold = listing.status === 'SOLD';
    const { label: ageLabel, isStale } = formatRelativeAge(
      listing.updatedAt,
      listing.status
    );

    return (
      <article className={`listing-detail${isSold ? ' listing-card-sold' : ''}`}>
        <div className="listing-card-top">
          <div className="badge-group">
            <span
              className={`badge ${
                isSold ? 'badge-status-sold' : 'badge-status-available'
              }`}
            >
              {isSold ? 'Sold' : 'Available'}
            </span>
            <span className="badge badge-course">{listing.courseCode}</span>
            <span className="badge badge-condition">
              {CONDITION_LABELS[listing.condition] ?? listing.condition}
            </span>
            <span className="badge badge-type">
              {listing.bookType === 'ORIGINAL' ? 'Original' : 'Photocopy'}
            </span>
            {isStale && (
              <span className="badge badge-stale">
                14+ days old — confirm availability
              </span>
            )}
          </div>
          <div className="listing-price">{formatPriceVnd(listing.price)}</div>
        </div>

        <h2 className="listing-detail-title">{listing.title}</h2>

        <dl className="detail-fields">
          <dt>Course code</dt>
          <dd>{listing.courseCode}</dd>
          <dt>Condition</dt>
          <dd>{CONDITION_LABELS[listing.condition] ?? listing.condition}</dd>
          <dt>Book type</dt>
          <dd>{listing.bookType === 'ORIGINAL' ? 'Original' : 'Photocopy'}</dd>
          <dt>Price</dt>
          <dd>{formatPriceVnd(listing.price)}</dd>
          <dt>Seller</dt>
          <dd>{listing.sellerDisplayName ?? 'Unknown seller'}</dd>
          <dt>Last updated</dt>
          <dd>
            <time dateTime={listing.updatedAt}>{ageLabel}</time>
          </dd>
        </dl>

        <section className="detail-section">
          <h3>Notes</h3>
          {listing.notes ? (
            <p className="listing-notes">{listing.notes}</p>
          ) : (
            <p className="detail-contact-hint">No extra notes from the seller.</p>
          )}
        </section>

        <section className="detail-section">
          <h3>Seller contact</h3>
          {renderContactSection(listing)}
        </section>

        {actionError && (
          <div className="alert alert-error" role="alert">
            {actionError}
          </div>
        )}

        {isOwner && (
          <div className="listing-actions">
            <button
              type="button"
              className={`btn btn-sm ${
                isSold ? 'btn-status-reopen' : 'btn-status-sold'
              }`}
              onClick={() => void handleToggleStatus()}
              disabled={isUpdatingStatus || isDeleting}
            >
              {isUpdatingStatus
                ? 'Updating...'
                : isSold
                  ? 'Reopen as Available'
                  : 'Mark as Sold'}
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => {
                setFormError(null);
                setIsEditing(true);
              }}
              disabled={isUpdatingStatus || isDeleting || isEditing}
            >
              Edit
            </button>
            <button
              type="button"
              className="btn btn-danger btn-sm"
              onClick={() => void handleDelete()}
              disabled={isUpdatingStatus || isDeleting}
            >
              {isDeleting ? 'Deleting...' : 'Delete'}
            </button>
          </div>
        )}
      </article>
    );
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
        <div className="header-right">
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={onNavigateHome}
          >
            ← Browse Textbooks
          </button>
          <div className="auth-bar">
            {isAuthLoading ? (
              <span className="auth-status-muted">Checking session...</span>
            ) : currentUser ? (
              <>
                {onNavigateMyListings && (
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={onNavigateMyListings}
                  >
                    My Listings
                  </button>
                )}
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

      <main className={isEditing && isOwner ? 'main-grid' : 'my-listings-single'}>
        {isEditing && isOwner && listing && (
          <ListingForm
            editingListing={listing}
            isSubmitting={isSubmittingEdit}
            errorMessage={formError}
            onSubmit={handleEditSubmit}
            onCancelEdit={() => {
              setIsEditing(false);
              setFormError(null);
            }}
          />
        )}
        <section className="panel">{renderBody()}</section>
      </main>
    </div>
  );
}
