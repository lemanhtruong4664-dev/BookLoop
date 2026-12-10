# BookLoop Project Automations (Lab 05)

This document describes the three project-scoped Claude Code automations configured in the BookLoop repository to speed up testing, pre-PR code review, and browser-based UI verification while maintaining strict safety guardrails.

| Automation | Type | Definition File | Primary Use Case |
| --- | --- | --- | --- |
| `/test-and-fix` | Slash Command | `.claude/commands/test-and-fix.md` | Iterative Vitest execution and source-only bug fixing |
| `code-reviewer` | Read-only Subagent | `.claude/agents/code-reviewer.md` | Pre-PR diff review against `docs/PRD.md` and `CLAUDE.md` |
| `playwright` | Project-scoped MCP Server | `.mcp.json` | Live browser interaction, UI inspection, and E2E verification |

---

## 1. `/test-and-fix` (Slash Command)

**Definition:** `.claude/commands/test-and-fix.md`

### 1. Goal
Replaces the repetitive manual loop of running Vitest (`npm test` or a targeted test file), reading stack traces, tracing failures back to `server/src/` or `client/src/`, editing the implementation, and re-running the suite until tests pass.

### 2. Design
- **Type:** Project-scoped Slash Command (`.claude/commands/test-and-fix.md`).
- **Inputs:** Optional `$ARGUMENTS` accepting a workspace or specific Vitest test file/pattern (e.g., `server/tests/us01-listings-crud.test.ts`). When omitted, runs the full `npm test` suite.
- **Outputs:**
  - If all tests pass: a single-line pass summary.
  - If tests fail: one-line root-cause summaries (`test name → root cause`) per round, followed by a final Markdown table (`Test | Root Cause | Fix Applied`), the list of modified source files, and any unresolved failures after 3 rounds.
- **Tools allowed:** Standard session tools (Bash for running Vitest, Read/Grep/Glob for diagnosing failures, Edit/Write restricted by instructions to source files under `server/src/` and `client/src/` excluding `client/src/test/`).
- **Why this design:** A slash command runs inline in the active coding session with immediate access to the current context and file-editing tools, making it ideal for tight feedback loops right after implementing a feature or refactor.

### 3. How to run it
Run the full test suite and auto-fix source failures:
```text
/test-and-fix
```

Target a specific Vitest test file or pattern:
```text
/test-and-fix server/tests/us01-listings-crud.test.ts
```

### 4. Before vs. after
- **Before (manual):** 10–25 minutes per failure cycle to run Vitest, parse assertion diffs, locate the right service/route/component file, apply a fix, and re-run—with the risk of forgetting a failing edge case or unintentionally tweaking a test to make it pass.
- **After (automated):** 1–3 minutes for up to 3 structured fix-and-retest rounds. Every failure is logged with its root cause and applied fix in a Markdown summary table, giving consistent traceability and preserving test suite integrity.

### 5. Safety
- **What it is NOT allowed to do:**
  - Edit, weaken, or skip any test files under `server/tests/`, `client/src/test/`, or `e2e/`.
  - Loop indefinitely on stubborn failures.
  - Silently override a genuinely incorrect test assertion.
- **How it is enforced:**
  - Explicit **STRICT SAFETY RULE** in `.claude/commands/test-and-fix.md` limiting edits to `server/src/` and `client/src/` (excluding `client/src/test/`).
  - Hard cap of **at most 3 rounds**, after which unresolved failures must be reported rather than retried.
  - Mandatory **stop-and-explain** instruction if the agent believes a test assertion itself is wrong.

---

## 2. `code-reviewer` (Read-only Subagent)

**Definition:** `.claude/agents/code-reviewer.md`

### 1. Goal
Replaces manual pre-PR self-review—checking `git diff main...HEAD` and `git status` against every acceptance criterion in `docs/PRD.md`, architectural conventions in `CLAUDE.md`, error response formats, security rules, and repository hygiene before opening a pull request.

### 2. Design
- **Type:** Custom Subagent (`.claude/agents/code-reviewer.md`).
- **Inputs:** Current branch git state (`git diff main...HEAD`, `git status`), `docs/PRD.md`, and `CLAUDE.md`.
- **Outputs:**
  - Structured findings formatted strictly as `[HIGH/MED/LOW] file:line – problem – suggested fix`.
  - A final verdict line: `Ready for PR: yes` or `Ready for PR: no`.
