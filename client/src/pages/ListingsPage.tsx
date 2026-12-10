import { useCallback, useEffect, useState } from 'react';
import {
  createListing,
  deleteListing,
  fetchListingById,
  fetchListings,
  updateListing,
} from '../api/listings';
import { ListingCard } from '../components/ListingCard';
import {
  ListingFilters,
  normalizeCourseChipQuery,
} from '../components/ListingFilters';
import { ListingForm } from '../components/ListingForm';
import type { AuthUser } from '../types/auth';
import type {
  BookType,
  Listing,
  ListingCondition,
  ListingInput,
  ListingSortOption,
} from '../types/listing';

interface ListingsPageProps {
  currentUser?: AuthUser | null;
  isAuthLoading?: boolean;
  onNavigateLogin?: () => void;
  onNavigateRegister?: () => void;
  onNavigateMyListings?: () => void;
  onNavigateListing?: (id: string) => void;
  onLogout?: () => void;
}

const VALID_CONDITIONS = new Set<ListingCondition>([
  'LIKE_NEW',
  'GOOD',
  'FAIR',
]);
const VALID_BOOK_TYPES = new Set<BookType>(['ORIGINAL', 'PHOTOCOPY']);
const VALID_SORT_OPTIONS = new Set<ListingSortOption>([
  'newest',
  'price_asc',
  'price_desc',
]);

interface UrlFilterState {
  q: string;
  condition: ListingCondition | '';
  bookType: BookType | '';
  maxPrice: string;
  sort: ListingSortOption;
  page: number;
}

function parseMaxPriceInput(
  raw: string
):
  | { valid: true; value: number | undefined }
  | { valid: false; error: string } {
  const trimmed = raw.trim();
  if (trimmed === '') {
    return { valid: true, value: undefined };
  }
  const parsed = Number(trimmed);
  if (!Number.isInteger(parsed) || parsed < 0) {
    return {
      valid: false,
      error: 'Max price must be an integer greater than or equal to 0',
    };
  }
  return { valid: true, value: parsed };
}

function parseFiltersFromSearch(search: string): UrlFilterState {
  const params = new URLSearchParams(search);

  const rawQ = params.get('q') ?? '';
  const q = rawQ.trim() === '' ? '' : rawQ.trim();

  const rawCondition = params.get('condition') ?? '';
  const condition: ListingCondition | '' = VALID_CONDITIONS.has(
    rawCondition as ListingCondition
  )
    ? (rawCondition as ListingCondition)
    : '';

  const rawBookType = params.get('bookType') ?? '';
  const bookType: BookType | '' = VALID_BOOK_TYPES.has(rawBookType as BookType)
    ? (rawBookType as BookType)
    : '';

  const rawMaxPrice = (params.get('maxPrice') ?? '').trim();
  let maxPrice = '';
  if (/^\d+$/.test(rawMaxPrice)) {
    const parsed = Number(rawMaxPrice);
    if (Number.isSafeInteger(parsed) && parsed >= 0) {
      maxPrice = String(parsed);
    }
  }

  const rawSort = params.get('sort') ?? '';
  const sort: ListingSortOption = VALID_SORT_OPTIONS.has(
    rawSort as ListingSortOption
  )
    ? (rawSort as ListingSortOption)
    : 'newest';

  const rawPage = (params.get('page') ?? '').trim();
  let page = 1;
  if (/^\d+$/.test(rawPage)) {
    const parsedPage = Number(rawPage);
    if (Number.isSafeInteger(parsedPage) && parsedPage >= 1) {
      page = parsedPage;
    }
  }

  return { q, condition, bookType, maxPrice, sort, page };
}

function buildListingsSearch(state: UrlFilterState): string {
  const params = new URLSearchParams();

  const trimmedQ = state.q.trim();
  if (trimmedQ) {
    params.set('q', trimmedQ);
  }
  if (state.condition) {
    params.set('condition', state.condition);
  }
  if (state.bookType) {
    params.set('bookType', state.bookType);
  }
  const parsedMaxPrice = parseMaxPriceInput(state.maxPrice);
  if (parsedMaxPrice.valid && parsedMaxPrice.value !== undefined) {
    params.set('maxPrice', String(parsedMaxPrice.value));
  }
  if (state.sort !== 'newest') {
    params.set('sort', state.sort);
  }
  if (state.page > 1) {
    params.set('page', String(state.page));
  }

  const query = params.toString();
  return query ? `?${query}` : '';
}

