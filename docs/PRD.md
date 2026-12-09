# Product Requirements Document (PRD) – BookLoop (v1.1)

| Field | Details |
| --- | --- |
| **Product** | BookLoop – Campus Second-Hand Textbook Exchange |
| **Target Beachhead** | FPT University – Da Nang Campus (Year 1–3 students) |
| **Timeline** | 9-week part-time MVP (10 course sessions) |
| **Team** | 3 students (1: Product/Spec Owner & Reviewer; 2: Tech Lead; 3: QA/Test & Security/DevOps Lead) |
| **Status** | v1.1 – Spec locked for M1 Scaffold (Session 2) |

---

## 1. Goal

BookLoop enables FPT University (Da Nang campus) students to list, discover, and filter available second-hand physical textbooks by exact course code, book type, condition, and price so they can coordinate fast face-to-face campus handoffs without wading through buried, stale Facebook or Zalo posts.

**MVP Pilot & `EXE101` Success Metrics (2-week start-of-term campus pilot):**
- **Supply:** `>= 30` real textbook listings posted by FPTU Da Nang students (initially seeded with `15–20` real team/classmate books).
- **Demand:** `>= 50` unique student visitors browsing or filtering listings during Week 1 of the term.
- **Core Value Proof:** `>= 10` listings marked `SOLD` within 14 days.
- **Usability:** Median listing creation time `< 60 seconds`; `>= 80%` of pilot testers report finding a textbook faster than on Facebook/Zalo.
- **Reliability & Security:** `0` unhandled `5xx` errors in pilot logs and `0` high/critical security vulnerabilities.

---

## 2. Users & roles

Year 1–3 students at **FPT University (Da Nang campus)** trading physical textbooks across 10-week terms (`30,000–120,000 VND` typical used price, or `0 VND` free pass-alongs):
- **Buyers** need individual books by exact course code (e.g., `JPD113`, `JPD123`, `MAE101`, `MAD101`, `PRO192`) without wasting meetups on pen-filled workbooks, disallowed photocopies, or already-sold books.
- **Sellers** want a `< 60 s` way to list finished textbooks individually and stop post-sale DMs immediately after handoff.

| Role | Description | Capabilities & Restrictions |
| --- | --- | --- |
| **Guest** | Unauthenticated visitor | - View, search, filter, sort, and paginate `AVAILABLE` listings.<br>- View listing details (`title`, `courseCode`, `price`, `condition`, `bookType`, `notes`, stale badge).<br>- **Cannot** view `contactInfo` (always `null` from API; UI prompts sign-in).<br>- **Cannot** create, edit, toggle status, or delete listings. |
| **Member** | Signed-in student (any valid email + password) | - All `Guest` capabilities.<br>- View seller `contactInfo` on `AVAILABLE` listings.<br>- Create individual textbook listings (`1 listing = 1 book`).<br>- View all own listings (`AVAILABLE` and `SOLD`) in **My Listings**.<br>- Edit, toggle `AVAILABLE` ↔ `SOLD`, and permanently delete **only own** listings (`ownerId === req.user.id`). |

*(No `Admin` role in v1.)*

---

## 3. User stories & acceptance criteria

### Must Have

#### US-01 (Must) – Manage Textbook Listings (CRUD) *(Session 2 M1 Scaffold)*
> As a seller, I want to create, view, edit, and delete an individual textbook listing with structured course and condition details so buyers know exactly what book I am offering before messaging me.

**Acceptance Criteria:**
1. **Valid creation & `courseCode` normalization:**
   - **Given** valid inputs (`title` 2–120 chars, `courseCode` such as `" jpd-113 "`, integer `price >= 0` in VND, `condition` in `LIKE_NEW | GOOD | FAIR`, `bookType` in `ORIGINAL | PHOTOCOPY`, `contactInfo` 3–120 chars, optional `notes <= 300` chars),
   - **When** `POST /api/listings` is submitted,
   - **Then** the server trims and strips spaces/hyphens from `courseCode`, converts it to uppercase (`"JPD113"`), validates it against `/^[A-Z]{2,4}\d{2,3}[A-Z]?$/`, persists the record with `status = "AVAILABLE"`, and returns HTTP `201` with the created listing JSON.
