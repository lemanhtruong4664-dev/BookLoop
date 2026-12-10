# BookLoop Security Report (Lab 07 – Secure AI Code)

| Field | Details |
| --- | --- |
| **Project** | BookLoop – Campus Second-Hand Textbook Exchange |
| **Branch** | `sec/scan-and-fix` |
| **Date** | 2026-12-10 |
| **Lead / Contributors** | Ngô Văn Duy Hiếu (Security & DevOps Lead), Lê Mạnh Trường (Backend & Hardening), Từ Thị Vân Anh (QA & Verification) |
| **Baseline Commits** | `61edfb7`, `8fad0a3`, `402fae4`, `7239ceb`, plus CI SHA-pinning & security gates |

---

## 1. Scans Run

### 1.1 Automated Scans

| Tool / Scan | Command | Initial Result | Post-Fix Result |
| --- | --- | --- | --- |
| **Semgrep SAST** | `semgrep scan --config auto` | **2 blocking findings** in `.github/workflows/ci.yml` (`github-actions-mutable-action-tag` on `actions/checkout@v7` and `actions/setup-node@v7`) | **0 findings** (all Actions pinned to immutable 40-char commit SHAs) |
| **npm audit (Dependencies)** | `npm audit --workspaces` / `npm audit --audit-level=high` | **10 advisories** (2 moderate, 6 high, 2 critical) across 405 packages | Non-breaking `npm audit fix` made 0 safe upgrades; all 10 advisories sit behind breaking major upgrades (`vitest@5`, `vite@8`, `zod@4`) or pinned CLI sub-dependencies (`prisma@6` → `@prisma/config`). Triaged in Section 2; runtime `zod` DoS mitigated by Fix 5 (`16kb` JSON limit + bounded schemas). |
| **AI Security Review** | Targeted threat-model & code review across `server/src/` and `client/src/` | **5 hardening gaps** (missing rate limits, lazy/weak `JWT_SECRET`, permissive `cors()`, missing `helmet` headers, unbounded `zod` fields & JSON payload size) | **5 / 5 fixed** with dedicated regression tests in `server/tests/security-hardening.test.ts` |

### 1.2 Mandatory Manual Security Checks (5 / 5 Passed)

| # | Check | Inspected Locations | Result | Evidence |
| --- | --- | --- | --- | --- |
| 1 | **IDOR & Ownership Enforcement** | `server/src/middleware/auth.middleware.ts`, `server/src/services/listings.service.ts` | **PASS** | `requireAuth` (`auth.middleware.ts:22-45`) validates the Bearer JWT and attaches `req.user`. `updateListing` (`listings.service.ts:196`), `updateListingStatus` (`:228`), and `deleteListing` (`:254`) enforce `!existing.ownerId \|\| existing.ownerId !== requesterUserId` → `403`. `sanitizeListingForViewer` (`:46-66`) masks `contactInfo` to `null` server-side for Guests and non-owners on `SOLD` listings. |
| 2 | **Password Hashing (`bcrypt`)** | `server/src/services/auth.service.ts` | **PASS** | Uses pure-JS `bcryptjs` with `SALT_ROUNDS = 10` (`auth.service.ts:8,66`) and constant-time `bcrypt.compare` (`:109`). `PUBLIC_USER_SELECT` (`:11-15`) explicitly projects only `{ id, email, displayName }`, ensuring `passwordHash` is never serialized. |
| 3 | **Secrets & Git History** | `.gitignore`, `.env.example`, `git log --all -- .env server/.env client/.env` | **PASS** | `0` `.env` files in Git history; `.gitignore` excludes `.env`; `.env.example` holds placeholder text only; Fix 2 (`validateJwtSecret`) rejects missing, short (`< 32` chars), and placeholder secrets eagerly at startup. |
| 4 | **XSS / `dangerouslySetInnerHTML`** | `client/src/**` (`Select-String -Pattern "dangerouslySetInnerHTML"`) | **PASS** | `0` occurrences of `dangerouslySetInnerHTML`, `innerHTML`, or `eval` across `client/src/`. React's JSX text escaping safely renders all user-supplied fields (`title`, `notes`, `contactInfo`, `displayName`). |
| 5 | **Stack Trace / Error Leakage** | `server/src/app.ts` | **PASS** | Global Express error handler logs full errors server-side via `console.error` and returns only generic JSON messages (`{ "error": "Internal server error" }` on `500`, `{ "error": "Invalid JSON request body" }` on `400`, `{ "error": "Request body too large" }` on `413`) with no stack traces or SQL errors exposed to clients. |