export function ListingsPage({
  currentUser = null,
  isAuthLoading = false,
  onNavigateLogin,
  onNavigateRegister,
  onNavigateMyListings,
  onNavigateListing,
  onLogout,
}: ListingsPageProps = {}) {
  const [initialUrlState] = useState<UrlFilterState>(() =>
    parseFiltersFromSearch(window.location.search)
  );

  const [items, setItems] = useState<Listing[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(initialUrlState.page);
  const [totalPages, setTotalPages] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [listError, setListError] = useState<string | null>(null);

  const [qInput, setQInput] = useState(initialUrlState.q);
  const [appliedQ, setAppliedQ] = useState(initialUrlState.q);
  const [condition, setCondition] = useState<ListingCondition | ''>(
    initialUrlState.condition
  );
  const [bookType, setBookType] = useState<BookType | ''>(
    initialUrlState.bookType
  );
  const [maxPriceInput, setMaxPriceInput] = useState(initialUrlState.maxPrice);
  const [appliedMaxPriceInput, setAppliedMaxPriceInput] = useState(
    initialUrlState.maxPrice
  );
  const [sort, setSort] = useState<ListingSortOption>(initialUrlState.sort);

  const [editingListing, setEditingListing] = useState<Listing | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const currentUserId = currentUser?.id ?? null;

  useEffect(() => {
    if (!currentUserId) {
      setEditingListing(null);
      setFormError(null);
    }
  }, [currentUserId]);

  const hasActiveFilters =
    qInput.trim() !== '' ||
    condition !== '' ||
    bookType !== '' ||
    maxPriceInput.trim() !== '' ||
    sort !== 'newest';

  useEffect(() => {
    if (qInput === appliedQ && maxPriceInput === appliedMaxPriceInput) {
      return;
    }
    const timer = window.setTimeout(() => {
      setAppliedQ(qInput);
      setAppliedMaxPriceInput(maxPriceInput);
      setPage(1);
    }, 250);
    return () => {
      window.clearTimeout(timer);
    };
  }, [qInput, maxPriceInput, appliedQ, appliedMaxPriceInput]);

  const loadListings = useCallback(
    async (targetPage: number, signal?: AbortSignal) => {
      const parsedMaxPrice = parseMaxPriceInput(appliedMaxPriceInput);
      if (!parsedMaxPrice.valid) {
        setListError(parsedMaxPrice.error);
        setIsLoading(false);
        return;
      }

      setIsLoading(true);
      setListError(null);
      try {
        const data = await fetchListings(
          {
            page: targetPage,
            q: appliedQ.trim() || undefined,
            condition: condition || undefined,
            bookType: bookType || undefined,
            maxPrice: parsedMaxPrice.value,
            sort,
          },
          signal
        );
        if (signal?.aborted) {
          return;
        }
        if (
          data.items.length === 0 &&
          data.total > 0 &&
          data.totalPages > 0 &&
          targetPage > data.totalPages
        ) {
          setPage(data.totalPages);
          return;
        }
        setItems(data.items);
        setTotal(data.total);
        setPage(data.page);
        setTotalPages(data.totalPages);
      } catch (err) {
        if (
          signal?.aborted ||
          (err instanceof DOMException && err.name === 'AbortError')
        ) {
          return;
        }
        setListError(
          err instanceof Error ? err.message : 'Failed to load textbook listings'
        );
      } finally {
        if (!signal?.aborted) {
          setIsLoading(false);
        }
      }
    },
    [appliedQ, condition, bookType, appliedMaxPriceInput, sort, currentUserId]
  );

  useEffect(() => {
    const controller = new AbortController();
    void loadListings(page, controller.signal);
    return () => {
      controller.abort();
    };
  }, [loadListings, page]);

  useEffect(() => {
    const currentPath = window.location.pathname || '/';
    if (currentPath !== '/') {
      return;
    }
    const nextSearch = buildListingsSearch({
      q: appliedQ,
      condition,
      bookType,
      maxPrice: appliedMaxPriceInput,
      sort,
      page,
    });
    if (window.location.search !== nextSearch) {
      window.history.replaceState(
        window.history.state,
        '',
        `${currentPath}${nextSearch}`
      );
    }
  }, [appliedQ, condition, bookType, appliedMaxPriceInput, sort, page]);

  useEffect(() => {
    function handlePopState() {
      const currentPath = window.location.pathname || '/';
      if (currentPath !== '/') {
        return;
      }
      const next = parseFiltersFromSearch(window.location.search);
      setQInput(next.q);
      setAppliedQ(next.q);
      setCondition(next.condition);
      setBookType(next.bookType);
      setMaxPriceInput(next.maxPrice);
      setAppliedMaxPriceInput(next.maxPrice);
      setSort(next.sort);
      setPage(next.page);
      setListError(null);
    }
    window.addEventListener('popstate', handlePopState);
    return () => {
      window.removeEventListener('popstate', handlePopState);
    };
  }, []);

  function handleCourseChipClick(courseCode: string) {
    const isAlreadyActive = normalizeCourseChipQuery(qInput) === courseCode;
    const nextQ = isAlreadyActive ? '' : courseCode;
    setQInput(nextQ);
    setAppliedQ(nextQ);
    setAppliedMaxPriceInput(maxPriceInput);
    setPage(1);
  }

  function handleConditionChange(nextCondition: ListingCondition | '') {
    setCondition(nextCondition);
    setAppliedQ(qInput);
    setAppliedMaxPriceInput(maxPriceInput);
    setPage(1);
  }

  function handleBookTypeChange(nextBookType: BookType | '') {
    setBookType(nextBookType);
    setAppliedQ(qInput);
    setAppliedMaxPriceInput(maxPriceInput);
    setPage(1);
  }

  function handleSortChange(nextSort: ListingSortOption) {
    setSort(nextSort);
    setAppliedQ(qInput);
    setAppliedMaxPriceInput(maxPriceInput);
    setPage(1);
  }

  function handleFilterSubmit() {
    setAppliedQ(qInput);
    setAppliedMaxPriceInput(maxPriceInput);
    setPage(1);
  }

  function handleResetFilters() {
    setQInput('');
    setAppliedQ('');
    setCondition('');
    setBookType('');
    setMaxPriceInput('');
    setAppliedMaxPriceInput('');
    setSort('newest');
    setPage(1);
    setListError(null);
  }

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
        <div className="header-right">
          <span className="stats-pill">{total} available</span>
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

      <main className="main-grid">
        {currentUser ? (
          <ListingForm
            editingListing={editingListing}
            isSubmitting={isSubmitting}
            errorMessage={formError}
            onSubmit={handleFormSubmit}
            onCancelEdit={handleCancelEdit}
          />
        ) : (
          <section className="panel">
            <div className="panel-header">
              <h2>Post a Textbook</h2>
            </div>
            {isAuthLoading ? (
              <p className="guest-prompt-text">Checking your session...</p>
            ) : (
              <>
                <p className="guest-prompt-text">
                  Sign in to post a textbook listing and manage your books on
                  BookLoop.
                </p>
                <div className="guest-prompt-actions">
                  <button
                    type="button"
                    className="btn btn-primary btn-inline"
                    onClick={onNavigateLogin}
                  >
                    Sign in to post a listing
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={onNavigateRegister}
                  >
                    Create an account
                  </button>
                </div>
              </>
            )}
          </section>
        )}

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

          <ListingFilters
            q={qInput}
            condition={condition}
            bookType={bookType}
            maxPriceText={maxPriceInput}
            sort={sort}
            hasActiveFilters={hasActiveFilters}
            onSearchChange={setQInput}
            onCourseChipClick={handleCourseChipClick}
            onConditionChange={handleConditionChange}
            onBookTypeChange={handleBookTypeChange}
            onMaxPriceChange={setMaxPriceInput}
            onSortChange={handleSortChange}
            onSubmit={handleFilterSubmit}
            onReset={handleResetFilters}
          />

          {listError && (
            <div className="alert alert-error" role="alert">
              {listError}
            </div>
          )}

          {isLoading ? (
            <p className="empty-state">Loading listings...</p>
          ) : items.length === 0 ? (
            <div className="empty-state">
              <p>
                {hasActiveFilters
                  ? 'No available textbooks match your search or filters.'
                  : currentUser
                    ? 'No textbooks listed yet. Use the form to post the first book!'
                    : 'No textbooks listed yet. Sign in to post the first book!'}
              </p>
              {hasActiveFilters && (
                <button
                  type="button"
                  className="btn btn-secondary btn-sm empty-state-reset-btn"
                  onClick={handleResetFilters}
                >
                  Clear Filters
                </button>
              )}
            </div>
          ) : (
            <div className="listings-list">
              {items.map((listing) => {
                const canManage = Boolean(
                  currentUser &&
                    listing.ownerId &&
                    listing.ownerId === currentUser.id
                );
                return (
                  <ListingCard
                    key={listing.id}
                    listing={listing}
                    isEditing={editingListing?.id === listing.id}
                    canManage={canManage}
                    isAuthenticated={Boolean(currentUser)}
                    onSignIn={onNavigateLogin}
                    onOpenDetail={
                      onNavigateListing
                        ? (item) => onNavigateListing(item.id)
                        : undefined
                    }
                    onEdit={(item) => void handleStartEdit(item)}
                    onDelete={(item) => void handleDelete(item)}
                  />
                );
              })}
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