- **Tools allowed:** `Read, Grep, Glob, Bash` (least-privilege read-only toolset—no `Edit`, `Write`, or `MultiEdit` tools declared in frontmatter).
- **Why this design:** Isolating review into a dedicated subagent gives it a fresh, unbiased context window focused strictly on auditing the diff rather than defending implementation choices made earlier in the main conversation. Restricting frontmatter tools to `Read, Grep, Glob, Bash` enforces separation of concerns between reviewing and editing.

### 3. How to run it
Invoke the subagent explicitly before opening a PR:
```text
Use the code-reviewer agent to review my current branch against docs/PRD.md and CLAUDE.md.
```
Because its description includes *"Use proactively after implementing a feature or before opening a pull request"*, Claude Code can also delegate to `code-reviewer` automatically after feature work.

### 4. Before vs. after
- **Before (manual):** 15–30 minutes manually cross-referencing the diff against PRD acceptance criteria, security checklists (`zod` validation, `ownerId === req.user.id` ownership checks, `contactInfo` masking for Guest/`SOLD` states), `{ "error": "..." }` status codes, and naming/hygiene rules—easy to miss subtle security or convention regressions due to author blind spots.
- **After (automated):** 1–2 minutes for an objective, repeatable audit across five fixed categories (Correctness, Tests, Error handling, Security, Conventions & hygiene) with severity-ranked, line-referenced actionable feedback and a clear PR readiness gate.

### 5. Safety
- **What it is NOT allowed to do:**
  - Edit, create, or delete any repository files during review.
  - Auto-apply fixes without developer review.
- **How it is enforced:**
  - **Least-privilege tool restriction** in YAML frontmatter: `tools: Read, Grep, Glob, Bash` omits all file-editing tools (`Edit`, `Write`).
  - Explicit **STRICT SAFETY RULE** in `.claude/agents/code-reviewer.md`: *"Do NOT edit, create, or delete any file. Only report findings in this exact format..."*

---

## 3. `playwright` (Project-scoped MCP Server)

**Definition:** `.mcp.json`

### 1. Goal
Replaces manual browser click-through testing and visual debugging of the running BookLoop web app (e.g., verifying Guest vs. authenticated flows, `contactInfo` masking, search/filter UI, listing forms, responsive layout, and console/network errors) during development and E2E test authoring.

### 2. Design
- **Type:** Project-scoped Model Context Protocol (MCP) server configured in `.mcp.json` at the repository root.
- **Inputs:** Natural-language browser instructions from Claude Code (URLs such as `http://localhost:5173`, clicks, form inputs, navigation, accessibility snapshot requests) executed via `npx @playwright/mcp@latest`.
- **Outputs:** Structured DOM/accessibility snapshots, console logs, network inspection data, and screenshots returned directly to Claude Code.
- **Tools allowed:** Playwright MCP browser automation tools exposed by `@playwright/mcp@latest` (navigation, clicking, typing, snapshots, screenshots, console/network inspection) over stdio.
- **Why this design:** Defining the server in `.mcp.json` shares the exact same browser automation capability across every contributor's local BookLoop checkout without requiring global machine setup, and gives Claude direct visibility into live rendered UI state rather than guessing from source code alone.

### 3. How to run it
1. Ensure the BookLoop client and server are running locally (e.g., `npm run dev`).
2. Approve the project-scoped `playwright` MCP server when prompted by Claude Code on startup.
3. Prompt Claude Code to inspect or test a flow in the browser, for example:
```text
Use the playwright MCP server to open http://localhost:5173, verify that Guest users see masked contactInfo on listing details, and report any console or network errors.
```

### 4. Before vs. after
- **Before (manual):** 10–20 minutes per UI change to switch between editor and browser, manually click through user flows (Guest, authenticated seller, `SOLD` listing), open DevTools to check console/network tabs, and transcribe error messages back to the AI assistant.
- **After (automated):** 1–2 minutes for Claude to drive the live app directly, capture exact accessibility trees/console errors, confirm UI acceptance criteria end-to-end, and immediately diagnose discrepancies between frontend state and API responses.

### 5. Safety
- **What it is NOT allowed to do:**
  - Execute untrusted third-party MCP binaries or arbitrary external browser plugins.
  - Run silently without user consent or access production credentials/environments.
  - Mutate repository source code on its own (MCP tools only interact with the browser).
- **How it is enforced:**
  - **Official package only:** `.mcp.json` pins the official Microsoft Playwright MCP server (`npx @playwright/mcp@latest`) with no custom scripts, secrets, or environment tokens embedded in the config.
  - **Project-scoped consent:** Claude Code prompts the user to explicitly approve project-level `.mcp.json` servers before launching them and scopes browser sessions to local development URLs (e.g., `localhost`) during BookLoop testing.
