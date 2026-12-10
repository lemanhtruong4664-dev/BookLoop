# BookLoop

Campus second-hand physical textbook exchange for **FPT University (Da Nang)** students (`1 listing = 1 book`).

- **Product Specification:** [`docs/PRD.md`](docs/PRD.md)
- **Engineering & Repo Conventions:** [`CLAUDE.md`](CLAUDE.md)

---

## Tech Stack

- **Frontend (`client/`):** React 18, Vite, TypeScript
- **Backend (`server/`):** Node.js, Express, TypeScript, `zod`
- **Database (`server/prisma/`):** Prisma ORM with SQLite locally (PostgreSQL in production)
- **Monorepo:** npm workspaces (`client`, `server`)

---

## Prerequisites

- **Node.js** `>= 20` (LTS or newer)
- **npm** `>= 10` (bundled with Node.js, supports npm workspaces)
- **Git**

Verify your versions before starting:

```bash
node -v
npm -v
```

---

## First-Time Setup & Local Run

Follow these steps in order after cloning the repository:

### 1. Clone the repository

```bash
git clone <repository-url>
cd BookLoop
```

### 2. Create your local `.env` file

Copy `.env.example` to `.env` at the repository root (the default SQLite settings work out of the box):

**macOS / Linux / Git Bash:**
```bash
cp .env.example .env
```

**Windows (PowerShell):**
```powershell
Copy-Item .env.example .env
```

### 3. Install dependencies across all workspaces

```bash
npm install
```

### 4. Apply Prisma SQLite migrations

Run the Prisma migration command from the `server` directory to create `server/prisma/dev.db` and generate Prisma Client:

```bash
cd server && npx prisma migrate dev --name init
cd ..
```

*(If using Windows PowerShell 5.1, run `cd server; npx prisma migrate dev --name init; cd ..`.)*

### 5. Start the development servers

From the repository root, start both the Express API (`:3000`) and Vite React client (`:5173`) together:

```bash
npm run dev
```

Once running, open:
- **Frontend Web App:** http://localhost:5173
- **Backend API Base URL:** http://localhost:3000/api/listings
- **Health Check:** http://localhost:3000/health

---

## Useful Commands

| Command | Description |
| --- | --- |
| `npm install` | Install all root, `client`, and `server` workspace dependencies |
| `npm run dev` | Run `server` (`:3000`) and `client` (`:5173`) concurrently |
| `npm run build` | Type-check and build both `server` and `client` |
| `cd server && npx prisma migrate dev --name <name>` | Create/apply a new local Prisma SQLite migration |
| `cd server && npx prisma studio` | Open Prisma Studio to inspect local SQLite data |

---

## Project Structure

```text
BookLoop/
├── .env.example                 # Template environment variables (copy to .env)
├── CLAUDE.md                    # Tech stack, architecture rules, and working commands
├── package.json                 # Root npm workspaces ("client", "server")
├── docs/
│   ├── PRD.md                   # Full product requirements & API contract
│   └── problem-statement.md     # Project problem statement
├── server/
│   ├── prisma/
│   │   └── schema.prisma        # Prisma schema (User & Listing models)
│   └── src/
│       ├── app.ts               # Express app & error handling middleware
│       ├── index.ts             # HTTP server entry point
│       ├── lib/prisma.ts        # Singleton PrismaClient instance
│       ├── routes/              # Thin Express route handlers
│       ├── schemas/             # Zod validation & courseCode normalization
│       └── services/            # Business logic & Prisma queries
└── client/
    ├── vite.config.ts           # Vite config (:5173) with /api proxy -> :3000
    └── src/
        ├── App.tsx              # Minimal root component
        ├── api/                 # Typed fetch wrappers for /api/listings
        ├── components/          # ListingForm & ListingCard components
        ├── pages/               # ListingsPage CRUD view
        └── types/               # Shared frontend TypeScript interfaces
```

---

## M1 REST API Endpoints (`US-01`)

| Method | Path | Description | Success Status |
| --- | --- | --- | --- |
| `GET` | `/health` | Server health check | `200` |
| `GET` | `/api/listings` | Paginated `AVAILABLE` listings (`{ items, total, page, totalPages }`) | `200` |
| `GET` | `/api/listings/:id` | Single listing by ID | `200` |
| `POST` | `/api/listings` | Create listing (normalizes `courseCode`, validates with `zod`) | `201` |
| `PUT` | `/api/listings/:id` | Full update of an existing listing | `200` |
| `DELETE` | `/api/listings/:id` | Permanently delete a listing | `204` |

Validation failures return HTTP `400` with `{ "error": "..." }`; missing listing IDs return HTTP `404` with `{ "error": "Listing not found" }`.

---

## Team & Role Rotation

Following the Session 6 UI & MVP merge (`feat/ui-listings`), team roles rotate for Sessions 7–10:

| Member | Student ID | Session 1–6 | Session 7–10 | Focus Areas (Session 7–10) |
| --- | --- | --- | --- | --- |
| Ngô Văn Duy Hiếu | DE180762 | Product/Spec Owner & Reviewer | **Security & DevOps Lead** | Semgrep / `npm audit` (Lab 07) & Render/Vercel deployment (Lab 09) |
| Lê Mạnh Trường | DE180717 | Tech Lead | **QA/Test Lead & Reviewer** | Cross-team code review (Lab 08) & regression testing |
| Từ Thị Vân Anh | DE180737 | QA/Test Lead & Security/DevOps | **Product/Spec Owner & Tech Lead** | `mvp-feedback` issue triage & final release |