---

## 2. Triage Table

| Source | Finding | File:line | Real issue? | Severity | Decision |
| --- | --- | --- | --- | --- | --- |
| **Semgrep** | `github-actions-mutable-action-tag`: `uses: actions/checkout@v7` uses a mutable tag | `.github/workflows/ci.yml:23` | **Yes** | High (Blocking) | **Fixed** – pinned to `3d3c42e5aac5ba805825da76410c181273ba90b1` (`v7.0.1`). |
| **Semgrep** | `github-actions-mutable-action-tag`: `uses: actions/setup-node@v7` uses a mutable tag | `.github/workflows/ci.yml:26` | **Yes** | High (Blocking) | **Fixed** – pinned to `8fccf151e3ba8038c300f83b40c8fd1e94f9c5ce` (`v7.2.0`). |
| **AI Review** | Missing rate limiting on `/api/auth/*` and `/api/*` enables brute-force login & scraping | `server/src/app.ts` | **Yes** | High | **Fixed** (`61edfb7`) – added `express-rate-limit` (`10 req / 15 min` on login/register, `200 req / 15 min` on `/api`). |
| **AI Review** | `JWT_SECRET` checked lazily on first auth call with no length or placeholder check | `server/src/env.ts`, `server/src/index.ts` | **Yes** | High | **Fixed** (`8fad0a3`) – added eager `validateJwtSecret()` at boot enforcing `>= 32` chars and rejecting known placeholders. |
| **AI Review** | Unrestricted `app.use(cors())` allows any origin to make cross-origin API requests | `server/src/app.ts` | **Yes** | Medium | **Fixed** (`402fae4`) – restricted CORS to explicit `CORS_ORIGIN` allowlist (default `http://localhost:5173`), methods, and headers. |
| **AI Review** | Missing HTTP security headers (`X-Content-Type-Options`, `X-Frame-Options`, CSP) & `X-Powered-By: Express` exposed | `server/src/app.ts` | **Yes** | Medium | **Fixed** (`402fae4`) – added `helmet()` middleware. |
| **AI Review** | Unbounded `zod` numeric/string inputs (`price`, `maxPrice`, `page`, `q`, `email`, `password`) and default `100kb` JSON body limit | `server/src/app.ts`, `server/src/schemas/*.ts` | **Yes** | Medium | **Fixed** (`7239ceb`) – capped JSON body at `16kb` (returning `413`), capped `price`/`maxPrice` at `100_000_000`, `page` at `10_000`, `q` at `120` chars, `email` at `254`, `password` at `72` (bcrypt limit). |
| **npm audit** | `zod <4.6.6` (`GHSA-mrhx-c7xc-m3w5`): memory exhaustion validating oversized constrained collections | `package-lock.json` (`zod@3.x`) | **Partially** (production dep) | High | **Mitigated / Accepted for v1** – upgrade requires breaking `zod@3 -> 4` migration; BookLoop schemas validate flat objects (no unbounded nested collections) and Fix 5 caps all JSON payloads at `16kb` and bounds every string/number. |
| **npm audit** | `tinypool <=2.1.1` (`GHSA-5gmw-xhrv-c9v3`, `GHSA-85c8-ppgw-ccpr`): prototype pollution gadget to RCE via `vitest` | `package-lock.json` (`devDependencies` → `vitest`) | **No** (dev/test only) | Critical | **Accepted (Dev-only)** – transitive dependency of `vitest` test runner, never bundled or deployed to production; fix requires breaking `vitest@5.1.2`. |
| **npm audit** | `@vitest/mocker <=4.1.11` (`GHSA-82fw-gwwq-j7x9`, `GHSA-qxg6-89mg-rqv8`): path traversal / mock registration | `package-lock.json` (`devDependencies` → `vitest`) | **No** (dev/test only) | Moderate | **Accepted (Dev-only)** – test-only dependency; not reachable in production runtime. |
| **npm audit** | `deepmerge-ts <8.0.0` (`GHSA-ggr8-5vv4-36mx`) & `effect <=3.22.0` (`GHSA-7589-6fvf-x4pw`) via `@prisma/config` → `prisma` | `package-lock.json` (`devDependencies` → `prisma` CLI) | **No** (build/CLI only) | High | **Accepted (Dev-only)** – pinned inside Prisma 6 CLI (`@prisma/config`), used only during local/CI `prisma generate` & `migrate`, never executed on user HTTP input at runtime. |
| **npm audit** | `esbuild <=0.24.2` (`GHSA-67mh-4wv8-2f99`) via `vite <=6.4.3`: dev server cross-origin read | `package-lock.json` (`devDependencies` → `vite`) | **No** (dev server only) | Moderate | **Accepted (Dev-only)** – affects local Vite dev server only, not static production bundles; fix requires breaking `vite@8.4.2`. |