2. **Server-side `zod` validation on invalid input:**
   - **Given** missing required fields, `price < 0`, non-integer `price`, invalid `condition`/`bookType`, `notes > 300` chars, or invalid `courseCode` (e.g., `"BOOK1"`, `"12345"`),
   - **When** `POST /api/listings` or `PUT /api/listings/:id` is called,
   - **Then** the server rejects the request with HTTP `400` and `{ "error": "..." }` without writing to the database.
3. **Full update refreshes `updatedAt`:**
   - **Given** an existing listing,
   - **When** valid updated fields are submitted to `PUT /api/listings/:id`,
   - **Then** the server normalizes `courseCode`, persists the updates, refreshes `updatedAt`, and returns HTTP `200` with the updated listing JSON (or HTTP `404` `{ "error": "Listing not found" }` if the ID does not exist).
4. **Permanent deletion:**
   - **Given** an existing listing and user confirmation in the UI,
   - **When** `DELETE /api/listings/:id` is called,
   - **Then** the record is permanently removed from the database, HTTP `204` is returned, and subsequent `GET /api/listings/:id` returns HTTP `404` with `{ "error": "Listing not found" }`.

*(M1 Scope Note: In Session 2 scaffold, `US-01` endpoints operate without auth and `ownerId` is nullable so the team can verify CRUD end-to-end first. Auth and ownership enforcement are added in Session 3 via `US-03` & `US-04`.)*

---

#### US-02 (Must) – Browse, Search, Filter, Sort & Paginate Listings
> As a buyer during Week 1 of a new term, I want to search and filter available textbooks by course code, condition, book type, and budget—and see whether a listing might be stale—so I can find an available book in seconds.

**Acceptance Criteria:**
1. **Default public feed (`AVAILABLE` only, newest first, paginated):**
   - **Given** the database contains both `AVAILABLE` and `SOLD` listings,
   - **When** `GET /api/listings` is called with no query parameters,
   - **Then** the server returns HTTP `200` containing only `status = "AVAILABLE"` listings ordered by `updatedAt DESC`, paginated with defaults `page = 1`, `limit = 20` (max `50`), in exact shape `{ items, total, page, totalPages }`.
2. **Case-insensitive search & normalized `courseCode` matching:**
   - **Given** listings exist with `courseCode = "JPD113"` and `title = "Minna no Nihongo I"`,
   - **When** a user requests `GET /api/listings?q=jpd 113` or `GET /api/listings?q=minna`,
   - **Then** the server matches `q` case-insensitively against `title` OR normalized `courseCode` and returns matching `AVAILABLE` listings.
3. **Combinable filters & sorting:**
   - **Given** multiple `AVAILABLE` listings across prices, conditions, and book types,
   - **When** a user queries `GET /api/listings?condition=GOOD&bookType=ORIGINAL&maxPrice=80000&sort=price_asc`,
   - **Then** only `AVAILABLE` listings matching all supplied filters are returned sorted by `price ASC` (allowed `sort`: `newest`, `price_asc`, `price_desc`; invalid query params return HTTP `400` `{ "error": "..." }`).
4. **Computed 14-day stale warning badge:**
   - **Given** an `AVAILABLE` listing whose `updatedAt` is strictly older than `14 days` from now,
   - **When** rendered on the browse or detail screen,
   - **Then** the UI shows its relative age and a visible `"14+ days old — confirm availability"` badge computed client-side/on-read without cron jobs.

---

#### US-03 (Must) – Member Sign-up & Login
> As an FPTU Da Nang student (including K19+ cohorts without `@fpt.edu.vn` emails), I want to register and sign in with any valid email and password so I can view seller contacts and manage my own listings.

