# AI Engineering Log – Lê Mạnh Trường (DE180717) – BookLoop

## 2026-12-09 – US-03: Member Sign-up & Login

- **Goal**: Implement email + password registration (`POST /api/auth/register`) and JWT login (`POST /api/auth/login`) for FPTU Da Nang students (including K19+ cohorts using personal email domains), plus `/register` and `/login` React views with session persistence.
- **Key prompt(s)**:
  - *"Read `docs/PRD.md` and `CLAUDE.md` and follow them strictly. Present an Implementation Plan for US-03 (Member Sign-up & Login) only. Use pure-JS `bcryptjs` (`saltRounds >= 10`) instead of native `bcrypt` for Windows compatibility, and wait for approval after each step."*
  - *"Approved—proceed with Step 1 only (dependencies and `JWT_SECRET` env setup), then stop."*
- **What the agent did**:
  - Installed `bcryptjs` and `jsonwebtoken` (plus TypeScript types) in `server/` and configured `JWT_SECRET` handling in `server/src/env.ts`.
  - Created `server/src/schemas/auth.schema.ts` (`zod` validation with trimmed/lowercased email, `password >= 8` chars, `displayName` 2–50 chars), `server/src/services/auth.service.ts` (`bcryptjs` hashing with 10 salt rounds and `7d` JWT signing), and `server/src/routes/auth.routes.ts` (`201` on register, `409` on case-insensitive duplicate email, `200` on login, `401` on bad credentials).
  - Built `client/src/api/auth.ts` and `client/src/pages/AuthPage.tsx` for `/login` and `/register` with inline validation errors and header auth state in `App.tsx`.
- **What I checked**:
  - Inspected every JSON payload from `POST /api/auth/register`, `POST /api/auth/login`, and `GET /api/auth/me` to confirm `passwordHash` is never serialized or exposed (`PublicUser` picks only `{ id, email, displayName }`).
  - Verified case-insensitive duplicate email rejection (`409 { "error": "Email already registered" }`), short password rejection (`400`), wrong password rejection (`401 { "error": "Invalid email or password" }`), and `tsc` / Vite production builds on Windows.
- **What was wrong / what I changed**:
  - `docs/PRD.md` references `bcrypt` conceptually, and the initial draft plan considered native `bcrypt`, which frequently fails to compile on student Windows laptops without Visual Studio C++ Build Tools (`node-gyp`). Before approving Step 1, I directed the agent to switch to pure-JS `bcryptjs` (`saltRounds = 10`), which installed and built cleanly with zero native compilation issues.
- **What I learned**:
  - Reviewing the agent's dependency choices during `/plan`—before any files or `package.json` are touched—prevents environment-specific build blockers across a Windows team, and explicit DTO projection (`toPublicUser`) is essential so Prisma models with `passwordHash` are never returned raw.

## 2026-12-10 – Lab 05: `/test-and-fix` Command & Feature 4 (`US-07` Course Chips + URL Sync)
- **Goal:** Automate the test-and-fix loop with strict test-protection rules and implement Feature 4 (`US-07 – Quick FPTU Course Chips & Filter Reset` with URL query-param sync).
- **Key prompt(s):** Created `.claude/commands/test-and-fix.md`, then prompted the agent to implement `US-07` + URL sync in `client/` with 4 new Vitest tests and verify via `/test-and-fix`.
- **What the agent did:** Added 5 one-click FPTU course chips (`JPD113`, `JPD123`, `MAE101`, `MAD101`, `PRO192`), empty-state `"Clear Filters"` reset, `window.history.replaceState` + `popstate` URL sync, and `client/src/test/us07-course-chips.test.tsx`; `/test-and-fix` confirmed `72/72` tests (`server`: 45/45, `client`: 27/27) and `npm run build` passed on round 1.
- **What I checked:** Inspected all 4 changed files, verified no existing tests or backend routes were modified, and confirmed GitHub Actions CI passed on the PR.
- **What was wrong / what I changed:** The default PR template pasted with escaped Markdown characters (`\#`, `\-`) and a truncated title line; I cleaned up the PR description and explicitly documented both automations used.
- **What I learned:** Encoding our "never edit test files" rule directly into `/test-and-fix` turns a repeated prompt into a reliable team workflow.