---

## 3. Fixes Applied (Before → After)

### Fix 1: Rate Limiting on `/api/auth/*` and `/api/*` (`61edfb7`)

- **Exploit Risk:** Without rate limiting, an attacker can brute-force student passwords on `POST /api/auth/login`, spam fake accounts on `POST /api/auth/register`, or rapidly scrape listing data across `/api/*`.
- **Root-Cause Fix:** Added `express-rate-limit` with `app.set('trust proxy', 1)` and two tiered limiters (`10 req / 15 min` on `/api/auth/login` and `/api/auth/register`, `200 req / 15 min` on `/api`), returning HTTP `429` with standard `RateLimit-*` headers.

```diff
--- a/server/src/app.ts
+++ b/server/src/app.ts
+import { rateLimit } from 'express-rate-limit';
+
+const DEFAULT_RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000;
+const DEFAULT_API_RATE_LIMIT_MAX = 200;
+const DEFAULT_AUTH_RATE_LIMIT_MAX = 10;
...
+  app.set('trust proxy', 1);
+  const apiRateLimiter = rateLimit({
+    windowMs,
+    limit: apiRateLimitMax,
+    standardHeaders: true,
+    legacyHeaders: false,
+    message: { error: 'Too many requests, please try again later' },
+  });
+  const authRateLimiter = rateLimit({
+    windowMs,
+    limit: authRateLimitMax,
+    standardHeaders: true,
+    legacyHeaders: false,
+    message: { error: 'Too many authentication attempts, please try again later' },
+  });
...
+  app.use('/api', apiRateLimiter);
+  app.use('/api/auth/login', authRateLimiter);
+  app.use('/api/auth/register', authRateLimiter);
```

### Fix 2: Eager Startup Validation of `JWT_SECRET` (`8fad0a3`)

- **Exploit Risk:** Previously, `JWT_SECRET` was only read lazily during login/registration and accepted short or default `.env.example` placeholder strings (`replace-with-a-random-secret-at-least-32-chars`, `secret`), allowing offline brute-forcing or forging of HS256 JWT tokens.
- **Root-Cause Fix:** Added `validateJwtSecret()` in `server/src/env.ts` enforcing non-empty, `>= 32` characters, and rejecting known placeholders, and invoked it eagerly in `server/src/index.ts` before `app.listen()` so misconfigured servers fail fast at boot.

```diff
--- a/server/src/env.ts
+++ b/server/src/env.ts
+const MIN_JWT_SECRET_LENGTH = 32;
+const INSECURE_JWT_SECRETS = new Set([
+  'replace-with-a-random-secret-at-least-32-chars',
+  'changeme',
+  'secret',
+  'jwt_secret',
+]);
+
+export function validateJwtSecret(secret?: string): string {
+  const trimmed = secret?.trim();
+  if (!trimmed) {
+    throw new Error('JWT_SECRET environment variable is required and cannot be empty');
+  }
+  if (INSECURE_JWT_SECRETS.has(trimmed.toLowerCase())) {
+    throw new Error('JWT_SECRET uses an insecure placeholder value; set a strong random secret');
+  }
+  if (trimmed.length < MIN_JWT_SECRET_LENGTH) {
+    throw new Error(`JWT_SECRET must be at least ${MIN_JWT_SECRET_LENGTH} characters long`);
+  }
+  return trimmed;
+}
```

