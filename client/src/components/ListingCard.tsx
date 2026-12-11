import { Clock, Pencil, RefreshCw, RotateCcw, CheckCircle2, Trash2 } from 'lucide-react';
import type { Listing, ListingCondition } from '../types/listing';
import { BookCover } from './BookCover';

interface ListingCardProps {
  listing: Listing;
  isEditing: boolean;
  canManage: boolean;
  isAuthenticated: boolean;
  showStatusBadge?: boolean;
  isUpdatingStatus?: boolean;
  isBumping?: boolean;
  isRecentlyBumped?: boolean;
  onSignIn?: () => void;
  onToggleStatus?: (listing: Listing) => void;
  onBump?: (listing: Listing) => void;
  /** When provided, the title links to the listing detail page (/listings/:id). */
  onOpenDetail?: (listing: Listing) => void;
  onEdit: (listing: Listing) => void;
  onDelete: (listing: Listing) => void;
}

export const CONDITION_LABELS: Record<ListingCondition, string> = {
  LIKE_NEW: 'Like New',
  GOOD: 'Good',
  FAIR: 'Fair',
};

const FOURTEEN_DAYS_MS = 14 * 24 * 60 * 60 * 1000;

export function formatPriceVnd(price: number): string {
  if (price === 0) {
    return 'Free';
  }
  return `${price.toLocaleString('vi-VN')} VND`;
}

export function formatRelativeAge(
  isoDate: string,
  status: Listing['status'] = 'AVAILABLE',
  nowMs: number = Date.now()
): { label: string; isStale: boolean } {
  const updatedMs = new Date(isoDate).getTime();
  if (Number.isNaN(updatedMs)) {
    return { label: '', isStale: false };
  }

  const rawDiffMs = nowMs - updatedMs;
  const isStale = status === 'AVAILABLE' && rawDiffMs > FOURTEEN_DAYS_MS;
  const diffMs = Math.max(0, rawDiffMs);

  const minutes = Math.floor(diffMs / 60_000);
  if (minutes < 1) return { label: 'Updated just now', isStale };
  if (minutes < 60) return { label: `Updated ${minutes}m ago`, isStale };

  const hours = Math.floor(minutes / 60);
  if (hours < 24) return { label: `Updated ${hours}h ago`, isStale };

  const days = Math.floor(hours / 24);
  return { label: `Updated ${days}d ago`, isStale };
}

