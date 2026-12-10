# AI Engineering Log – Ngô Văn Duy Hiếu (DE180762) – BookLoop

## 2026-12-09 – US-02: Browse, Search, Filter, Sort & Paginate Listings

- **Goal**: Implement public textbook discovery (`GET /api/listings` and `/`) supporting `AVAILABLE`-only default feed, case-insensitive search across `title` and normalized `courseCode`, combinable filters (`condition`, `bookType`, `maxPrice`), sorting (`newest`, `price_asc`, `price_desc`), pagination (`{ items, total, page, totalPages }`), and the client-side 14-day stale warning badge.
- **Key prompt(s)**:
  - *"Read `docs/PRD.md` and `CLAUDE.md` strictly. Plan US-02 (Browse, Search, Filter, Sort & Paginate Listings) only—do not implement US-07 course chips yet. Present a step-by-step plan and execute Step 1 after approval."*
- **What the agent did**:
  - Added strict `zod` query validation (`listListingsQuerySchema`) in `server/src/schemas/listing.schema.ts` with `page = 1`, `limit = 20` (max `50`), and `400 { "error": "..." }` on invalid query params.
  - Updated `listAvailableListings` in `server/src/services/listings.service.ts` to filter `status = "AVAILABLE"`, normalize `q` for course code matching (so `"jpd 113"` matches `"JPD113"`), apply combinable filters/sorting, and return `{ items, total, page, totalPages }`.
  - Built `ListingFilters.tsx`, updated `ListingsPage.tsx` with debounced search/pagination controls, and added `formatRelativeAge` in `ListingCard.tsx` to render `"14+ days old — confirm availability"` when `updatedAt` is strictly older than 14 days.
- **What I checked**:
  - Reviewed `git diff` line-by-line across all 8 modified application files (`listing.schema.ts`, `listings.service.ts`, `listing.ts`, `listings.ts`, `ListingFilters.tsx`, `ListingCard.tsx`, `ListingsPage.tsx`, and `App.css`).
  - Tested `GET /api/listings` manually with `?q=jpd 113`, `?q=minna`, combinable filters (`condition=GOOD&bookType=ORIGINAL&maxPrice=80000&sort=price_asc`), out-of-range query params (`limit=100`, `maxPrice=-5` → HTTP `400`), and backdated timestamps (> 14 days) to confirm the stale badge logic.
- **What was wrong / what I changed**:
  - Instead of stopping after Step 1 for checkpoint review, the agent executed all planned backend and frontend steps in a single turn across 8 application files. Although the code passed our manual checks without scope creep into US-07, reviewing a 500+ line multi-file diff at once was much slower and riskier. We immediately added an explicit one-step-at-a-time approval rule to `CLAUDE.md` before starting US-03.
- **What I learned**:
  - AI agents tend to optimize for completing the whole plan unless constrained both in `CLAUDE.md` and in each turn's prompt (`"Proceed with Step 1 only, then stop"`). Persistent workflow rules in `CLAUDE.md` keep diffs small, reviewable, and easy to commit atomically.

## 2026-12-10 – Lab 05: Read-Only `code-reviewer` Subagent & Feature 4 (`US-07`) PR Review
- **Goal:** Automate pre-PR code review against `docs/PRD.md` and `CLAUDE.md` using a read-only subagent, then validate Feature 4 (`US-07`) before merging.
- **Key prompt(s):** Created `.claude/agents/code-reviewer.md` with `tools: Read, Grep, Glob, Bash`, then ran it in a fresh conversation on `feat/us-07-course-chips`.
- **What the agent did:** Reviewed all 4 changed files for `US-07` + URL sync without editing any file, verified `27/27` client tests and `tsc --noEmit`, reported 3 `[LOW]` findings, and concluded `Ready for PR: yes`.
- **What I checked:** Verified the subagent respected read-only constraints, checked its 3 `[LOW]` findings against the actual lines (`ListingsPage.tsx:78`, `ListingsPage.tsx:591`, `us07-course-chips.test.tsx:199`), and approved the PR on GitHub.
- **What was wrong / what I changed:** When running `code-reviewer` before committing, `git diff main...HEAD` was empty because changes were still uncommitted; we noted to check both `git diff` and `git status` (or commit first) so untracked test files are always reviewed.
- **What I learned:** Running a read-only reviewer subagent in a fresh context avoids confirmation bias and catches subtle UI/test issues without risking unintended code edits.

## 2026-12-10 – Session 6 (Lab 06): v0 UI Selection & `feat/ui-listings` PR Review
- **Goal:** Select the best v0 UI direction against `docs/PRD.md` user flows and review/merge the Session 6 UI & MVP pull request (`feat/ui-listings`).
- **What I did & checked:**
  - Evaluated 2 v0 UI options against `docs/PRD.md` user flows and selected **Option A** (card grid + FPTU course chips) for cleaner scanning on 375 px mobile screens.
  - Verified the `code-reviewer` subagent findings on `feat/ui-listings`, confirmed fixes were addressed, and reviewed/merged the PR into `main`.
- **What I learned:** Grounding UI option selection in concrete PRD user flows and 375 px mobile ergonomics—paired with an automated `code-reviewer` pass—keeps design decisions objective and PR merges low-risk.

## 2026-12-10 – Session 7 (Lab 07): Security Scan Coordination, CI Gates & Security Report
- **Goal:** Coordinate Lab 07 (`sec/scan-and-fix`) end-to-end: run Semgrep SAST and `npm audit`, resolve CI supply-chain findings, add automated CI security gates, codify agent security rules in `CLAUDE.md`, and publish `docs/security-report.md`.
- **What I did & checked:**
  - Ran `semgrep scan --config auto` (found 2 blocking `github-actions-mutable-action-tag` issues in `.github/workflows/ci.yml`) and `npm audit --workspaces` (triaged 10 advisories; verified non-breaking `npm audit fix` had no safe upgrades and documented dev-only / mitigated risks).
  - Pinned `actions/checkout` (`3d3c42e5aac5ba805825da76410c181273ba90b1`) and `actions/setup-node` (`8fccf151e3ba8038c300f83b40c8fd1e94f9c5ce`) to 40-char commit SHAs, added the `security` (`semgrep/semgrep`) CI job and `npm audit --audit-level=high` step, added `## Security rules (added in Session 7)` to `CLAUDE.md`, and compiled `docs/security-report.md` (including Prompt Injection analysis).
- **What I learned:** Pinning CI Actions to commit SHAs and gating PRs with Semgrep + persistent `CLAUDE.md` security rules turns one-off security fixes into repeatable guardrails, while human permission prompts—not model judgment alone—are what stop indirect prompt injection.


