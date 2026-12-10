import { describe, expect, it } from 'vitest';
import { formatPriceVnd, formatRelativeAge } from '../components/ListingCard';

const MINUTE_MS = 60 * 1000;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;

describe('ListingCard pure helpers (formatPriceVnd, formatRelativeAge)', () => {
  it('formats 0 as "Free" and positive VND amounts with VND suffix', () => {
    expect(formatPriceVnd(0)).toBe('Free');

    const formatted = formatPriceVnd(75000);
    expect(formatted).toContain('75');
    expect(formatted).toMatch(/VND$/);
  });

  it('formats relative age across seconds, minutes, hours, days, and clamps future timestamps', () => {
    const now = Date.UTC(2026, 5, 1, 12, 0, 0);

    expect(
      formatRelativeAge(new Date(now - 30 * 1000).toISOString(), 'AVAILABLE', now)
    ).toEqual({ label: 'Updated just now', isStale: false });

    expect(
      formatRelativeAge(new Date(now - 15 * MINUTE_MS).toISOString(), 'AVAILABLE', now)
    ).toEqual({ label: 'Updated 15m ago', isStale: false });

    expect(
      formatRelativeAge(new Date(now - 5 * HOUR_MS).toISOString(), 'AVAILABLE', now)
    ).toEqual({ label: 'Updated 5h ago', isStale: false });

    expect(
      formatRelativeAge(new Date(now - 3 * DAY_MS).toISOString(), 'AVAILABLE', now)
    ).toEqual({ label: 'Updated 3d ago', isStale: false });

    // Future date should clamp to "Updated just now" and not be stale
    expect(
      formatRelativeAge(new Date(now + 10 * MINUTE_MS).toISOString(), 'AVAILABLE', now)
    ).toEqual({ label: 'Updated just now', isStale: false });
  });

  it('computes the 14-day stale boundary accurately and handles SOLD and invalid dates', () => {
    const now = Date.UTC(2026, 5, 20, 0, 0, 0);

    // Exactly 14 days old is NOT strictly older than 14 days
    expect(
      formatRelativeAge(new Date(now - 14 * DAY_MS).toISOString(), 'AVAILABLE', now)
    ).toEqual({ label: 'Updated 14d ago', isStale: false });

    // 14 days + 1ms IS stale
    expect(
      formatRelativeAge(new Date(now - 14 * DAY_MS - 1).toISOString(), 'AVAILABLE', now)
    ).toEqual({ label: 'Updated 14d ago', isStale: true });

    // SOLD listings are never marked stale even if 30 days old
    expect(
      formatRelativeAge(new Date(now - 30 * DAY_MS).toISOString(), 'SOLD', now)
    ).toEqual({ label: 'Updated 30d ago', isStale: false });

    // Invalid ISO date returns empty label and isStale false
    expect(formatRelativeAge('not-a-date', 'AVAILABLE', now)).toEqual({
      label: '',
      isStale: false,
    });
  });
});
