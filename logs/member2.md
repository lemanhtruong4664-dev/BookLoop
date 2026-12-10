# AI Engineering Log – Member 2 (BookLoop)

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