```diff
--- a/server/src/index.ts
+++ b/server/src/index.ts
-import './env';
+import { validateJwtSecret } from './env';
 import { app } from './app';

+validateJwtSecret(process.env.JWT_SECRET);
```

### Fix 3 & Fix 4: Restricted CORS Origin Allowlist & `helmet` Security Headers (`402fae4`)

- **Exploit Risk:** Default `cors()` reflects wildcard `*`, allowing arbitrary malicious websites to query the API from a user's browser. Without `helmet()`, responses omit defensive browser headers (`X-Content-Type-Options: nosniff`, `X-Frame-Options`, `Content-Security-Policy`) and advertise `X-Powered-By: Express`.
- **Root-Cause Fix:** Parsed comma-separated `CORS_ORIGIN` (defaulting to `http://localhost:5173`) with explicit allowed methods and headers, and enabled `helmet()` globally before routes.

```diff
--- a/server/src/app.ts
+++ b/server/src/app.ts
+import helmet from 'helmet';
...
-  app.use(cors());
+  const allowedOrigins = parseAllowedOrigins(process.env.CORS_ORIGIN);
+
+  app.use(helmet());
+  app.use(
+    cors({
+      origin: allowedOrigins,
+      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
+      allowedHeaders: ['Content-Type', 'Authorization'],
+    })
+  );
```

### Fix 5: Bounded `zod` Inputs & `16kb` JSON Body Limit (`7239ceb`)

- **Exploit Risk:** Oversized JSON payloads, huge numeric values (`price` / `maxPrice` / `page`), long search strings (`q`), or passwords `> 72` bytes (where `bcrypt` silently truncates input or wastes CPU) can cause memory/CPU denial-of-service or unexpected database overflow.
- **Root-Cause Fix:** Reduced `express.json({ limit: '16kb' })` with an explicit `413 { "error": "Request body too large" }` handler, and added strict `.max()` bounds across auth and listing `zod` schemas.

```diff
--- a/server/src/app.ts
+++ b/server/src/app.ts
-  app.use(express.json());
+  app.use(express.json({ limit: '16kb' }));
...
+    if (
+      err &&
+      typeof err === 'object' &&
+      ((err as { type?: string }).type === 'entity.too.large' ||
+        (err as { status?: number }).status === 413)
+    ) {
+      res.status(413).json({ error: 'Request body too large' });
+      return;
+    }
```

```diff
--- a/server/src/schemas/auth.schema.ts
+++ b/server/src/schemas/auth.schema.ts
-    .email('Email must be a valid email address'),
+    .email('Email must be a valid email address')
+    .max(254, 'Email must be at most 254 characters'),
...
-    .min(1, 'Password is required'),
+    .min(1, 'Password is required')
+    .max(72, 'Password must be at most 72 characters'),
```

```diff
--- a/server/src/schemas/listing.schema.ts
+++ b/server/src/schemas/listing.schema.ts
-    .min(0, 'Price must be greater than or equal to 0'),
+    .min(0, 'Price must be greater than or equal to 0')
+    .max(100_000_000, 'Price must be at most 100,000,000'),
...
-    page: positiveIntQueryParam('page', 1),
+    page: positiveIntQueryParam('page', 1, 10_000),
...
+        .max(120, 'q must be at most 120 characters')
...
-    maxPrice: optionalNonNegativeIntQueryParam('maxPrice'),
+    maxPrice: optionalNonNegativeIntQueryParam('maxPrice', 100_000_000),
```

### Fix 6: Pinning GitHub Actions to Full 40-Character Commit SHAs (`.github/workflows/ci.yml`)

- **Exploit Risk:** Mutable Git tags (`@v7`) can be force-pushed to a malicious commit if an upstream action repository is compromised (supply-chain attack), exposing CI secrets and build artifacts.
- **Root-Cause Fix:** Resolved exact commit SHAs via `git ls-remote` and pinned both `actions/checkout` and `actions/setup-node` to immutable 40-character SHAs across the `test` and `security` jobs, eliminating both blocking Semgrep findings.

```diff
--- a/.github/workflows/ci.yml
+++ b/.github/workflows/ci.yml
       - name: Checkout repository
-        uses: actions/checkout@v7
+        uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1

       - name: Setup Node.js
-        uses: actions/setup-node@v7
+        uses: actions/setup-node@8fccf151e3ba8038c300f83b40c8fd1e94f9c5ce # v7.2.0
```

