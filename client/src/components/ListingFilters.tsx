import type { FormEvent } from 'react';
import {
  ArrowDownUp,
  CircleX,
  Search,
  SlidersHorizontal,
} from 'lucide-react';
import type {
  BookType,
  ListingCondition,
  ListingSortOption,
} from '../types/listing';

export const QUICK_COURSE_CODES = [
  'JPD113',
  'JPD123',
  'MAE101',
  'MAD101',
  'PRO192',
] as const;

export function normalizeCourseChipQuery(value: string): string {
  return value.replace(/[\s-]+/g, '').toUpperCase();
}

interface ListingFiltersProps {
  q: string;
  condition: ListingCondition | '';
  bookType: BookType | '';
  maxPriceText: string;
  sort: ListingSortOption;
  hasActiveFilters: boolean;
  onSearchChange: (value: string) => void;
  onCourseChipClick?: (courseCode: string) => void;
  onConditionChange: (value: ListingCondition | '') => void;
  onBookTypeChange: (value: BookType | '') => void;
  onMaxPriceChange: (value: string) => void;
  onSortChange: (value: ListingSortOption) => void;
  onSubmit: () => void;
  onReset: () => void;
}

export function ListingFilters({
  q,
  condition,
  bookType,
  maxPriceText,
  sort,
  hasActiveFilters,
  onSearchChange,
  onCourseChipClick,
  onConditionChange,
  onBookTypeChange,
  onMaxPriceChange,
  onSortChange,
  onSubmit,
  onReset,
}: ListingFiltersProps) {
  const normalizedQ = normalizeCourseChipQuery(q);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onSubmit();
  }

  function handleChipClick(courseCode: string) {
    if (onCourseChipClick) {
      onCourseChipClick(courseCode);
      return;
    }
    onSearchChange(normalizedQ === courseCode ? '' : courseCode);
  }

  return (
    <form
      className="mb-s5 space-y-s4 border-b border-line pb-s5"
      role="search"
      onSubmit={handleSubmit}
    >
      {/* Search bar */}
      <div>
        <label
          htmlFor="filter-q"
          className="mb-s2 block text-xs font-semibold tracking-wide text-ink-secondary uppercase"
        >
          Search Title or Course Code
        </label>
        <div className="relative flex items-center">
          <Search
            className="pointer-events-none absolute left-s3 h-4 w-4 text-ink-muted"
            aria-hidden="true"
          />
          <input
            id="filter-q"
            type="search"
            value={q}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="e.g., jpd 113, MAE101, Minna no Nihongo..."
            className="w-full rounded-xl border border-line-strong bg-canvas py-s2 pr-s4 pl-s6 text-sm text-ink placeholder:text-ink-muted transition focus:border-accent-brand focus:bg-card focus:ring-2 focus:ring-accent-line focus:outline-none"
          />
        </div>
      </div>

      {/* Popular course chips (US-07) */}
      <div
        className="flex flex-wrap items-center gap-s2"
        role="group"
        aria-label="Quick FPTU courses"
      >
        <span className="mr-s1 text-xs font-semibold text-ink-muted">
          Popular courses:
        </span>
        {QUICK_COURSE_CODES.map((courseCode) => {
          const isActive = normalizedQ === courseCode;
          return (
            <button
              key={courseCode}
              type="button"
              className={`cursor-pointer rounded-full border px-s3 py-s1 text-xs font-bold tracking-wide transition ${
                isActive
                  ? 'border-accent-dark bg-accent-dark text-on-dark shadow-xs hover:bg-accent-darker'
                  : 'border-line bg-canvas text-ink-secondary hover:border-accent-line hover:bg-accent-tint hover:text-accent-darker'
              }`}
              aria-pressed={isActive}
              onClick={() => handleChipClick(courseCode)}
            >
              {courseCode}
            </button>
          );
        })}
      </div>

      {/* Filter & sort controls */}
      <div className="rounded-xl border border-line bg-canvas p-s3">
        <div className="mb-s3 flex items-center justify-between gap-s2">
          <div className="inline-flex items-center gap-s2 text-xs font-semibold text-ink-secondary">
            <SlidersHorizontal
              className="h-3.5 w-3.5 text-accent-dark"
              aria-hidden="true"
            />
            <span>Filter &amp; Sort</span>
          </div>

          {hasActiveFilters && (
            <button
              type="button"
              className="inline-flex cursor-pointer items-center gap-s1 rounded-lg border border-line bg-card px-s3 py-s1 text-xs font-semibold text-ink-secondary transition hover:border-accent-line hover:bg-accent-tint hover:text-accent-darker"
              onClick={onReset}
            >
              <CircleX className="h-3.5 w-3.5" aria-hidden="true" />
              Clear Filters
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 gap-s3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="flex flex-col gap-s1">
            <label
              htmlFor="filter-condition"
              className="text-xs font-semibold text-ink-secondary"
            >
              Condition
            </label>
            <select
              id="filter-condition"
              value={condition}
              onChange={(e) =>
                onConditionChange(e.target.value as ListingCondition | '')
              }
              className="w-full rounded-lg border border-line-strong bg-card px-s3 py-s2 text-sm text-ink transition focus:border-accent-brand focus:ring-2 focus:ring-accent-line focus:outline-none"
            >
              <option value="">All Conditions</option>
              <option value="LIKE_NEW">Like New</option>
              <option value="GOOD">Good</option>
              <option value="FAIR">Fair</option>
            </select>
          </div>

          <div className="flex flex-col gap-s1">
            <label
              htmlFor="filter-bookType"
              className="text-xs font-semibold text-ink-secondary"
            >
              Book Type
            </label>
            <select
              id="filter-bookType"
              value={bookType}
              onChange={(e) => onBookTypeChange(e.target.value as BookType | '')}
              className="w-full rounded-lg border border-line-strong bg-card px-s3 py-s2 text-sm text-ink transition focus:border-accent-brand focus:ring-2 focus:ring-accent-line focus:outline-none"
            >
              <option value="">All Types</option>
              <option value="ORIGINAL">Original Print</option>
              <option value="PHOTOCOPY">Photocopy</option>
            </select>
          </div>

          <div className="flex flex-col gap-s1">
            <label
              htmlFor="filter-maxPrice"
              className="text-xs font-semibold text-ink-secondary"
            >
              Max Price (VND)
            </label>
            <input
              id="filter-maxPrice"
              type="number"
              min={0}
              step={1000}
              value={maxPriceText}
              onChange={(e) => onMaxPriceChange(e.target.value)}
              placeholder="Any budget"
              className="w-full rounded-lg border border-line-strong bg-card px-s3 py-s2 text-sm text-ink placeholder:text-ink-muted transition focus:border-accent-brand focus:ring-2 focus:ring-accent-line focus:outline-none"
            />
          </div>

          <div className="flex flex-col gap-s1">
            <label
              htmlFor="filter-sort"
              className="inline-flex items-center gap-s1 text-xs font-semibold text-ink-secondary"
            >
              <ArrowDownUp className="h-3 w-3 text-ink-muted" aria-hidden="true" />
              Sort By
            </label>
            <select
              id="filter-sort"
              value={sort}
              onChange={(e) => onSortChange(e.target.value as ListingSortOption)}
              className="w-full rounded-lg border border-line-strong bg-card px-s3 py-s2 text-sm text-ink transition focus:border-accent-brand focus:ring-2 focus:ring-accent-line focus:outline-none"
            >
              <option value="newest">Newest First</option>
              <option value="price_asc">Price: Low to High</option>
              <option value="price_desc">Price: High to Low</option>
            </select>
          </div>
        </div>
      </div>
    </form>
  );
}