export function ListingCard({
  listing,
  isEditing,
  canManage,
  isAuthenticated,
  showStatusBadge = false,
  isUpdatingStatus = false,
  isBumping = false,
  isRecentlyBumped = false,
  onSignIn,
  onToggleStatus,
  onBump,
  onOpenDetail,
  onEdit,
  onDelete,
}: ListingCardProps) {
  const { label: ageLabel, isStale } = formatRelativeAge(
    listing.updatedAt,
    listing.status
  );

  function renderContactInfo() {
    if (listing.contactInfo) {
      return (
        <span className="font-medium text-ink break-all">
          {listing.contactInfo}
        </span>
      );
    }

    if (isAuthenticated && listing.status === 'SOLD') {
      return <span className="text-ink-muted">Hidden (listing sold)</span>;
    }

    if (!isAuthenticated && onSignIn) {
      return (
        <button
          type="button"
          className="relative z-10 cursor-pointer bg-transparent p-0 font-semibold text-accent-dark transition hover:text-accent-darker hover:underline"
          onClick={onSignIn}
        >
          Sign in to view seller contact
        </button>
      );
    }

    return <span className="text-ink-muted">Sign in to view seller contact</span>;
  }

  const isSold = listing.status === 'SOLD';
  const shouldShowStatusBadge = showStatusBadge || isSold;

  return (
    <article
      className={`group relative flex flex-col overflow-hidden rounded-2xl border bg-card shadow-xs transition duration-200 hover:-translate-y-0.5 hover:shadow-md ${
        isEditing
          ? 'border-accent-brand ring-2 ring-accent-line'
          : isSold
            ? 'border-line bg-canvas'
            : 'border-line hover:border-accent-line'
      }`}
    >
      <BookCover
        title={listing.title}
        courseCode={listing.courseCode}
        isSold={isSold}
        showCourseBadge={true}
      />

      <div className="flex flex-1 flex-col p-s4">
        <div className="mb-s2 flex flex-wrap items-center justify-between gap-s2">
          <div className="flex flex-wrap items-center gap-s2">
            {shouldShowStatusBadge && (
              <span
                className={`inline-flex items-center rounded-full px-s2 py-s1 text-xs font-semibold ${
                  isSold
                    ? 'bg-line text-ink-secondary'
                    : 'bg-ok-bg text-ok-ink ring-1 ring-ok-line'
                }`}
              >
                {isSold ? 'Sold' : 'Available'}
              </span>
            )}
            <span className="inline-flex items-center rounded-full bg-info-surface px-s2 py-s1 text-xs font-semibold text-info-ink ring-1 ring-info-line">
              {CONDITION_LABELS[listing.condition] ?? listing.condition}
            </span>
            <span className="inline-flex items-center rounded-full bg-card-muted px-s2 py-s1 text-xs font-semibold text-ink-secondary">
              {listing.bookType === 'ORIGINAL' ? 'Original' : 'Photocopy'}
            </span>
          </div>

          <div
            className={`text-base font-extrabold tracking-tight ${
              isSold ? 'text-ink-muted' : 'text-ok-ink'
            }`}
          >
            {formatPriceVnd(listing.price)}
          </div>
        </div>

        <h3 className="m-0 mb-s2 text-base font-bold leading-snug text-ink">
          {onOpenDetail ? (
            <a
              className="text-inherit no-underline transition after:absolute after:inset-0 after:content-[''] hover:text-accent-dark hover:underline focus-visible:text-accent-dark focus-visible:underline"
              href={`/listings/${encodeURIComponent(listing.id)}`}
              onClick={(event) => {
                // Let the browser handle new-tab / modified clicks natively.
                if (
                  event.button !== 0 ||
                  event.metaKey ||
                  event.ctrlKey ||
                  event.shiftKey ||
                  event.altKey
                ) {
                  return;
                }
                event.preventDefault();
                onOpenDetail(listing);
              }}
            >
              {listing.title}
            </a>
          ) : (
            listing.title
          )}
        </h3>

        {isStale && (
          <div className="mb-s2">
            <span className="inline-flex items-center gap-s1 rounded-full bg-warn-bg px-s2 py-s1 text-xs font-semibold text-warn-ink ring-1 ring-warn-line">
              <Clock className="h-3 w-3 shrink-0" aria-hidden="true" />
              14+ days old — confirm availability
            </span>
          </div>
        )}

        {listing.notes && (
          <p className="m-0 mb-s3 line-clamp-2 text-sm leading-relaxed text-ink-secondary whitespace-pre-wrap">
            {listing.notes}
          </p>
        )}

        <div className="mt-auto space-y-s2 border-t border-dashed border-line pt-s3 text-xs text-ink-secondary">
          <div className="flex flex-wrap items-baseline gap-s1">
            <strong className="font-semibold text-ink">Contact:</strong>{' '}
            {renderContactInfo()}
          </div>

          <div className="flex items-center justify-between gap-s2 pt-s1">
            {listing.sellerDisplayName ? (
              <div className="flex min-w-0 items-center gap-s2">
                <span
                  className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-accent-pill text-[11px] font-bold text-accent-darker"
                  aria-hidden="true"
                >
                  {listing.sellerDisplayName.charAt(0).toUpperCase()}
                </span>
                <span className="truncate text-xs text-ink-secondary">
                  Seller:{' '}
                  <strong className="font-semibold text-ink">
                    {listing.sellerDisplayName}
                  </strong>
                </span>
              </div>
            ) : (
              <span />
            )}
            <span className="shrink-0 text-xs text-ink-muted">{ageLabel}</span>
          </div>
        </div>

        {canManage && (
          <div className="relative z-10 mt-s3 flex flex-wrap gap-s2 border-t border-line pt-s3">
            {onToggleStatus && (
              <button
                type="button"
                className={`inline-flex cursor-pointer items-center gap-s2 rounded-lg border px-s3 py-s1 text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-60 ${
                  isSold
                    ? 'border-accent-line bg-accent-tint text-accent-darker hover:bg-accent-pill'
                    : 'border-ok-line bg-ok-bg text-ok-ink hover:bg-ok-hover'
                }`}
                onClick={() => onToggleStatus(listing)}
                disabled={isUpdatingStatus || isBumping}
              >
                {isSold ? (
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                {isUpdatingStatus
                  ? 'Updating...'
                  : isSold
                    ? 'Reopen as Available'
                    : 'Mark as Sold'}
              </button>
            )}
            {onBump && !isSold && (
              <button
                type="button"
                className={`inline-flex cursor-pointer items-center gap-s2 rounded-lg border px-s3 py-s1 text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-60 ${
                  isRecentlyBumped
                    ? 'border-ok-line bg-ok-bg text-ok-ink'
                    : 'border-info-line bg-info-surface text-info-ink hover:bg-canvas'
                }`}
                onClick={() => onBump(listing)}
                disabled={isUpdatingStatus || isBumping}
              >
                <RefreshCw className={`h-3.5 w-3.5 ${isBumping ? 'animate-spin' : ''}`} aria-hidden="true" />
                {isBumping ? 'Refreshing...' : isRecentlyBumped ? 'Refreshed!' : 'Still Available'}
              </button>
            )}
            <button
              type="button"
              className="inline-flex cursor-pointer items-center gap-s1 rounded-lg border border-line bg-card px-s3 py-s1 text-xs font-semibold text-ink-secondary transition hover:bg-canvas disabled:cursor-not-allowed disabled:opacity-60"
              onClick={() => onEdit(listing)}
              disabled={isUpdatingStatus || isBumping}
            >
              <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
              Edit
            </button>
            <button
              type="button"
              className="inline-flex cursor-pointer items-center gap-s1 rounded-lg border border-err-line bg-err-bg px-s3 py-s1 text-xs font-semibold text-err-ink transition hover:bg-err-hover disabled:cursor-not-allowed disabled:opacity-60"
              onClick={() => onDelete(listing)}
              disabled={isUpdatingStatus || isBumping}
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              Delete
            </button>
          </div>
        )}
      </div>
    </article>
  );
}