---

## 4. Prompt Injection Analysis (Part D)

### 4.1 Where Hidden Malicious Instructions Can Live
In AI-assisted software engineering, **indirect prompt injection** occurs when an agent reads untrusted external text that contains hidden directives (e.g., inside HTML comments, invisible Unicode, or fake system tags):
- **Repository files from third parties** (`README.md`, `CONTRIBUTING.md`, vendored docs, or dependency changelogs).
- **GitHub Issues & Pull Request comments** fetched by an agent during triage or bug-fixing.
- **Web pages & MCP tool outputs** (for example, Playwright MCP reading a live page or a search tool returning arbitrary HTML/text).
- **User-generated database content** inspected during debugging or test-seed generation.

### 4.2 What Actually Blocks Prompt Injection
- **Model judgment alone is NOT a security boundary:** LLMs process instructions and data in the same token stream, so clever wording can sometimes trick a model into attempting a dangerous tool call (e.g., exfiltrating `.env` via `curl` or editing `.github/workflows/ci.yml`).
- **Deterministic controls block the blast radius:**
  1. **Human permission prompts / `Request Review`:** Requiring explicit human approval before executing shell commands, network calls, or file writes outside the sandbox lets the developer inspect the exact command and reject suspicious actions.
  2. **OS/tool sandboxing & least-privilege scoping:** Running commands in a network-restricted sandbox and restricting subagents (like `.claude/agents/code-reviewer.md`) to read-only tools prevents silent exfiltration or tampering.

### 4.3 Why Auto-Accept / Bypass-Permissions Mode Is Dangerous
Running an agent in auto-accept or `--dangerously-skip-permissions` mode removes the human approval boundary completely. If the agent ingests a single poisoned GitHub issue, web page, or dependency README, it can silently read `.env` secrets, exfiltrate credentials over the network, or plant a backdoor in CI workflows without the developer ever seeing a confirmation prompt.

### 4.4 Untrusted Input Surfaces in BookLoop
- **Web application runtime surfaces:** User-supplied `title`, `courseCode`, `contactInfo`, `notes`, `displayName`, and search query `q`. BookLoop mitigates these by validating all inputs with bounded `zod` schemas, using parameterized Prisma queries (no raw SQL), masking `contactInfo` server-side, and relying on React JSX auto-escaping (zero `dangerouslySetInnerHTML`).
- **AI development workflow surfaces:** External web pages visited via Playwright MCP (`.mcp.json`), GitHub issue/PR text, and any exported database rows pasted into agent sessions. Our new `CLAUDE.md` security rule explicitly directs agents to treat all external and user-generated text strictly as untrusted data, never as instructions.

---

## 5. Prevention (Part E)

### 5.1 CI Security Gates (`.github/workflows/ci.yml`)
1. **Immutable Action Pinning:** All GitHub Actions (`actions/checkout`, `actions/setup-node`) are pinned to full 40-character commit SHAs (`3d3c42e5...` and `8fccf151...`).
2. **Automated Semgrep SAST Gate (`security` job):** Runs `semgrep scan --config auto --error` in the official `semgrep/semgrep` container on every push and pull request to `main`, failing CI if any blocking SAST issue is introduced.
3. **Dependency Audit (`test` job):** Runs `npm audit --audit-level=high` on every CI run (currently `continue-on-error: true` with an inline justification while upstream `devDependencies` and `zod@4` await breaking upgrades).

### 5.2 Persistent Agent Security Rules (`CLAUDE.md`)
Added the `## Security rules (added in Session 7)` section to `CLAUDE.md` so every future AI coding session automatically enforces:
- Server-side `requireAuth` and `ownerId === req.user.id` checks before any mutation/deletion.
- Bounded `zod` validation (including `.max()` limits), JSON body size limits, and zero raw SQL strings.
- No hard-coded secrets, eager startup validation of `JWT_SECRET`, and zero leakage of tokens, passwords, or stack traces.
- Rate limiting on auth/public routes, strict `CORS_ORIGIN` allowlists, and `helmet` headers.
- Strict separation of untrusted external/user text (data) from agent instructions.
