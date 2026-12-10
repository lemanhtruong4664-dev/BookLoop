import type { Listing, ListingCondition } from '../types/listing';

interface ListingCardProps {
  listing: Listing;
  isEditing: boolean;
  canManage: boolean;
  isAuthenticated: boolean;
  showStatusBadge?: boolean;
  isUpdatingStatus?: boolean;
  onSignIn?: () => void;
  onToggleStatus?: (listing: Listing) => void;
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
  onSignIn,
  onToggleStatus,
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
      return listing.contactInfo;
    }

    if (isAuthenticated && listing.status === 'SOLD') {
      return 'Hidden (listing sold)';
    }

    if (!isAuthenticated && onSignIn) {
      return (
        <button type="button" className="btn-link" onClick={onSignIn}>
          Sign in to view seller contact
        </button>
      );
    }

    return 'Sign in to view seller contact';
  }

  const isSold = listing.status === 'SOLD';
  const shouldShowStatusBadge = showStatusBadge || isSold;
  const cardClassNames = [
    'listing-card',
    isSold ? 'listing-card-sold' : '',
    isEditing ? 'listing-card-editing' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <article className={cardClassNames}>
      <div className="listing-card-top">
        <div className="badge-group">
          {shouldShowStatusBadge && (
            <span
              className={`badge ${
                isSold ? 'badge-status-sold' : 'badge-status-available'
              }`}
            >
              {isSold ? 'Sold' : 'Available'}
            </span>
          )}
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

      <h3 className="listing-title">
        {onOpenDetail ? (
          <a
            className="listing-title-link"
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

      {listing.notes && <p className="listing-notes">{listing.notes}</p>}

      <div className="listing-meta">
        <span>
          <strong>Contact:</strong> {renderContactInfo()}
        </span>
        <span className="listing-age">{ageLabel}</span>
      </div>

      {listing.sellerDisplayName && (
        <div className="listing-seller">
          Seller: <strong>{listing.sellerDisplayName}</strong>
        </div>
      )}

      {canManage && (
        <div className="listing-actions">
          {onToggleStatus && (
            <button
              type="button"
              className={`btn btn-sm ${
                isSold ? 'btn-status-reopen' : 'btn-status-sold'
              }`}
              onClick={() => onToggleStatus(listing)}
              disabled={isUpdatingStatus}
            >
              {isUpdatingStatus
                ? 'Updating...'
                : isSold
                  ? 'Reopen as Available'
                  : 'Mark as Sold'}
            </button>
          )}
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => onEdit(listing)}
            disabled={isUpdatingStatus}
          >
            Edit
          </button>
          <button
            type="button"
            className="btn btn-danger btn-sm"
            onClick={() => onDelete(listing)}
            disabled={isUpdatingStatus}
          >
            Delete
          </button>
        </div>
      )}
    </article>
  );
}
