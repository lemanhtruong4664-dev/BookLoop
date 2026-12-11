# Review Comparison Report – BookLoop (Lab 08)

> Mini research question: **How does AI code review compare with human code review on our real code?**

## 1. Setup

- **PR reviewed:** PR #17 (`feat/mvp-feedback-fixes` → `main`) – `feat: add latest contact pre-fill (US-08) and listing freshness bump` (~183 changed lines across 8 existing files + 2 new test files; Team BookLoop).
- **Human reviewer:** Lê Mạnh Trường (QA/Test Lead & Reviewer); **time spent:** 10 minutes.
- **AI reviewer:** Google Antigravity (read-only diff review of PR #17 against `main` using structured `[category] file:line` review criteria); **time spent:** ~1 minute.

---

## 2. Results

| # | Comment summary | Category* | Found by (Human / AI / Both) | Valid? (Y/N) | Severity (H/M/L) |
| --- | --- | --- | --- | --- | --- |
| 1 | `client/src/components/ListingForm.tsx:92` – `defaultContactInfo \|\| contactInfo.trim()` overwrites newly submitted contact info with a stale prop on post-submit reset. | correctness | Both | Y | H |
| 2 | `client/src/pages/MyListingsPage.tsx:101-118` – Single `bumpingId` / `refreshedId` state causes race conditions on rapid "Still Available" clicks across two cards (overwrites state and `finally` clears another card's spinner). | ux / correctness | Both | Y | M |
| 3 | `server/src/services/listings.service.ts:266` – `bumpListing` returns raw Prisma `Listing` without `sanitizeListingForViewer` (`seller` info), inconsistent with `GET /api/listings/:id`. | API design | Human | Y | L |
| 4 | `server/tests/mvp-feedback.test.ts:1` – Missing `404 Not Found` test case for `POST /api/listings/:id/bump` even though `ListingNotFoundError` is handled. | tests | Human | Y | M |
| 5 | `client/src/pages/ListingsPage.tsx:207` – Empty `.catch(() => {})` silently swallows `/latest-contact` errors without a dev warning. | readability/naming | Human | Y | L |
| 6 | `client/src/pages/MyListingsPage.tsx:107` – `setEditingListing(updated)` creates a new object reference that re-triggers `ListingForm`'s `useEffect([editingListing])`, silently wiping unsaved edits in an open edit form. | ux | AI | Y | H |
| 7 | `client/src/components/ListingCard.tsx:245,287` – "Mark as Sold" and "Delete" buttons omit `isBumping` from `disabled`, allowing concurrent mutations while a bump is in flight. | correctness | AI | Y | M |
| 8 | `server/src/services/listings.service.ts:257-267` – TOCTOU race condition between `findUnique` and `update` can throw unhandled Prisma `P2025` (HTTP 500) or bump a `SOLD` listing. | correctness | AI | Y | M |
| 9 | `client/src/test/mvp-feedback.test.tsx:38-55` – UI test edits the contact input without submitting (missing the `ListingForm.tsx:92` reset bug) and lacks a `bumpListing` error test. | tests | AI | Y | M |
| 10 | `server/tests/mvp-feedback.test.ts:42-68` – Server test only checks that `updatedAt` increased without asserting other fields remain immutable or testing invalid `:id` HTTP 400 validation. | tests | AI | Y | M |
| 11 | `docs/PRD.md:208-223` – Flags that `docs/PRD.md`'s API table was not updated inside the feature PR; out of PR scope because `PRD.md` is our product spec (already specifying US-08 and §9), not a per-PR changelog. | docs | AI | N | L |

*Categories: correctness, security, performance, readability/naming, tests, API design, UX, docs.*

---

## 3. Summary numbers

- **Human comments:** 5 (valid: 5 / 5 = **100%**, false positives: 0) · **AI comments:** 8 (valid: 7 / 8 = **87.5%**, over-strict / out-of-scope: 1 / 8 = **12.5%**) · **Overlap:** 2 (both valid).
- **Combined unique valid findings:** 10 (5 caught by human + 5 additional valid findings caught only by AI; or 7 caught by AI + 3 additional valid findings caught only by human).

| Metric | Human Review | AI Review | Overlap (Both) | Combined Unique |
| --- | --- | --- | --- | --- |
| Time spent | 10 min | ~1 min | — | ~11 min |
| Total comments | 5 | 8 | 2 | 11 |
| Valid findings | 5 (100.0%) | 7 (87.5%) | 2 (100.0%) | 10 (90.9%) |
| False positive / over-strict | 0 (0.0%) | 1 (12.5%) | 0 | 1 (9.1%) |
| Valid High severity | 1 | 2 | 1 | 2 |
| Valid Medium severity | 2 | 5 | 1 | 6 |
| Valid Low severity | 2 | 0 | 0 | 2 |

- **Categories where humans were better:** **API design** (caught response-shape inconsistency with `sanitizeListingForViewer` vs. `GET /api/listings/:id`), **readability/maintainability** (spotted silent `.catch(() => {})` error swallowing), and **negative HTTP status test coverage** (missing `404 Not Found` test for `ListingNotFoundError`). Human review achieved 100% precision with zero noise.
- **Categories where AI was better:** **Correctness & concurrency** (caught 3 real race/state-mutation bugs humans missed in ~1 minute: concurrent button mutations on `ListingCard`, TOCTOU race in `bumpListing`, and cross-component state propagation wiping open edits in `MyListingsPage`), **UX state propagation** (caught a High-severity edit-form wipe bug), and **test assertion depth** (audited *why* existing green tests failed to catch `ListingForm.tsx:92` and noted missing field-immutability / `400` validation checks).

---

## 4. Examples

### One comment AI made that humans missed

> `[ux] client/src/pages/MyListingsPage.tsx:107` (Valid, High) — Calling `setEditingListing(updated)` after bumping a listing creates a new object reference that re-triggers `ListingForm`'s `useEffect([editingListing])`, silently wiping any unsaved edits the user currently has open in the edit form.

*Why it mattered:* This required tracing state propagation across two components (`MyListingsPage` → `ListingForm` effect dependencies), which the AI traced quickly in ~1 minute and surfaced as a High-severity UX bug.

### One comment humans made that AI missed

> `[api-design] server/src/services/listings.service.ts:266` (Valid, Low) — `bumpListing` returns the raw Prisma `Listing` record without passing it through `sanitizeListingForViewer` (omitting `seller` info), making its response shape inconsistent with `GET /api/listings/:id`.

*Why it mattered:* This reflects project-level API contract consistency across endpoints rather than a local bug in the diff, which the human reviewer spotted immediately from familiarity with the codebase's conventions.

### One AI comment that was wrong / over-strict (false positive)

> `[docs] docs/PRD.md:208-223` (Not valid / Over-strict, Low) — Flags that the API table in `docs/PRD.md` was not updated as part of this feature PR.

*Why it was rejected:* In our team's workflow, `docs/PRD.md` is the product specification (which already defines US-08 and §9) rather than a per-PR implementation changelog. Demanding edits to it inside a focused feature PR adds unnecessary churn outside the PR's scope.

---

## 5. Our heuristics for trusting AI review

1. **Trust AI first for cross-component state propagation and concurrency edge cases.**
   In ~1 minute, AI caught 3 real concurrency/state bugs that human review missed (`MyListingsPage.tsx:107` wiping open edit forms via `useEffect` reference churn, `ListingCard.tsx:245,287` allowing concurrent Mark-as-Sold/Delete mutations while bumping, and `listings.service.ts:257-267` TOCTOU race between `findUnique` and `update`). Treat AI `[correctness]` and state-flow `[ux]` findings as high-signal and verify them immediately.
2. **Trust AI to audit test assertion completeness, while humans verify negative HTTP status coverage.**
   AI caught 2/2 test-depth gaps (`client/src/test/mvp-feedback.test.tsx:38-55` explaining why the `ListingForm.tsx:92` bug slipped past green tests, plus missing immutability and `400` validation assertions in `server/tests/mvp-feedback.test.ts:42-68`). However, AI missed the missing `404 Not Found` test for `ListingNotFoundError` (`server/tests/mvp-feedback.test.ts:1`), so humans should still check negative-path status-code coverage.
3. **Discount AI `[docs]` or process nitpicks outside the PR's scope.**
   The only non-valid AI finding (1/8 = 12.5%) was flagging `docs/PRD.md:208-223` inside a code PR. AI lacks team workflow context about which documents are living specs vs. per-PR changelogs—dismiss out-of-scope doc/process comments unless they contradict actual runtime behavior.
4. **Use a two-pass workflow (Human 10 min → AI 1 min) rather than AI-only review.**
   Human review achieved 100% precision (5/5 valid) and caught codebase-wide conventions AI missed (`sanitizeListingForViewer` API response consistency at `listings.service.ts:266`, silent `.catch(() => {})` at `ListingsPage.tsx:207`, and `404` coverage). Running a quick ~1-minute AI pass right after human review nearly doubled valid coverage from 5 to 10 unique findings at minimal extra cost.
