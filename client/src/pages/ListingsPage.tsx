import { useCallback, useEffect, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  Search,
  Sparkles,
} from 'lucide-react';
import {
  createListing,
  deleteListing,
  fetchLatestContactInfo,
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
import { SiteHeader } from '../components/SiteHeader';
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
  const [latestContactInfo, setLatestContactInfo] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const currentUserId = currentUser?.id ?? null;

  useEffect(() => {
    if (!currentUserId) {
      setEditingListing(null);
      setLatestContactInfo('');
      setFormError(null);
      return;
    }

    const controller = new AbortController();
    fetchLatestContactInfo(controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) {
          setLatestContactInfo(data.contactInfo ?? '');
        }
      })
      .catch((err: unknown) => {
        if (
          controller.signal.aborted ||
          (err instanceof DOMException && err.name === 'AbortError')
        ) {
          return;
        }
        // Non-blocking: leave input empty if pre-fill lookup fails
        if (import.meta.env.DEV) {
          console.warn('Failed to pre-fill latest contact info:', err);
        }
      });

    return () => {
      controller.abort();
    };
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
        const created = await createListing(input);
        if (created.contactInfo) {
          setLatestContactInfo(created.contactInfo);
        }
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
    <div className="flex min-h-screen flex-col bg-canvas text-ink">
      <SiteHeader
        currentUser={currentUser}
        isAuthLoading={isAuthLoading}
        availableCount={total}
        onNavigateMyListings={onNavigateMyListings}
        onNavigateLogin={onNavigateLogin}
        onNavigateRegister={onNavigateRegister}
        onLogout={onLogout}
      />

      <div className="mx-auto w-full max-w-6xl flex-1 px-s4 py-s5 sm:px-s5">
        {/* Campus intro banner inspired by v0 */}
        <section
          aria-label="About BookLoop"
          className="mb-s5 rounded-2xl border border-accent-line bg-gradient-to-br from-accent-tint via-card to-warn-bg p-s5 shadow-xs"
        >
          <div className="flex flex-wrap items-center justify-between gap-s4">
            <div className="max-w-2xl">
              <p className="mb-s2 inline-flex items-center gap-s2 rounded-full bg-accent-pill px-s3 py-s1 text-[11px] font-bold tracking-wider text-accent-darker uppercase">
                <Sparkles className="h-3 w-3" aria-hidden="true" />
                FPTU Da Nang Student Community
              </p>
              <p className="m-0 text-xl font-extrabold tracking-tight text-ink sm:text-2xl">
                Find textbooks.{' '}
                <span className="text-accent-dark">Pass them on.</span> Save
                every term.
              </p>
              <p className="mt-s2 mb-0 text-sm text-ink-secondary">
                Browse second-hand physical textbooks by exact FPTU course code,
                condition, and budget for fast face-to-face campus handoffs.
              </p>
            </div>
            <div className="hidden rounded-2xl border border-accent-line bg-card/90 px-s4 py-s3 text-right shadow-xs sm:block">
              <div className="text-2xl font-extrabold text-accent-dark">
                {total}
              </div>
              <div className="text-xs font-medium text-ink-muted">
                books ready on campus
              </div>
            </div>
          </div>
        </section>

        <main
          id="main-content"
          className="grid grid-cols-1 items-start gap-s5 lg:grid-cols-[360px_1fr]"
        >
          {currentUser ? (
            <ListingForm
              editingListing={editingListing}
              defaultContactInfo={latestContactInfo}
              isSubmitting={isSubmitting}
              errorMessage={formError}
              onSubmit={handleFormSubmit}
              onCancelEdit={handleCancelEdit}
            />
          ) : (
            <section className="rounded-2xl border border-line bg-card p-s5 shadow-xs">
              <div className="mb-s3">
                <h2 className="m-0 font-bold tracking-tight text-ink">
                  Post a Textbook
                </h2>
              </div>
              {isAuthLoading ? (
                <p className="m-0 text-sm text-ink-muted">
                  Checking your session...
                </p>
              ) : (
                <>
                  <p className="mt-0 mb-s4 text-sm leading-relaxed text-ink-secondary">
                    Sign in to post a textbook listing and manage your books on
                    BookLoop.
                  </p>
                  <div className="flex flex-wrap gap-s2">
                    <button
                      type="button"
                      className="cursor-pointer rounded-xl bg-accent-dark px-s4 py-s2 text-sm font-semibold text-on-dark shadow-sm transition hover:bg-accent-darker"
                      onClick={onNavigateLogin}
                    >
                      Sign in to post a listing
                    </button>
                    <button
                      type="button"
                      className="cursor-pointer rounded-xl border border-line bg-card px-s4 py-s2 text-sm font-semibold text-ink-secondary transition hover:bg-canvas"
                      onClick={onNavigateRegister}
                    >
                      Create an account
                    </button>
                  </div>
                </>
              )}
            </section>
          )}

          <section className="rounded-2xl border border-line bg-card p-s5 shadow-xs">
            <div className="mb-s4 flex items-center justify-between gap-s3">
              <div>
                <h2 className="m-0 font-bold tracking-tight text-ink">
                  Available Textbooks
                </h2>
                <p className="mt-s1 mb-0 text-xs text-ink-muted">
                  Click any book card to view full notes and seller contact
                </p>
              </div>
              <button
                type="button"
                className="inline-flex cursor-pointer items-center gap-s2 rounded-lg border border-line bg-card px-s3 py-s2 text-xs font-semibold text-ink-secondary transition hover:bg-canvas disabled:cursor-not-allowed disabled:opacity-60"
                onClick={() => void loadListings(page)}
                disabled={isLoading}
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${isLoading ? 'animate-spin' : ''}`}
                  aria-hidden="true"
                />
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
                Loading listings...
              </p>
            ) : items.length === 0 ? (
              <div className="empty-state flex flex-col items-center justify-center rounded-xl border border-dashed border-line bg-canvas px-s4 py-s6 text-center">
                <span
                  className="mb-s3 flex h-11 w-11 items-center justify-center rounded-full bg-accent-tint text-accent-dark"
                  aria-hidden="true"
                >
                  <Search className="h-5 w-5" />
                </span>
                <p className="m-0 max-w-md text-sm text-ink-secondary">
                  {hasActiveFilters
                    ? 'No available textbooks match your search or filters.'
                    : currentUser
                      ? 'No textbooks listed yet. Use the form to post the first book!'
                      : 'No textbooks listed yet. Sign in to post the first book!'}
                </p>
                {hasActiveFilters && (
                  <button
                    type="button"
                    className="mt-s4 cursor-pointer rounded-xl bg-accent-dark px-s4 py-s2 text-xs font-semibold text-on-dark shadow-xs transition hover:bg-accent-darker"
                    onClick={handleResetFilters}
                  >
                    Clear Filters
                  </button>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-s4 sm:grid-cols-2">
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
              <nav
                aria-label="Pagination"
                className="mt-s5 flex items-center justify-between border-t border-line pt-s4"
              >
                <button
                  type="button"
                  className="inline-flex cursor-pointer items-center gap-s1 rounded-lg border border-line bg-card px-s3 py-s2 text-xs font-semibold text-ink-secondary transition hover:bg-canvas disabled:cursor-not-allowed disabled:opacity-50"
                  disabled={page <= 1 || isLoading}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                  Previous
                </button>
                <span className="text-xs font-semibold text-ink-secondary">
                  Page {page} of {totalPages}
                </span>
                <button
                  type="button"
                  className="inline-flex cursor-pointer items-center gap-s1 rounded-lg border border-line bg-card px-s3 py-s2 text-xs font-semibold text-ink-secondary transition hover:bg-canvas disabled:cursor-not-allowed disabled:opacity-50"
                  disabled={page >= totalPages || isLoading}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Next
                  <ChevronRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </nav>
            )}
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
