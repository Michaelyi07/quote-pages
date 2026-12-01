# Quotation List, Edit Preview and Approval Pages

Workbench quotation pages for the member-space platform: list with six status
tabs, edit page with 500 ms debounced pricing preview and an expandable
Pricing Basis panel, approval controls, and DOCX/PDF export buttons.
React 18 + TypeScript + TDesign React. All data fictional; no real persons or
enterprises.

## Pages

- `/doc/quotes` — list. Status tabs: 草稿 / 待审批 / 已审批 / 已发出 / 已过期 /
  已作废. Filters: member enterprise, creator, date. Columns: 报价单号, 客户
  名称, 价税合计, 状态, 有效期, 创建人.
- `/doc/quotes/new` and `/doc/quotes/:id/edit` — edit. Enterprise search box
  (S2-CRM query mock) or a typed intended-client name; service items grouped
  by category with quantities; membership tier and contract months; every
  change debounces 500 ms into the preview API; the right panel shows line
  items, the total, and an expandable 计价依据 panel with matched discount
  rules and intermediate values from `calc_trace`.
- Submit for approval; the approver view shows 通过 / 驳回 (reason mandatory);
  an HTTP 409 `rule_outdated` response opens a modal with 按新版重算 and
  继续提交.
- 导出 DOCX / 导出 PDF buttons.

## No frontend amount arithmetic

All amounts are integer **cents** returned by the API and rendered as-is.
The pages never add, multiply, round or recompute any amount. Enforced by a
source-scan test (`no amount arithmetic in page code`) plus a verbatim-render
component test.

## Preview debounce contract

Every form change schedules exactly one preview request 500 ms after the last
change (trailing-edge debounce). Verified with fake timers: a burst of rapid
quantity changes sends zero requests before 500 ms and exactly one request —
carrying the final quantity — at 500 ms.

## rule_outdated (HTTP 409) modal

`submitForApproval` returning `{ ruleOutdated: true }` opens a modal with two
options, each covered by a component test:

- 按新版重算 — issues a new preview (recalculation) request, no submission.
- 继续提交 — issues the submission request (force path), no recalculation.

## Approval role gating

通过 / 驳回 render only in the approver view (`isApprover`). The
non-approver DOM contains neither button (component test + screenshots in
`docs/evidence/`). Reject requires a non-empty reason; confirm stays disabled
until one is entered.

## Running

```
npm ci            # or npm install
npm test          # vitest run — 11 tests, all acceptance criteria
npm run build     # tsc --noEmit && vite build
npm run dev       # vite dev server (local port printed by vite at startup)
```

Node >= 22.12 (Vite 6 requirement). No network calls in tests; the mock API
is the default implementation.

## Integration points (mocked first, per order terms)

| Stub | Location | Swap point |
|---|---|---|
| S2-CRM enterprise search | `src/api/client.ts` `searchEnterprises` | replace mock body with the real CRM query endpoint |
| DOC-032 quote list / detail | `src/api/client.ts` `listQuotes` / `getQuote` | same |
| DOC-032 preview | `src/api/client.ts` `preview` → `mock/quotes.ts` `buildPreview` | replace with the real pricing preview endpoint |
| Submit / approve / reject | `src/api/client.ts` | real DOC-032 endpoints |
| Export | `src/api/client.ts` `exportQuote` | real file-blob endpoint |

All mock data lives in `mock/quotes.ts` (fictional enterprises, quotes, and a
deterministic preview stub). The backend owns ALL pricing arithmetic; the
frontend renders whatever the API returns.

## Evidence

`docs/evidence/` contains real browser screenshots (captured with
playwright-core + system Chrome against the running dev server):

- `ac-list-six-tabs.png` — list page with all six status tabs, filters and columns.
- `ac-edit-pricing-basis-expanded.png` — edit page, preview panel rendered.
- `ac4-approver-view.png` — approver view with 通过 / 驳回 visible.
- `ac4-non-approver-view.png` — non-approver view, both buttons absent
  (DOM count asserted = 0 during capture).

## Test map (acceptance criteria -> tests)

| Acceptance criterion (order text) | Tests |
|---|---|
| Only 1 preview request within 500 ms after quantity change (fake timers) | `sends exactly 1 preview request for a burst of rapid quantity changes`, `sends no preview request before 500 ms has elapsed` |
| No arithmetic on amounts in page code (mock amounts displayed as-is) | `renders mock-returned cent amounts as-is with no recomputation`, `finds no +, -, *, / operators applied to amount fields` |
| rule_outdated dialog options trigger recalculation / continue submission | `"按新版重算" triggers a recalculation request and no submission`, `"按新版重算" does not re-submit the quote`, `"继续提交" triggers the continue-submission request and no recalculation` |
| Approve/reject not rendered for non-approver (screenshot and test) | `renders approve and reject for the approver`, `renders neither approve nor reject in the non-approver view`, screenshots above |
| Edge: mandatory reject reason | `confirm stays disabled until a reason is entered` |