**Acceptance Criteria:**
1. **Registration with `bcrypt` hashing & JWT:**
   - **Given** a valid email (trimmed and lowercased), `password` (`>= 8` chars), and `displayName` (`2–50` chars),
   - **When** `POST /api/auth/register` is called,
   - **Then** the server validates inputs with `zod`, hashes the password with `bcrypt` (`saltRounds >= 10`), creates the `User`, and returns HTTP `201` with `{ token, user: { id, email, displayName } }` (never returning `passwordHash`).
2. **Duplicate email & validation rejection:**
   - **Given** an already-registered email (case-insensitive) or a password `< 8` chars,
   - **When** `POST /api/auth/register` is called,
   - **Then** the server returns HTTP `409` `{ "error": "Email already registered" }` for duplicates or HTTP `400` `{ "error": "..." }` for invalid inputs.
3. **JWT login & session verification:**
   - **Given** a registered `Member`,
   - **When** `POST /api/auth/login` is called with valid credentials, **Then** the server returns HTTP `200` with `{ token, user: { id, email, displayName } }` (JWT signed with `JWT_SECRET`, expires in `7d`, sent via `Authorization: Bearer <token>` on authenticated requests);
   - **When** email or password is incorrect, **Then** the server returns HTTP `401` `{ "error": "Invalid email or password" }`.

---

#### US-04 (Must) – Contact Privacy & Ownership Enforcement
> As a student seller, I want my Zalo/Messenger contact hidden from anonymous visitors and hidden automatically once my book is sold—and my listings protected from edits by other users—so I avoid scraping, post-sale spam, and tampering.

**Acceptance Criteria:**
1. **`contactInfo` masked for `Guest` users:**
   - **Given** an `AVAILABLE` listing with `contactInfo = "Zalo: 0905xxxxxx"`,
   - **When** an unauthenticated `Guest` calls `GET /api/listings` or `GET /api/listings/:id`,
   - **Then** the server returns `contactInfo: null` in the JSON payload and the UI displays a `"Sign in to view seller contact"` prompt.
2. **`contactInfo` masked when `SOLD`:**
   - **Given** a listing with `status = "SOLD"`,
   - **When** any non-owner (`Guest` or another `Member`) calls `GET /api/listings/:id`,
   - **Then** the server returns `contactInfo: null` (only the owner still sees their own `contactInfo`).
3. **Server-side auth & ownership enforcement (`401` / `403`):**
   - **Given** Listing A belongs to User 1 (`ownerId = user1.id`),
   - **When** an unauthenticated `Guest` calls `POST /api/listings`, `PUT /api/listings/:id`, `PATCH /api/listings/:id/status`, or `DELETE /api/listings/:id`, **Then** the server returns HTTP `401` `{ "error": "Authentication required" }`;
   - **When** authenticated User 2 (`user2.id !== user1.id`) calls `PUT`, `PATCH /status`, or `DELETE` on Listing A, **Then** the server returns HTTP `403` `{ "error": "Forbidden: you do not own this listing" }` and leaves Listing A unchanged.

---

#### US-05 (Must) – Seller Listing Lifecycle ("My Listings")
> As a seller, I want a single dashboard to view all my active and sold textbooks and toggle a book between `AVAILABLE` and `SOLD` in one click so I can stop buyer DMs right after handoff or reopen if a buyer no-shows.

**Acceptance Criteria:**
1. **Owner-only dashboard (`AVAILABLE` + `SOLD`):**
   - **Given** a signed-in `Member` owns 2 `AVAILABLE` listings and 1 `SOLD` listing,
   - **When** they call `GET /api/listings/mine`,
   - **Then** the server returns HTTP `200` with all 3 listings belonging to `req.user.id` (ordered by `updatedAt DESC`) and zero listings from other users.
2. **1-click mark as `SOLD`:**
   - **Given** an `AVAILABLE` listing owned by the signed-in `Member`,
   - **When** they click **"Mark as Sold"** (`PATCH /api/listings/:id/status` with `{ "status": "SOLD" }`),
   - **Then** `status` becomes `"SOLD"`, `updatedAt` refreshes, the listing disappears from the public `GET /api/listings` feed, and `contactInfo` is masked for non-owners.
