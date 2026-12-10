---
description: Run BookLoop's Vitest test suite, fix failures in source code only (never edit tests), repeat up to 3 times
argument-hint: [optional workspace or test file path, e.g. server/tests/us01-listings-crud.test.ts]
---
Run `npm test` (or if `$ARGUMENTS` is provided, run the targeted Vitest test file/pattern without watch mode).

If all tests pass, reply with a one-line summary and stop.

If tests fail:
1. Summarise each failure in one line (`test name → root cause`).
2. Fix the SOURCE code only (`server/src/` or `client/src/` excluding `client/src/test/`).
   - **STRICT SAFETY RULE:** Do NOT edit, weaken, or skip any test files under `server/tests/`, `client/src/test/`, or `e2e/`.
   - If you believe a test assertion itself is wrong, STOP immediately and explain why instead of editing the test.
3. Re-run the tests. Repeat at most 3 rounds.

Finish with:
- A Markdown table of failures and fixes (`Test | Root Cause | Fix Applied`)
- The list of source files changed
- Anything you could not fix within 3 rounds
