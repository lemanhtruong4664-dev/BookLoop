# Bug Hunt Report – Lab 08 Part B (Task API)

> Session target: `Instructor/demos/bug-hunt/` task API app (`src/app.js`, `src/store.js`)  
> Method: **Reproduce → Isolate → Hypothesise → Fix → Regression test**

---

## 1. Summary

- **Bugs found:** `5 / 5`
- **Test suite result:** `npm test` improved from **`3 passed | 5 failed`** → **`8 passed | 0 failed`**
- **Total time:** **~7 minutes** (human + agent combined)
  - **Agent reproduce & isolate:** `38s`
  - **Agent verify, fix & regression test:** `26s`
  - **Human manual code inspection & verification:** `~6 min`

### Per-Bug Breakdown

| Bug | Area | File | Root Cause | Fix Summary | Status |
| --- | --- | --- | --- | --- | --- |
| **Bug 1** | Pagination (`GET /api/tasks`) | `src/app.js` | Off-by-one page offset (`page * limit`) skipped page 1 | Changed offset to `(page - 1) * limit` | Fixed & Verified |
| **Bug 2** | Case-insensitive search (`?q=`) | `src/app.js` | Case-sensitive `.includes(req.query.q)` missed mixed-case matches | Lowercased both `t.title` and `req.query.q` before `.includes(...)` | Fixed & Verified |
| **Bug 3** | `?done=false` boolean parsing | `src/app.js` | `Boolean("false")` evaluates to `true`, combined with loose equality `==` | Replaced with strict comparison `t.done === (req.query.done === "true")` | Fixed & Verified |
| **Bug 4** | `DELETE /api/tasks/:id` ownership check | `src/app.js` | Missing authorization check allowed any authenticated user to delete another user's task | Added `ownerId !== req.userId` guard returning HTTP `403 Forbidden` before `tasks.splice` | Fixed & Verified |
| **Bug 5** | Shared `DEFAULT_TASK.tags` mutation | `src/store.js` | `Object.assign(DEFAULT_TASK, ...)` mutated the shared template in place and shallow spread `{ ...task }` still shared the `tags` array reference | Built a fresh object via `{ ...DEFAULT_TASK, ..., tags: tags ? [...tags] : [] }` without mutating `DEFAULT_TASK` | Fixed & Verified |

---

## 2. Step-by-Step Debugging Log (`Reproduce → Isolate → Hypothesise → Fix → Regression test`)

### Baseline Reproduction

Running `npm test` against `Instructor/demos/bug-hunt/` before any fixes produced:

```text
3 passed | 5 failed
```

Each of the 5 failing tests mapped cleanly to one defect across `src/app.js` and `src/store.js`.

---

### Bug 1 — Pagination Off-by-One (`src/app.js`)

1. **Reproduce:** `GET /api/tasks?page=1&limit=2` failed its pagination test by returning items starting at index `2` instead of index `0` (skipping the first page entirely).
2. **Isolate:** Located the slice calculation in `src/app.js` inside the `GET /api/tasks` handler.
3. **Hypothesise:** Query parameter `page` is 1-indexed (`page=1` is the first page), so multiplying `page * limit` computes `start = 2` instead of `0`.
4. **Fix (`src/app.js`):**

```js
// Before
const start = page * limit;

// After
const start = (page - 1) * limit;
```

5. **Regression test:** Re-ran `npm test` — page 1 now returns indices `[0, limit)` and subsequent pages align without skipping records.

---

### Bug 2 — Case-Insensitive Search (`src/app.js`)

1. **Reproduce:** `GET /api/tasks?q=milk` failed when matching tasks titled `"Buy Milk"` or `"MILK"`.
2. **Isolate:** Located the query filter predicate in `src/app.js` inside the `GET /api/tasks` handler.
3. **Hypothesise:** `String.prototype.includes` is case-sensitive, so querying with a different casing than `t.title` returns no match.
4. **Fix (`src/app.js`):**

```js
// Before
t.title.includes(req.query.q)

// After
t.title.toLowerCase().includes(req.query.q.toLowerCase())
```

5. **Regression test:** Re-ran `npm test` — search queries now match regardless of uppercase/lowercase differences in either the stored title or query string.

---

### Bug 3 — `?done=false` Boolean Parsing (`src/app.js`)

1. **Reproduce:** `GET /api/tasks?done=false` returned completed (`done: true`) tasks instead of incomplete (`done: false`) tasks.
2. **Isolate:** Located the `done` query filter in `src/app.js`.
3. **Hypothesise:** Express query parameters arrive as strings. `Boolean("false")` is `true` because any non-empty string is truthy in JavaScript, and comparing with loose equality (`==`) further hides type mismatches.
4. **Fix (`src/app.js`):**