3. **1-click reopen as `AVAILABLE`:**
   - **Given** a `SOLD` listing owned by the signed-in `Member`,
   - **When** they click **"Reopen as Available"** (`PATCH /api/listings/:id/status` with `{ "status": "AVAILABLE" }`),
   - **Then** `status` becomes `"AVAILABLE"`, `updatedAt` refreshes to now (clearing any stale badge), and the listing reappears in the public browse feed.

---

### Should Have

#### US-06 (Should) – Listing Detail View & 1-Click Copy Contact
> As a buyer, I want to view full book notes and copy the seller's contact in one click so I can message them on Zalo/Messenger without typos.

- **Given** an existing listing, **when** a user opens `/listings/:id`, **then** all book fields, seller `displayName`, relative `updatedAt`, and stale badge (if > 14 days) are displayed.
- **Given** a signed-in `Member` views an `AVAILABLE` listing on `/listings/:id`, **when** they click **"Copy Contact"**, **then** `contactInfo` is copied to clipboard and the button shows `"Copied!"`.

#### US-07 (Should) – Quick FPTU Course Chips & Filter Reset
> As a buyer checking high-demand FPTU courses, I want one-click course chips and a filter reset button.

- **Given** a user is on `/`, **when** they click a course chip (`JPD113`, `JPD123`, `MAE101`, `MAD101`, `PRO192`), **then** the feed filters immediately to `AVAILABLE` books for that `courseCode`.
- **Given** active filters return `0` results, **when** the user clicks **"Clear Filters"**, **then** all query params reset to defaults (`page = 1`, `sort = newest`).

### Could Have

#### US-08 (Could) – Pre-fill Last Used `contactInfo`
> As a seller listing 3–5 books at end of term, I want `contactInfo` pre-filled from my most recent listing so I do not retype it each time.

- **Given** a `Member` with `>= 1` prior listing opens `/listings/new`, **when** the form renders, **then** `contactInfo` is pre-filled with their latest listing's value (editable).
- **Given** a `Member` with `0` prior listings opens `/listings/new`, **when** the form renders, **then** `contactInfo` is empty with placeholder `"Zalo: 09xx... or Messenger link"`.

### Won't Have (v1)
Multi-book combos/carts, in-app chat, image uploads, online payments/shipping, multi-campus support, `@fpt.edu.vn`-only lock-in, OAuth/OTP/password-reset emails, Admin dashboard, cron auto-expiry, and fuzzy/external search engines.

---

## 4. Data model & API contract (first version)

Relational schema managed via Prisma ORM (`server/prisma/schema.prisma`).
**SQLite / PostgreSQL Compatibility Rule:** Store `condition`, `bookType`, and `status` as `String` in Prisma (SQLite does not support native Prisma `enum`) and enforce exact allowed values via `zod` on the server.

### Entity: `User`
| Field | Prisma Type | Constraints / Default | Description |
| --- | --- | --- | --- |
| `id` | `String` | `@id @default(cuid())` | Unique user ID |
| `email` | `String` | `@unique`, lowercase trimmed | Login email (any valid domain) |
| `passwordHash` | `String` | Required | `bcrypt` hash (never returned in API) |
| `displayName` | `String` | Required (`2–50` chars) | Student display name |
| `createdAt` | `DateTime` | `@default(now())` | Account creation timestamp |
| `listings` | `Listing[]` | `1:N` relation | Listings created by user |

