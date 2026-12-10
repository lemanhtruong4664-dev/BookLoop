# AI Engineering Log – Từ Thị Vân Anh (DE180737) – BookLoop

## 2026-12-09 – US-04 & US-05: Contact Privacy, Ownership Enforcement & My Listings

- **Goal**: Protect seller `contactInfo` from unauthenticated Guests and non-owners on `SOLD` listings, enforce `401`/`403` ownership checks on write endpoints (US-04), and build the Seller Listing Lifecycle dashboard (`GET /api/listings/mine`, `PATCH /api/listings/:id/status`, and `/my-listings`) for 1-click `AVAILABLE` ↔ `SOLD` toggling (US-05).
- **Key prompt(s)**:
  - *"Implement US-04 (Contact Privacy & Ownership Enforcement) one step at a time: add `requireAuth` and `optionalAuth` middleware, mask `contactInfo` server-side for Guests and non-owners when `SOLD`, and enforce `401`/`403` on `POST`, `PUT`, and `DELETE`."*
  - *"`/plan` Read `docs/PRD.md` and `CLAUDE.md` and follow them strictly. Implement US-05 (Seller Listing Lifecycle – 'My Listings') only. CRITICAL route order: register `GET /api/listings/mine` BEFORE `GET /api/listings/:id` in `listings.routes.ts`. Execute ONE step at a time and wait for approval after each step."*
- **What the agent did**:
  - Added `requireAuth` and `optionalAuth` in `server/src/middleware/auth.middleware.ts` and `sanitizeListingForViewer` in `listings.service.ts` so `contactInfo` is `null` in the API response (not merely hidden in CSS) for Guests and for non-owners on `SOLD` listings.
  - Added `updateListingStatusSchema` (`zod` `.strict()` allowing `{ status: "AVAILABLE" | "SOLD" }`), `listMyListings`, and `updateListingStatus` (explicitly refreshing `updatedAt` to `new Date()`), and registered `GET /mine` before `GET /:id` plus `PATCH /:id/status` in `listings.routes.ts`.
  - Created `client/src/pages/MyListingsPage.tsx` (`/my-listings`) with status badges, 1-click **"Mark as Sold"** / **"Reopen as Available"** buttons, inline Edit/Delete, and a Guest sign-in prompt.
- **What I checked**:
  - Verified server-side `401` (missing/invalid Bearer token), `403` (User 2 mutating User 1's listing, plus legacy `ownerId: null` records), `404` (non-existent listing ID), and `400` (invalid or extra fields on `PATCH /api/listings/:id/status`).
  - Confirmed route ordering by calling `GET /api/listings/mine` without a token and verifying it returned `401` rather than falling through to `GET /api/listings/:id` with `404`.
  - Verified that marking a listing `SOLD` removes it from `GET /api/listings` and masks `contactInfo` for non-owners, and reopening a backdated (> 14 days) `SOLD` listing refreshes `updatedAt` and clears the stale badge.
- **What was wrong / what I changed**:
  - While staging step commits with `git add -A` while the Vite dev server had run, an untracked Vite dependency cache file (`client/.vite/deps_temp_3415bc7d/package.json`) slipped into Git history because `.vite/` was missing from the root `.gitignore`. I caught it during `git status` / branch review, removed `client/.vite/` from Git tracking (`git rm -r --cached client/.vite`), added `.vite/` to `.gitignore`, and documented the rule in `CLAUDE.md`.
- **What I learned**:
  - Always inspect `git status` before running `git add -A` when dev servers (`vite`, `tsx watch`) are active, and enforce critical security invariants (contact masking, ownership checks, and Express static-before-param route order) in backend services/routes rather than relying on the UI.

## 2026-12-10 – Lab 05: Playwright MCP Setup (`.mcp.json`) & `docs/automations.md`
- **Goal:** Connect the official Playwright MCP server at project scope for browser testing and document all 3 BookLoop automations with before-vs-after metrics and safety guardrails.
- **Key prompt(s):** Created `.mcp.json` for `@playwright/mcp@latest`, then asked the agent to read `.claude/commands/test-and-fix.md`, `.claude/agents/code-reviewer.md`, and `.mcp.json` to generate `docs/automations.md`.
- **What the agent did:** Created `.mcp.json` and `docs/automations.md` covering Goal, Design, How to run, Before vs. after, and Safety for all 3 automations, merged via `feat/lab05-automations`.
- **What I checked:** Ran `npx @playwright/mcp@latest --version` (`0.0.86`) locally to confirm the package works, verified `.mcp.json` only references the official Playwright MCP package, and checked all 5 required sections in `docs/automations.md`.
- **What was wrong / what I changed:** Made a typo (`git add ,mcp,json`) when staging `.mcp.json` and corrected it to `git add .mcp.json`; also verified no personal paths or secrets were committed in `.mcp.json`.
- **What I learned:** Committing project-scoped `.mcp.json` and limiting MCP servers to official packages keeps browser automation reproducible and safe for the whole team.

## 2026-12-10 – Session 6 (Lab 06): Responsive, Accessibility & E2E Verification
- **Goal:** Verify mobile responsiveness, keyboard accessibility, Lighthouse Accessibility score, and Playwright E2E regression stability on the Session 6 UI (`feat/ui-listings`).
- **What I did & checked:**
  - Verified the responsive layout at `375 px` viewport width and tested end-to-end keyboard `Tab` navigation.
  - Audited accessibility with Lighthouse (`91 / 100` Accessibility score) and verified the top 5 a11y fixes.
  - Ran the Playwright E2E regression suite (`2/2` tests passing) to confirm core user flows remained intact after the UI overhaul.
- **What I learned:** Pairing a 375 px responsive check, keyboard `Tab` walkthrough, Lighthouse audit, and Playwright E2E regression tests catches visual and accessibility regressions that unit tests alone miss.

## 2026-12-10 – Session 7 (Lab 07): Mandatory Manual Security Checks & Regression Verification
- **Goal:** Verify all 5 mandatory manual security checks (IDOR, `bcrypt`, secrets/Git history, XSS, and stack-trace leakage), review prompt-injection exposure surfaces, and confirm full test/build stability on `sec/scan-and-fix`.
- **What I did & checked:**
  - Audited `auth.middleware.ts`, `listings.service.ts`, `auth.service.ts`, `app.ts`, `client/src/`, and Git history: confirmed `401`/`403` ownership checks & server-side `contactInfo` masking, `bcryptjs` (`SALT_ROUNDS = 10`) with no `passwordHash` serialization, `0` committed `.env` files, `0` `dangerouslySetInnerHTML` usages, and generic `500`/`400`/`413` JSON errors with no stack traces.
  - Verified `server/tests/security-hardening.test.ts` alongside the full `npm test` (91 tests) and `npm run build` suites.
- **What I learned:** Automated scanners catch supply-chain and dependency issues, but targeted manual checks for IDOR, secret history, and error leakage remain essential to confirm business-logic security invariants.


