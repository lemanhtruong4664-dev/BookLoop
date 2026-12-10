import type { FormEvent } from 'react';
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
    <form className="filters-bar" role="search" onSubmit={handleSubmit}>
      <div className="filters-search-row">
        <div className="form-group">
          <label htmlFor="filter-q">Search Title or Course Code</label>
          <input
            id="filter-q"
            type="search"
            value={q}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="e.g., jpd 113, MAE101, Minna no Nihongo..."
          />
        </div>
      </div>

      <div
        className="course-chips-row"
        role="group"
        aria-label="Quick FPTU courses"
      >
        <span className="course-chips-label">Popular courses:</span>
        {QUICK_COURSE_CODES.map((courseCode) => {
          const isActive = normalizedQ === courseCode;
          return (
            <button
              key={courseCode}
              type="button"
              className={`course-chip${isActive ? ' course-chip-active' : ''}`}
              aria-pressed={isActive}
              onClick={() => handleChipClick(courseCode)}
            >
              {courseCode}
            </button>
          );
        })}
      </div>

      <div className="filters-controls-row">
        <div className="form-group">
          <label htmlFor="filter-condition">Condition</label>
          <select
            id="filter-condition"
            value={condition}
            onChange={(e) =>
              onConditionChange(e.target.value as ListingCondition | '')
            }
          >
            <option value="">All Conditions</option>
            <option value="LIKE_NEW">Like New</option>
            <option value="GOOD">Good</option>
            <option value="FAIR">Fair</option>
          </select>
        </div>

        <div className="form-group">
          <label htmlFor="filter-bookType">Book Type</label>
          <select
            id="filter-bookType"
            value={bookType}
            onChange={(e) => onBookTypeChange(e.target.value as BookType | '')}
          >
            <option value="">All Types</option>
            <option value="ORIGINAL">Original Print</option>
            <option value="PHOTOCOPY">Photocopy</option>
          </select>
        </div>

        <div className="form-group">
          <label htmlFor="filter-maxPrice">Max Price (VND)</label>
          <input
            id="filter-maxPrice"
            type="number"
            min={0}
            step={1000}
            value={maxPriceText}
            onChange={(e) => onMaxPriceChange(e.target.value)}
            placeholder="Any budget"
          />
        </div>

        <div className="form-group">
          <label htmlFor="filter-sort">Sort By</label>
          <select
            id="filter-sort"
            value={sort}
            onChange={(e) => onSortChange(e.target.value as ListingSortOption)}
          >
            <option value="newest">Newest First</option>
            <option value="price_asc">Price: Low to High</option>
            <option value="price_desc">Price: High to Low</option>
          </select>
        </div>
      </div>

      {hasActiveFilters && (
        <div className="filters-reset-row">
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={onReset}
          >
            Clear Filters
          </button>
        </div>
      )}
    </form>
  );
}
