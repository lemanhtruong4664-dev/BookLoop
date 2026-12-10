import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Pencil,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import {
  deleteListing,
  fetchListingById,
  updateListing,
  updateListingStatus,
} from '../api/listings';
import { BookCover } from '../components/BookCover';
import {
  CONDITION_LABELS,
  formatPriceVnd,
  formatRelativeAge,
} from '../components/ListingCard';
import { ListingForm } from '../components/ListingForm';
import { SiteHeader } from '../components/SiteHeader';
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
        <div className="flex flex-wrap items-center gap-s3">
          <span className="rounded-xl border border-accent-line bg-accent-tint px-s3 py-s2 text-sm font-semibold text-ink break-all">
            {current.contactInfo}
          </span>
          {!isSold && (
            <button
              type="button"
              className="inline-flex cursor-pointer items-center gap-s2 rounded-xl bg-accent-dark px-s3 py-s2 text-sm font-semibold text-on-dark shadow-xs transition hover:bg-accent-darker"
              onClick={() => void handleCopyContact()}
              aria-live="polite"
            >
              {copyState === 'copied' ? (
                <Check className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Copy className="h-4 w-4" aria-hidden="true" />
              )}
              {copyState === 'copied'
                ? 'Copied!'
                : copyState === 'error'
                  ? 'Copy failed'
                  : 'Copy Contact'}
            </button>
          )}
          {isSold && isOwner && (
            <span className="text-xs text-ink-muted">
              Only you can see this while the listing is sold.
            </span>
          )}
        </div>
      );
    }

    if (isSold) {
      return (
        <p className="m-0 text-sm text-ink-muted">
          Hidden — this textbook has been sold.
        </p>
      );
    }

    if (!currentUser) {
      return (
        <div className="flex flex-wrap items-center gap-s3">
          <button
            type="button"
            className="cursor-pointer bg-transparent p-0 text-sm font-semibold text-accent-dark transition hover:text-accent-darker hover:underline"
            onClick={onNavigateLogin}
          >
            Sign in to view seller contact
          </button>
        </div>
      );
    }

    return <p className="m-0 text-sm text-ink-muted">Contact unavailable.</p>;
  }

  function renderBody() {
    if (isAuthLoading || (isLoading && !listing)) {
      return (
        <p
          className="m-0 py-s6 text-center text-sm text-ink-muted"
          role="status"
          aria-live="polite"
        >
          Loading listing...
        </p>
      );
    }

    if (loadError || !listing) {
      const notFound = /not found/i.test(loadError ?? '');
      return (
        <div className="flex flex-col items-center justify-center py-s6 text-center">
          <p className="mt-0 mb-s4 text-sm text-ink-secondary">
            {notFound
              ? 'This listing does not exist or has been deleted.'
              : loadError ?? 'Failed to load listing'}
          </p>
          <button
            type="button"
            className="cursor-pointer rounded-xl border border-line bg-card px-s4 py-s2 text-sm font-semibold text-ink-secondary transition hover:bg-canvas"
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
      <article className="space-y-s5">
        <div className="grid grid-cols-1 gap-s5 md:grid-cols-[240px_1fr]">
          <BookCover
            title={listing.title}
            courseCode={listing.courseCode}
            size="detail"
            isSold={isSold}
            showCourseBadge={false}
          />

          <div className="flex flex-col justify-between space-y-s4">
            <div className="space-y-s3">
              <div className="flex flex-wrap items-center justify-between gap-s2">
                <div className="flex flex-wrap items-center gap-s2">
                  <span
                    className={`inline-flex items-center rounded-full px-s3 py-s1 text-xs font-semibold ${
                      isSold
                        ? 'bg-line text-ink-secondary'
                        : 'bg-ok-bg text-ok-ink ring-1 ring-ok-line'
                    }`}
                  >
                    {isSold ? 'Sold' : 'Available'}
                  </span>
                  <span className="inline-flex items-center rounded-full bg-accent-dark px-s3 py-s1 text-xs font-bold text-on-dark">
                    {listing.courseCode}
                  </span>
                  <span className="inline-flex items-center rounded-full bg-info-surface px-s3 py-s1 text-xs font-semibold text-info-ink ring-1 ring-info-line">
                    {CONDITION_LABELS[listing.condition] ?? listing.condition}
                  </span>
                  <span className="inline-flex items-center rounded-full bg-card-muted px-s3 py-s1 text-xs font-semibold text-ink-secondary">
                    {listing.bookType === 'ORIGINAL' ? 'Original' : 'Photocopy'}
                  </span>
                  {isStale && (
                    <span className="inline-flex items-center gap-s1 rounded-full bg-warn-bg px-s3 py-s1 text-xs font-semibold text-warn-ink ring-1 ring-warn-line">
                      <Clock className="h-3 w-3 shrink-0" aria-hidden="true" />
                      14+ days old — confirm availability
                    </span>
                  )}
                </div>
              </div>

              <h2 className="m-0 text-2xl font-extrabold tracking-tight text-ink">
                {listing.title}
              </h2>

              <div
                className={`text-2xl font-extrabold tracking-tight ${
                  isSold ? 'text-ink-muted' : 'text-ok-ink'
                }`}
              >
                {formatPriceVnd(listing.price)}
              </div>
            </div>

            <dl className="m-0 grid grid-cols-1 gap-x-s5 gap-y-s2 rounded-xl border border-line bg-canvas p-s4 text-sm sm:grid-cols-2">
              <div className="flex justify-between gap-s2 sm:block">
                <dt className="text-xs font-semibold text-ink-muted">
                  Course code
                </dt>
                <dd className="m-0 font-semibold text-ink">
                  {listing.courseCode}
                </dd>
              </div>
              <div className="flex justify-between gap-s2 sm:block">
                <dt className="text-xs font-semibold text-ink-muted">
                  Condition
                </dt>
                <dd className="m-0 font-semibold text-ink">
                  {CONDITION_LABELS[listing.condition] ?? listing.condition}
                </dd>
              </div>
              <div className="flex justify-between gap-s2 sm:block">
                <dt className="text-xs font-semibold text-ink-muted">
                  Book type
                </dt>
                <dd className="m-0 font-semibold text-ink">
                  {listing.bookType === 'ORIGINAL' ? 'Original' : 'Photocopy'}
                </dd>
              </div>
              <div className="flex justify-between gap-s2 sm:block">
                <dt className="text-xs font-semibold text-ink-muted">Price</dt>
                <dd className="m-0 font-semibold text-ink">
                  {formatPriceVnd(listing.price)}
                </dd>
              </div>
              <div className="flex justify-between gap-s2 sm:block">
                <dt className="text-xs font-semibold text-ink-muted">Seller</dt>
                <dd className="m-0 font-semibold text-ink">
                  {listing.sellerDisplayName ?? 'Unknown seller'}
                </dd>
              </div>
              <div className="flex justify-between gap-s2 sm:block">
                <dt className="text-xs font-semibold text-ink-muted">
                  Last updated
                </dt>
                <dd className="m-0 font-medium text-ink-secondary">
                  <time dateTime={listing.updatedAt}>{ageLabel}</time>
                </dd>
              </div>
            </dl>
          </div>
        </div>

        <section className="rounded-xl border border-line bg-card p-s4">
          <h3 className="mt-0 mb-s2 text-xs font-bold tracking-wider text-ink-muted uppercase">
            Notes
          </h3>
          {listing.notes ? (
            <p className="m-0 text-sm leading-relaxed text-ink-secondary whitespace-pre-wrap">
              {listing.notes}
            </p>
          ) : (
            <p className="m-0 text-sm text-ink-muted">
              No extra notes from the seller.
            </p>
          )}
        </section>

        <section className="rounded-xl border border-line bg-canvas p-s4">
          <h3 className="mt-0 mb-s3 text-xs font-bold tracking-wider text-ink-muted uppercase">
            Seller contact
          </h3>
          {renderContactSection(listing)}
        </section>

        {actionError && (
          <div
            className="rounded-xl border border-err-line bg-err-bg px-s3 py-s2 text-sm text-err-ink"
            role="alert"
          >
            {actionError}
          </div>
        )}

        {isOwner && (
          <div className="flex flex-wrap gap-s3 border-t border-line pt-s4">
            <button
              type="button"
              className={`inline-flex cursor-pointer items-center gap-s2 rounded-xl border px-s3 py-s2 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-60 ${
                isSold
                  ? 'border-accent-line bg-accent-tint text-accent-darker hover:bg-accent-pill'
                  : 'border-ok-line bg-ok-bg text-ok-ink hover:bg-ok-hover'
              }`}
              onClick={() => void handleToggleStatus()}
              disabled={isUpdatingStatus || isDeleting}
            >
              {isSold ? (
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
              ) : (
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              )}
              {isUpdatingStatus
                ? 'Updating...'
                : isSold
                  ? 'Reopen as Available'
                  : 'Mark as Sold'}
            </button>
            <button
              type="button"
              className="inline-flex cursor-pointer items-center gap-s2 rounded-xl border border-line bg-card px-s3 py-s2 text-sm font-semibold text-ink-secondary transition hover:bg-canvas disabled:cursor-not-allowed disabled:opacity-60"
              onClick={() => {
                setFormError(null);
                setIsEditing(true);
              }}
              disabled={isUpdatingStatus || isDeleting || isEditing}
            >
              <Pencil className="h-4 w-4" aria-hidden="true" />
              Edit
            </button>
            <button
              type="button"
              className="inline-flex cursor-pointer items-center gap-s2 rounded-xl border border-err-line bg-err-bg px-s3 py-s2 text-sm font-semibold text-err-ink transition hover:bg-err-hover disabled:cursor-not-allowed disabled:opacity-60"
              onClick={() => void handleDelete()}
              disabled={isUpdatingStatus || isDeleting}
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" />
              {isDeleting ? 'Deleting...' : 'Delete'}
            </button>
          </div>
        )}
      </article>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-canvas text-ink">
      <SiteHeader
        currentUser={currentUser}
        isAuthLoading={isAuthLoading}
        backButton={{
          label: '← Browse Textbooks',
          onClick: onNavigateHome,
        }}
        onNavigateHome={onNavigateHome}
        onNavigateMyListings={onNavigateMyListings}
        onNavigateLogin={onNavigateLogin}
        onNavigateRegister={onNavigateRegister}
        onLogout={onLogout}
      />

      <div className="mx-auto w-full max-w-6xl flex-1 px-s4 py-s5 sm:px-s5">
        <main
          id="main-content"
          className={
            isEditing && isOwner
              ? 'grid grid-cols-1 items-start gap-s5 lg:grid-cols-[360px_1fr]'
              : 'mx-auto max-w-4xl'
          }
        >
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
          <section className="rounded-2xl border border-line bg-card p-s5 shadow-xs">
            {renderBody()}
          </section>
        </main>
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