## 2026-12-10 – Session 6 (Lab 06): v0 UI Integration, Design Tokens & Review Fixes
- **Goal:** Integrate the selected v0 UI components into `client/` without modifying `server/`, standardize styling with design tokens, and resolve all `[HIGH]`/`[MED]` review findings on `feat/ui-listings`.
- **What I did & checked:**
  - Integrated the v0 UI components into `client/` while keeping `server/` untouched.
  - Created `client/src/styles/tokens.css` and added a rule to `CLAUDE.md` enforcing token-only colours and spacing.
  - Resolved all `[HIGH]` and `[MED]` `code-reviewer` findings and added 7 new component unit tests, bringing the full suite to `79/79` passing tests.
- **What I learned:** Centralizing colour and spacing tokens in `client/src/styles/tokens.css` and codifying the rule in `CLAUDE.md` prevents style drift across AI-assisted frontend edits while keeping backend contracts untouched.

## 2026-12-10 – Session 7 (Lab 07): Backend Security Hardening (`sec/scan-and-fix`)
- **Goal:** Remediate all 5 backend security findings from the AI Security Review with atomic commits and automated Vitest + Supertest regression coverage.
- **What I did & checked:**
  - Implemented Fixes 1–5 across commits `61edfb7`, `8fad0a3`, `402fae4`, and `7239ceb`: tiered `express-rate-limit` on `/api/auth/*` and `/api/*`, eager `validateJwtSecret()` startup validation (`>= 32` chars, placeholder blocklist), `CORS_ORIGIN` allowlist, `helmet()` security headers, `16kb` JSON payload cap (`413`), and strict `.max()` bounds across auth/listing `zod` schemas.
  - Added dedicated security regression tests in `server/tests/security-hardening.test.ts` and verified all 91 unit/API tests and production builds pass cleanly.
- **What I learned:** Express defaults (`cors()`, `100kb` JSON body, `X-Powered-By`) and unbounded `zod` schemas are easy to overlook during rapid feature builds; enforcing strict startup validation and payload/rate limits early closes brute-force, misconfiguration, and DoS vectors cleanly.

## 2026-12-11 – Session 8 (Lab 08): Human vs. AI Review, Bug Hunt & PR #17 Follow-up Fixes
- **Goal:** Compare human vs. AI code review on PR #17 (`feat/mvp-feedback-fixes`), complete the Lab 08 bug hunt, and resolve all valid PR #17 review findings with regression tests.
- **What I did & checked:**
  - **PR #17 Review Comparison (`docs/review-comparison.md`):** Compared a 10-minute human review (5/5 valid = 100% precision) with a ~1-minute AI review (7/8 valid = 87.5%, 1 out-of-scope `PRD.md` nitpick, 2 overlap → 10 unique valid findings).
  - **4 Trust Heuristics:** (1) Trust AI first for cross-component state propagation and concurrency bugs; (2) trust AI to audit test assertion completeness while humans verify negative HTTP status coverage; (3) discount out-of-scope `[docs]`/process nitpicks; (4) run a two-pass Human → AI workflow rather than AI-only review.
  - **Lab 08 Bug Hunt (`docs/bug-hunt.md`):** Found and fixed `5/5` defects in the Task API (`3 passed | 5 failed` → `8 passed | 0 failed` in ~7 min) covering pagination offset, case-insensitive search, `?done=false` strict boolean parsing, `DELETE` ownership `403`, and `DEFAULT_TASK.tags` shared-reference mutation.
  - **PR #17 Follow-up Fixes:** Preserved newly submitted `contactInfo` on form reset (`ListingForm.tsx`), disabled "Mark as Sold"/"Delete" while bumping (`ListingCard.tsx`), tracked per-ID `bumpingIds` and removed `setEditingListing(updated)` in `handleBump` (`MyListingsPage.tsx`), added a dev-only warning on `/latest-contact` errors (`ListingsPage.tsx`), hardened `bumpListing` with atomic conditional `updateMany` + `sanitizeListingForViewer` (`listings.service.ts`), and added server (`404`, `400` invalid `:id`, field immutability) and client (contact retention on submit, bump failure alert) tests.
- **What I learned:** Combining human codebase-convention review with a fast AI concurrency/state-flow pass nearly doubles valid defect detection, and manual inspection remains essential to catch subtle semantics (like `==` coercion and shallow array aliasing) that make fixes genuinely clean rather than merely green.