```js
// Before
t.done == Boolean(req.query.done)

// After
t.done === (req.query.done === "true")
```

5. **Regression test:** Re-ran `npm test` — `?done=true` returns only completed tasks and `?done=false` returns only incomplete tasks, using strict boolean equality.

---

### Bug 4 — `DELETE /api/tasks/:id` Ownership Check (`src/app.js`)

1. **Reproduce:** A `DELETE /api/tasks/:id` request authenticated as a different user (`req.userId !== task.ownerId`) succeeded and deleted another user's task instead of returning `403 Forbidden`.
2. **Isolate:** Located the `DELETE /api/tasks/:id` route handler in `src/app.js`, which found `idx` and immediately called `tasks.splice(idx, 1)` without checking ownership.
3. **Hypothesise:** Missing authorization guard between locating the task and mutating the `tasks` array allows horizontal privilege escalation (IDOR).
4. **Fix (`src/app.js`):**

```js
// Before
tasks.splice(idx, 1);

// After
if (tasks[idx].ownerId !== req.userId) return res.status(403).json({ error: "Forbidden" });
tasks.splice(idx, 1);
```

5. **Regression test:** Re-ran `npm test` — non-owners now receive HTTP `403` with `{ error: "Forbidden" }` while task owners can still delete their own tasks.

---

### Bug 5 — Shared `DEFAULT_TASK.tags` Mutation (`src/store.js`)

1. **Reproduce:** Creating a task and modifying or supplying `tags` leaked state across subsequently created tasks (and corrupted default fields on `DEFAULT_TASK`).
2. **Isolate:** Located task creation in `src/store.js`, where `Object.assign(DEFAULT_TASK, ...)` mutated the shared `DEFAULT_TASK` object before pushing `{ ...task }` into `tasks`.
3. **Hypothesise:** Two compounding issues caused cross-task state corruption:
   - `Object.assign(DEFAULT_TASK, ...)` mutates the shared `DEFAULT_TASK` singleton in place on every task creation.
   - Shallow spreading `{ ...task }` copies top-level primitives only, leaving `task.tags` pointing to the same shared `DEFAULT_TASK.tags` array reference across tasks.
4. **Fix (`src/store.js`):**

```js
// Before
const task = Object.assign(DEFAULT_TASK, { id: nextId++, title, ownerId, ...(tags ? { tags } : {}) });
tasks.push({ ...task });

// After
const task = { ...DEFAULT_TASK, id: nextId++, title, ownerId, tags: tags ? [...tags] : [] };
tasks.push(task);
```

5. **Regression test:** Re-ran the full test suite (`npm test`):

```text
8 passed | 0 failed
```

All 5 bug tests and all 3 pre-existing baseline tests now pass with zero regressions.

---

## 3. Where the Agent's First Guess Missed Nuances (Reflection)

While the agent's reproduce/isolate loop (`38s`) and fix/verify loop (`26s`) quickly pinpointed the failing lines, manual inspection revealed two subtle details where the agent's initial hypothesis was incomplete:

1. **Bug 3 (`?done=false` boolean parsing) — missed loose equality (`==`) alongside `Boolean(req.query.done)`:**
   - The agent's first guess focused exclusively on `Boolean("false") === true` (the classic non-empty string truthiness trap) and overlooked the loose equality operator (`==`) sitting right next to it in `t.done == Boolean(req.query.done)`.
   - Leaving `==` in place is a latent footgun in JavaScript because of implicit type coercion (e.g., `0 == false`, `"" == false`). Manually inspecting the expression ensured we replaced **both** the faulty conversion and the operator with strict equality: `t.done === (req.query.done === "true")`.

2. **Bug 5 (shared `DEFAULT_TASK.tags` mutation) — fooled at first glance by shallow spread `tasks.push({ ...task })`:**
   - Because the original code already ended with `tasks.push({ ...task })`, it looked superficially like it was cloning each task before storing it. The agent's first pass spotted `Object.assign(DEFAULT_TASK, ...)` mutating the shared template in place, but it is easy to miss that even after removing `Object.assign`, a shallow spread `{ ...DEFAULT_TASK, ... }` **still shares the `DEFAULT_TASK.tags` array reference** whenever `tags` is omitted (or aliases the caller's `tags` array when provided).
   - Manual review confirmed we needed to fix **both** layers of aliasing: never mutate `DEFAULT_TASK` in place, and explicitly allocate a fresh array copy with `tags: tags ? [...tags] : []`.

### Takeaway

AI-assisted debugging excels at collapsing the time spent on **reproduction and fault localization** (under 1 minute for all 5 failures), but **human code inspection** remains essential for catching secondary JavaScript semantics—specifically implicit coercion (`==` vs. `===`) and shallow-vs.-deep reference sharing—so the fix is genuinely clean rather than merely making the failing test turn green.