### Entity: `Listing`
| Field | Prisma Type | Constraints / Default | Description |
| --- | --- | --- | --- |
| `id` | `String` | `@id @default(cuid())` | Unique listing ID |
| `title` | `String` | Required (`2–120` chars) | Book title (and edition/volume) |
| `courseCode` | `String` | Required, `@@index([courseCode])` | Normalized uppercase FPTU code (`/^[A-Z]{2,4}\d{2,3}[A-Z]?$/`) |
| `price` | `Int` | Required, `>= 0` (VND) | Asking price (`0` = free pass-along) |
| `condition` | `String` | `LIKE_NEW \| GOOD \| FAIR` (via `zod`) | Physical & annotation condition |
| `bookType` | `String` | `ORIGINAL \| PHOTOCOPY` (via `zod`) | Original print vs. photocopy |
| `status` | `String` | `@default("AVAILABLE")`: `AVAILABLE \| SOLD` | Current availability |
| `contactInfo` | `String` | Required (`3–120` chars) | Zalo/Messenger/email (masked for `Guest` & `SOLD`) |
| `notes` | `String?` | Optional (`<= 300` chars) | Extra details & campus meetup spot |
| `ownerId` | `String?` (M1) → `String` (S3) | FK → `User.id`, `@@index([ownerId])` | Nullable in Session 2 M1 scaffold; required once US-03 lands in Session 3 |
| `createdAt` | `DateTime` | `@default(now())` | Creation timestamp |
| `updatedAt` | `DateTime` | `@updatedAt`, `@@index([updatedAt])` | Last edit/status change (drives sort & 14-day stale badge) |

### Core REST API Contract
*(Express route order rule: register `GET /api/listings/mine` **before** `GET /api/listings/:id`.)*

| Method & Path | Auth | Purpose | Success / Error Status |
| --- | --- | --- | --- |
| `GET /health` | Public | Health & DB check (Session 9) | `200` / `503` |
| `POST /api/auth/register` | Public | Register `Member` | `201` / `400`, `409` |
| `POST /api/auth/login` | Public | Login & issue JWT | `200` / `400`, `401` |
| `GET /api/listings` | Optional | Public `AVAILABLE` feed (`{ items, total, page, totalPages }`) | `200` / `400` |
| `GET /api/listings/mine` | Member | Current user's `AVAILABLE` + `SOLD` listings | `200` / `401` |
| `GET /api/listings/:id` | Optional | Single listing detail (masks `contactInfo` per US-04) | `200` / `404` |
| `POST /api/listings` | Member *(Public in M1)* | Create listing | `201` / `400`, `401` |
| `PUT /api/listings/:id` | Owner *(Public in M1)* | Full update listing | `200` / `400`, `401`, `403`, `404` |
| `PATCH /api/listings/:id/status` | Owner | Toggle `AVAILABLE` ↔ `SOLD` | `200` / `400`, `401`, `403`, `404` |
| `DELETE /api/listings/:id` | Owner *(Public in M1)* | Permanently delete listing | `204` / `401`, `403`, `404` |

---

## 5. Main screens / flow

1. **Browse & Search Feed (`/`)** – Search bar (`q`), filters (`condition`, `bookType`, `maxPrice`), sort dropdown, course chips, responsive cards (`courseCode`, `bookType`, `condition`, VND price / `"Free"`, relative `updatedAt`, 14-day stale badge), and `Previous / Next` pagination.
2. **Listing Detail (`/listings/:id`)** – Full book details, seller `displayName`, masked contact CTA (`Guest`) or visible `contactInfo` + **"Copy Contact"** (`Member`, when `AVAILABLE`), plus owner actions (**Edit**, **Mark as Sold / Reopen**, **Delete**).
3. **Auth Screens (`/login`, `/register`)** – Email + password forms with inline validation errors.
4. **Create / Edit Listing (`/listings/new`, `/listings/:id/edit`)** – Single-screen mobile-friendly form (`<= 8` fields, `< 60 s` completion) with live uppercase `courseCode` preview and `notes` character counter.
5. **My Listings (`/my-listings`)** – Seller dashboard showing all owned `AVAILABLE` and `SOLD` books with 1-click status toggle, Edit, and Delete.

```text
[Seller] Register/Login -> /listings/new (<60s) -> Live in feed -> Campus handoff -> /my-listings -> 1-click "Mark as Sold"
[Buyer]  Open "/" -> Search "JPD113" + Filter ORIGINAL/maxPrice -> /listings/:id -> Sign In -> Copy Contact -> Campus meetup