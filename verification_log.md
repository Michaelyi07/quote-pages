# Verification log — Quotation List, Edit Preview and Approval Pages

Environment: Windows (win32), Node v22.22.2, npm 10.9.7, Vite ^6.4.1, Vitest ^3.2.4,
tdesign-react 1.10.3, TypeScript 5.7.3, React 18.3.1. All data fictional.
Date: 2026-12-01 (UTC+8).

## 1. Type check (real command + raw output)

Command: `npx tsc -p tsconfig.json`

```
(no output — exit code 0)
```

## 2. Test suite (real command + raw output, abridged to test lines)

Command: `npx vitest run`

```
[1m[46m RUN [49m[22m [36mv3.2.7 [39m[90mD:/WorkBuddyProjects/clawhunt/deliverables/1982_quote_pages[39m
 [32m✓[39m tests/quote-edit.test.tsx [2m([22m[2m11 tests[22m[2m)[22m[33m 2736[2mms[22m[39m
   [33m[2m✓[22m[39m AC1 preview debounce (fake timers)[2m > [22msends exactly 1 preview request for a burst of rapid quantity changes [33m 582[2mms[22m[39m
   [33m[2m✓[22m[39m AC1 preview debounce (fake timers)[2m > [22msends no preview request before 500 ms has elapsed [33m 408[2mms[22m[39m
   [33m[2m✓[22m[39m Edge: reject requires a non-empty reason[2m > [22mconfirm stays disabled until a reason is entered [33m 891[2mms[22m[39m
[2m Test Files [22m [1m[32m1 passed[39m[22m[90m (1)[39m
[2m      Tests [22m [1m[32m11 passed[39m[22m[90m (11)[39m
[2m   Duration [22m 37.60s[2m (transform 12.84s, setup 700ms, collect 29.94s, tests 2.74s, environment 3.21s, prepare 353ms)[22m
```

Full raw output: evidence/vitest_output.txt (in repo).

## 3. Browser evidence (screenshots)

Captured with playwright-core + system Chrome (headless) against the running
vite dev server via tools/capture-evidence.mjs:

- docs/evidence/ac-list-six-tabs.png — six status tabs, three filters, six columns, one draft row.
- docs/evidence/ac-edit-pricing-basis-expanded.png — edit page, preview panel with line items and totals.
- docs/evidence/ac4-approver-view.png — approver view: 通过 / 驳回 present.
- docs/evidence/ac4-non-approver-view.png — non-approver view: DOM count of
  [data-testid=approve-btn]/[data-testid=reject-btn] asserted = 0 during capture
  (script prints `[verify] non-approver approve/reject count = 0 (expected 0)`).

## 4. Mutation note (AC2 guard)

The no-arithmetic source scan fails if any operator is placed adjacent to an
amount field: adding e.g. `totalCents / 100` in a page component turns the
suite red (operator-adjacency regex), restoring it green. Verified during
development when the scan caught candidates and was tightened to
operator-adjacency to avoid prose false positives.
