import { z } from 'zod';

export const LISTING_CONDITIONS = ['LIKE_NEW', 'GOOD', 'FAIR'] as const;
export const BOOK_TYPES = ['ORIGINAL', 'PHOTOCOPY'] as const;
export const LISTING_STATUSES = ['AVAILABLE', 'SOLD'] as const;
export const LISTING_SORT_OPTIONS = ['newest', 'price_asc', 'price_desc'] as const;

export const COURSE_CODE_REGEX = /^[A-Z]{2,4}\d{2,3}[A-Z]?$/;

export function normalizeCourseCode(raw: string): string {
  return raw.trim().replace(/[\s-]+/g, '').toUpperCase();
}

export const listingInputSchema = z.object({
  title: z
    .string({
      required_error: 'Title is required',
      invalid_type_error: 'Title must be a string',
    })
    .trim()
    .min(2, 'Title must be between 2 and 120 characters')
    .max(120, 'Title must be between 2 and 120 characters'),
  courseCode: z
    .string({
      required_error: 'Course code is required',
      invalid_type_error: 'Course code must be a string',
    })
    .transform(normalizeCourseCode)
    .refine((val) => COURSE_CODE_REGEX.test(val), {
      message: 'Course code must match FPTU format (e.g., JPD113, MAE101, PRO192)',
    }),
  price: z
    .number({
      required_error: 'Price is required',
      invalid_type_error: 'Price must be an integer >= 0',
    })
    .int('Price must be an integer')
    .min(0, 'Price must be greater than or equal to 0')
    .max(100_000_000, 'Price must be at most 100,000,000'),
  condition: z.enum(LISTING_CONDITIONS, {
    errorMap: () => ({
      message: 'Condition must be one of LIKE_NEW, GOOD, or FAIR',
    }),
  }),
  bookType: z.enum(BOOK_TYPES, {
    errorMap: () => ({
      message: 'Book type must be ORIGINAL or PHOTOCOPY',
    }),
  }),
  contactInfo: z
    .string({
      required_error: 'Contact info is required',
      invalid_type_error: 'Contact info must be a string',
    })
    .trim()
    .min(3, 'Contact info must be between 3 and 120 characters')
    .max(120, 'Contact info must be between 3 and 120 characters'),
  notes: z
    .string({ invalid_type_error: 'Notes must be a string' })
    .trim()
    .max(300, 'Notes must be at most 300 characters')
    .transform((val) => (val.length === 0 ? null : val))
    .nullable()
    .optional()
    .transform((val) => val ?? null),
});

function parseScalarNumber(val: unknown): number {
  if (typeof val === 'number') {
    return val;
  }
  if (typeof val === 'string') {
    if (val.trim() === '') {
      return Number.NaN;
    }
    return Number(val);
  }
  return Number.NaN;
}

const positiveIntQueryParam = (name: string, defaultValue: number, max?: number) =>
  z.preprocess(
    (val) =>
      val === undefined || val === '' ? defaultValue : parseScalarNumber(val),
    z
      .number({ invalid_type_error: `${name} must be an integer` })
      .int(`${name} must be an integer`)
      .min(1, `${name} must be at least 1`)
      .refine((n) => (max === undefined ? true : n <= max), {
        message: `${name} must be at most ${max}`,
      })
  );

const optionalNonNegativeIntQueryParam = (name: string, max?: number) => {
  const base = z
    .number({ invalid_type_error: `${name} must be an integer` })
    .int(`${name} must be an integer`)
    .min(0, `${name} must be greater than or equal to 0`);
  const bounded =
    max === undefined ? base : base.max(max, `${name} must be at most ${max}`);
  return z.preprocess(
    (val) =>
      val === undefined || val === '' ? undefined : parseScalarNumber(val),
    bounded.optional()
  );
};

export const listListingsQuerySchema = z
  .object({
    page: positiveIntQueryParam('page', 1, 10_000),
    limit: positiveIntQueryParam('limit', 20, 50),
    q: z.preprocess(
      (val) => {
        if (val === undefined) return undefined;
        if (typeof val === 'string') {
          const trimmed = val.trim();
          return trimmed.length === 0 ? undefined : trimmed;
        }
        return val;
      },
      z
        .string({ invalid_type_error: 'q must be a string' })
        .max(120, 'q must be at most 120 characters')
        .optional()
    ),
    condition: z.preprocess(
      (val) => (val === undefined || val === '' ? undefined : val),
      z
        .enum(LISTING_CONDITIONS, {
          errorMap: () => ({
            message: 'Condition must be one of LIKE_NEW, GOOD, or FAIR',
          }),
        })
        .optional()
    ),
    bookType: z.preprocess(
      (val) => (val === undefined || val === '' ? undefined : val),
      z
        .enum(BOOK_TYPES, {
          errorMap: () => ({
            message: 'Book type must be ORIGINAL or PHOTOCOPY',
          }),
        })
        .optional()
    ),
    maxPrice: optionalNonNegativeIntQueryParam('maxPrice', 100_000_000),
    sort: z.preprocess(
      (val) => (val === undefined || val === '' ? 'newest' : val),
      z.enum(LISTING_SORT_OPTIONS, {
        errorMap: () => ({
          message: 'Sort must be one of newest, price_asc, or price_desc',
        }),
      })
    ),
  })
  .strict();

export const updateListingStatusSchema = z
  .object({
    status: z.enum(LISTING_STATUSES, {
      errorMap: () => ({
        message: 'Status must be AVAILABLE or SOLD',
      }),
    }),
  })
  .strict();

export const listingIdParamSchema = z.object({
  id: z.string().trim().min(1, 'Listing id is required').max(120),
});

export type ListingStatus = (typeof LISTING_STATUSES)[number];
export type ListingSortOption = (typeof LISTING_SORT_OPTIONS)[number];
export type ListingInput = z.infer<typeof listingInputSchema>;
export type ListListingsQuery = z.infer<typeof listListingsQuerySchema>;
export type UpdateListingStatusInput = z.infer<typeof updateListingStatusSchema>;
