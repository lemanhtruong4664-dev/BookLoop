# CLAUDE.md

## Project

BookLoop – a campus web app for FPT University (Da Nang) students to list, search, and buy/sell second-hand physical textbooks (`1 listing = 1 book`). Full specification: `docs/PRD.md`.

## Tech stack

- Frontend: React + Vite + TypeScript (`client/`)
- Backend: Node.js + Express + TypeScript (`server/`)
- Database: Prisma ORM, SQLite locally (`server/prisma/schema.prisma`); PostgreSQL in production (Session 9)
- Validation: `zod`
- Repo: single repo with npm workspaces (`client`, `server`)

## Architecture & structure

- `server/src/routes/` – Thin Express route handlers (input validation with `zod` and HTTP status mapping only)
- `server/src/services/` – Business logic and Prisma queries
- `server/src/schemas/` – `zod` validation schemas
- `client/src/pages/` – Page-level React views (keeping `App.tsx` minimal)
- `client/src/components/` – Reusable UI components
- `client/src/api/` – Typed API client functions

## Commands

*(Keep this section strictly accurate to what works right now; update when tests/linters are added in Session 4.)*

```bash
npm install                                    # install all workspace dependencies
npm run dev                                    # run client (:5173) and server (:3000) together
cd server && npx prisma migrate dev --name <n> # apply Prisma schema changes locally
```

## Workflow rules for the agent

- When executing a multi-step plan, implement only ONE step at a time and wait for explicit approval before moving to the next step.
- Prefer pure-JS packages (e.g., `bcryptjs` instead of native `bcrypt`) to ensure smooth builds on Windows, and never commit build/dev cache folders like `.vite/`.
