# Carsite Mitra

Dealership Inventory & Sales Intelligence Platform, built for TheCarSite interview case study ("The 120-Day Vehicle Sales Accelerator"). Frontend only: all data comes from mock APIs and mock data, and there is no real backend. Carsite Mitra is our name for this solution, not an official TheCarSite product.

**Full design record:** [`docs/PROJECT_CONTEXT.md`](docs/PROJECT_CONTEXT.md) covers requirements, estimation, schema, APIs, detailed design, evaluation, the distinctive feature, roles and open questions. Read the relevant section before starting a module. It follows an eight-step method: Requirements → Estimation → Storage schema → High-level design → APIs → Detailed design → Evaluation → Distinctive feature. Requirements come from the original case-study PDF. PROJECT_CONTEXT.md and this file record our decisions. Always label assumptions as assumptions.

@AGENTS.md

## Implementation status

| Module                                   | Status      |
| ---------------------------------------- | ----------- |
| Foundation (tooling, domain, mock API)   | done        |
| App shell + Overview (dashboard)         | done        |
| Stock list (views: all, at risk, ready)  | done        |
| Vehicle detail + recommendation workflow | done        |
| Campaigns                                | done        |
| Performance (Insights, aggregates only)  | done        |

## Development rules

- Implement **one module at a time**.
- Inspect only the files relevant to the task.
- Don't rewrite working code without a reason.
- Avoid unnecessary dependencies and abstractions.
- **Never invent backend capabilities or business rules.** If the brief doesn't specify something, leave it unspecified in data and UI and flag it. Don't make up a value. (The 120+ cost is the one place the user decided otherwise: the person activating enters a daily budget; see below.)
- After each change, run targeted checks: lint, type-check and tests (once a test runner is added).
- Keep responses concise.
- Update this file when an important decision changes.

## Business context

- Initial dataset: **150 vehicles across 3 dealership locations**.
- **Demo locations** (our choice, not from the brief): HSR Layout, Whitefield and Indiranagar, all in Bengaluru. Prices and costs stay in € because the brief uses €.
- Vehicle lifecycle status: `available | reserved | sold`.
- Ageing thresholds (days in stock). The brief calls these **illustrative**, so they live in one config module:

  | Days     | Suggested action                                        | Stated cost       |
  | -------- | ------------------------------------------------------- | ----------------- |
  | 0–59     | Standard listing and monitoring                         | not specified     |
  | 60–89    | Social media promotion                                  | €50/day (default, editable) |
  | 90–119   | Enhanced TikTok promotion                               | €100/day (default, editable) |
  | 120+     | Escalated promotion / additional marketing intervention | **not specified** → daily budget entered at activation |

  The 0–59 band shows "No paid promotion". **120+ (decided with the user, a demo assumption):** the brief gives no cost, so activating a 120+ recommendation requires a whole-euro daily budget (≥ €1), entered on the vehicle page (`requiresEnteredBudget` / `isValidDailyBudget` in `src/lib/rules/ageing.ts`; the mock API returns 400 without one). The rule-level cost stays `null` and shows "Budget set at activation"; the campaign stores the entered budget (`dailyCostEur`), shows "€X/day · entered budget", keeps it through Retry, and Insights spend uses it. The history record notes the budget. Campaign duration isn't specified either, so there's no planned duration and no planned total cost. Insights shows only elapsed spend to date (see the product assumptions below). The 120+ label is the brief's wording; no review process or cost is invented for it. **What 120+ runs (decided with the user, a demo assumption):** the brief names no channel, so the escalated tier runs Social media and TikTok together (channel label *Social media + TikTok*), plus an optional free-text extra intervention (`Campaign.interventionNote`, e.g. a price review). No other channel is invented.
- **Demo roles** (proposed, see PROJECT_CONTEXT.md §1.4): Dealer Admin, Sales Manager and Marketing Manager. The permission map lives in one module. Frontend checks are for UX only; the mock API enforces permissions.
- **Navigation and module access** (`MODULE_ACCESS` in `src/lib/rules/permissions.ts`, which the nav, route guard and list APIs all use):

  | Label (route)            | Dealer Admin | Sales Manager | Marketing Manager |
  | ------------------------ | :----------: | :-----------: | :---------------: |
  | Dashboard (`/dashboard`) | ✓ | ✓ | ✓ |
  | Stock (`/inventory`)     | ✓ | ✓ | ✓ |
  | Campaigns (`/campaigns`) | ✓ |   | ✓ |
  | Insights (`/performance`)| ✓ | ✓ | ✓ |

  The vehicle page (`/inventory/[id]`) is open to all roles. The API still enforces dealership scope there; the Sales Manager is limited to HSR Layout. Routes keep their original paths; only the labels changed.

- **Stock views** (`?view=`, `STOCK_VIEWS` / `getDefaultStockView` in `permissions.ts`). Risks and Promote are no longer separate pages; they're views of the one Stock list, filtered by the mock API (`isInStockView` in `src/mocks/api/vehicles.ts`):

  | View (`view=`)              | Vehicles                                                        | Default for       |
  | --------------------------- | --------------------------------------------------------------- | ----------------- |
  | All stock (`all`)           | In stock; sold only via the status filter                        | Dealer Admin      |
  | At risk (`at-risk`)         | In stock, 60+ days, incl. reserved / rejected / deferred         | Sales Manager     |
  | Ready to promote (`ready`)  | Available, 60+ days, recommendation not rejected / deferred      | Marketing Manager |

  Every role can open every view. Row actions (Activate / Retry / Cancel) appear only in the Ready view and only for roles with those permissions; enabled state comes from the API's `canActivate` (via `evaluateRecommendationDecision`). Each row shows one status and a one-line next action, both from pure functions in `features/inventory/utils/row-display.ts`; the full "why flagged" explanation is on the vehicle page only. **120+ days:** the list shows *Escalate · Budget set at activation* and a **Review** link instead of one-click Activate, because the budget is entered on the vehicle page. The seed keeps only a few 120+ vehicles. `/sales-health`, `/promote` and `/campaign-opportunities` are 307 redirects in `next.config.ts`.
- **Insights** shows aggregates only. Per-campaign outcome (sample data, not causal) is in the Campaigns **Details** side drawer (`campaign-detail-sheet.tsx`, shadcn `Sheet`), with the history as a timeline. Campaigns renders cards below `xl`, like Stock.

- A vehicle has **one recommendation** (kept on its current band while undecided) and can have **multiple campaigns** (history, upgrades, retries). Lookups assume one recommendation per vehicle.
- Inventory history and campaign history are **event-based**, modelled as **current-state entities plus append-only history records**. This is *not* full Event Sourcing:
  - Entities (`Vehicle`, `Campaign`, `Recommendation`) store their current state and are read directly. State is never rebuilt by replaying history.
  - Every mutation updates the entity **and** appends a history record (`InventoryHistoryRecord`, `CampaignHistoryRecord`) in the same mock API call.
  - History records are immutable: an id, the entity id, a type, `occurredAt`, and the relevant before/after values or payload. They're never edited or deleted.
  - History is used for timelines, audit and analytics only.
- Threshold values and costs live in one constants module and are applied by pure functions. They're never hard-coded in components.

## Stack

| Concern       | Choice                                                      |
| ------------- | ----------------------------------------------------------- |
| Framework     | Next.js 16 (App Router, `src/` dir, Turbopack)              |
| Language      | React 19 + TypeScript (`strict`)                            |
| Styling       | Tailwind CSS v4 (CSS-first config in `src/app/globals.css`) |
| UI primitives | shadcn/ui (`base-nova` style, built on Base UI)             |
| Icons         | lucide-react                                                |
| Server state  | TanStack Query v5                                           |
| Data          | Mock APIs + mock data (no backend)                          |
| Linting       | ESLint 9 flat config (`eslint-config-next`)                 |

Next.js 16 differs from older versions. Check `node_modules/next/dist/docs/` before using an API you're unsure of. `cacheComponents` is enabled in `next.config.ts`.

## Commands

```bash
npm run dev          # dev server at http://localhost:3000
npm run build        # production build (also type-checks)
npm run lint         # ESLint (narrow it: npx eslint src/features/inventory)
npx tsc --noEmit     # type-check only
npm test             # Vitest unit tests (pure rules, mock API)
npx shadcn@latest add <component>   # add a shadcn/ui component into src/components/ui
```

## Folder structure

The project uses a feature-based structure:

```
src/
  app/                  Routes only: layouts, pages, loading/error files, providers.tsx
  components/
    ui/                 shadcn/ui primitives. Generated: restyle, but don't add business logic
    layout/             App shell: sidebar, header, page containers
    shared/             Reusable, domain-agnostic components (EmptyState, StatCard, ...)
  features/
    <feature>/          dashboard | inventory | vehicle-detail | campaigns | performance
      components/       UI for this feature only
      hooks/            TanStack Query hooks and feature UI hooks (useInventoryQuery, ...)
      services/         Data access: calls the mock API and returns typed data
      utils/            Pure business logic: calculations, mappers, filter/sort helpers
  lib/                  Cross-cutting utilities (cn, query-client, mock-api helpers, format)
    rules/              Shared pure business rules + tests (ageing, permissions)
  mocks/
    seed/               Deterministic seed data (dealerships, vehicles, campaigns, history)
    db.ts               In-memory mock DB (current state + append-only history)
    api/                Mock API handlers, one file per resource
docs/                   PROJECT_CONTEXT.md (design record)
  types/                Shared domain types (Vehicle, Location, Campaign, ...)
```

Feature-specific types can live in `features/<feature>/types.ts`. Move a type to `src/types` once a second feature needs it.

### Dependency direction

`app` → `features` → `components` / `lib` / `types` / `mocks`

- A feature never imports from another feature. Shared code moves to `components/shared`, `lib` or `types`.
- `components/*` never imports from `features/*`.
- Only `services/` files and the mock API layer import from `src/mocks`.

## Rendering rules

- **Server Components by default.** Add `"use client"` only for interactivity, browser APIs, or hooks (state, effects, TanStack Query, `useSearchParams`).
- Push `"use client"` to the leaves. Keep pages and layouts as Server Components and pass data down as props.
- Pages receive `searchParams` / `params` as **Promises** (`PageProps<"/route">`). `await` them.
- A Client Component that calls `useSearchParams` must sit inside a `<Suspense>` boundary, or the production build fails.

## State ownership

| State                                                              | Owner                                     |
| ------------------------------------------------------------------ | ----------------------------------------- |
| Server / async data                                                | TanStack Query (`useQuery`, `useMutation`) |
| Stock view, search, applied filters, sorting, page, page size      | URL search params                         |
| Temporary local UI state (open dialog, draft filter input, active tab) | `useState`                            |

- Don't copy query data into `useState`. Derive it during render.
- No global client store (Redux, Zustand).
- Query keys are defined per feature as a key factory, e.g. `inventoryKeys.list(params)`, and include every URL param that affects the result.
- URL params are parsed and validated in one place per feature (`features/inventory/utils/search-params.ts`) into a typed object. Invalid values fall back to defaults.

## Inventory module

- Search, filtering, sorting and pagination run **server-side**, in the mock API. The client sends params and renders the page it gets back. It never filters or sorts the full dataset itself.
- Page size defaults to **10**. The options are **10, 20 and 50**.
- It uses a standard table with pagination at `xl` and above, and a card list with a sort select below `xl`; filters collapse behind a toggle on phones. **No virtualisation** for now (at most 50 rows are rendered).
- Shared cache invalidation after any vehicle, recommendation or campaign mutation goes through `invalidateAfterCampaignOrVehicleChange` in `src/lib/query-keys.ts`.
- **`InventoryPage` owns data fetching** through feature hooks. Table components are **presentation-only**: they take typed props and raise callbacks, with no queries and no URL access.

## Data layer

- **Components never fetch directly.** Data flows like this: route page (Server Component) → feature page (Client Component) → hook (`features/x/hooks`) → service (`features/x/services`) → mock API (`src/mocks/api`) → mock DB (`src/mocks/db.ts`, seeded from `src/mocks/seed`).
- **Services** are the single point to swap when a real backend arrives. Today they call mock API handlers; later they'd call `fetch`.
- **Mock API handlers** simulate the backend: validation, permissions, filtering/sorting/pagination and mutations (entity update + history append). They use `mockResponse()` from `@/lib/mock-api` to simulate latency, and throw `MockApiError` (with an HTTP-style status) to simulate failures.
- The mock DB is an in-memory, browser-side singleton. It's seeded deterministically and resets on page reload, which is acceptable for the demo.
- Services are shaped like a real API (query params in; `{ items, total, page, pageSize }` out), so swapping in a real backend later only touches services.
- **The backend (mock API) is the source of truth for mutations.** After a mutation, invalidate or refetch the affected queries. Don't treat local edits as authoritative. Use optimistic updates only if they roll back on error.
- Every query-driven view handles loading, error and empty states.
- Queries retry only transient failures (at most twice); 400–499 errors show immediately (`shouldRetryQuery` in `src/lib/query-client.ts`).
- Campaigns created in the session have no channel reach data (only seeded campaigns have sample impressions/clicks). Nothing is invented: `CampaignPerformanceItem.hasChannelData` is false, Insights notes how many, and the Details drawer shows "No channel data yet".

## Business logic

- Business rules (days in stock, ageing bucket, recommended action, campaign cost, sales health, history-based metrics) are **pure TypeScript functions in `features/<x>/utils`**. They take typed input and return typed output, with no React and no I/O.
- Components format and render. They don't compute business rules inline.
- Shared rules that both the mock API and features need (ageing config, days in stock, permissions) live in `src/lib/rules/`, with unit tests beside them (`*.test.ts`). Test boundary values: 59/60, 89/90, 119/120.

### Product assumptions (shown in the UI where relevant)

- **In stock** means status `available` or `reserved`. Sold vehicles are excluded, including from the Stock list's default view (they're reachable via the status filter).
- **Days in stock** is the number of whole calendar days from `dateAdded` to today, or to the sale date for sold vehicles (read from the inventory history's `status_changed` → `sold` record, `getSoldAtByVehicle` in `src/mocks/db.ts`). It's always derived, never stored. Sold and reserved vehicles show no next action (reserved blocks activation).
- **Average days in stock** is the mean days in stock across in-stock vehicles, rounded to one decimal.
- **Requiring attention** (`requiresAttention` in `src/lib/rules/ageing.ts`) means awaiting a decision: `available`, 60+ days, no active campaign, and the recommendation isn't `rejected` or `deferred`. Dashboard and Stock use this definition; it's a subset of the Ready to promote view.
- **Ageing vs attention vs eligible:** the At risk view lists every in-stock vehicle aged 60+ days, including reserved, rejected and deferred ones, with their status shown. "Requiring attention" is the subset above. Activation eligibility is decided by `evaluateRecommendationDecision`.
- **Recommendation follows the band:** a pending or deferred recommendation always reflects the vehicle's current ageing band (`alignRecommendationWithBand` in `src/lib/rules/recommendation.ts`), and activation takes the campaign type and cost from that same band. Activated and rejected recommendations keep the band they were decided in. An active campaign is not changed automatically when the vehicle enters a higher band; it is offered an upgrade (below).
- **Campaign tiers (demo assumption, decided with the user; `src/lib/rules/campaign-tiers.ts`):** Social media < TikTok < Social media + TikTok (escalated). The age band *recommends* a tier. For urgent cases the person activating may choose a **higher** tier (never lower) with a mandatory reason (≥ 5 characters, `validateTierChoice`), stored as `Campaign.urgentReason` and in history. The recommendation keeps following the band. The vehicle page's activation form (`campaign-setup-fields.tsx`) offers the tiers, budget, reason and extra intervention; Stock's one-click Activate uses the recommended tier at the brief rate.
- **Upgrade (demo assumption, decided with the user):** one step from an active campaign to a higher tier. When the vehicle enters a higher band (`getUpgradeTarget`), the Stock list shows *Upgrade to …* and the vehicle page opens the upgrade form; at any other time it's offered as **Upgrade early** (urgent: a tier above the band needs a reason). Upgrading ends the old campaign with status `upgraded` (history `upgraded`, `replacedByCampaignId`), starts the new campaign today (budget required for escalated), and keeps the activated recommendation on the vehicle's band. Upgrades only go up. Blocked while reserved. `upgraded` campaigns are excluded from Insights' sale-rate denominator (the vehicle continues in the successor) but their spend counts. Mock API: `upgradeCampaignInDb`.
- **Budgets (demo assumption, decided with the user):** the brief's €50/€100 rates are illustrative defaults, so every new campaign (activation, upgrade) starts at its tier's brief rate and may be overridden; escalated has no rate, so a budget is entered (`resolveDailyBudget`). Whole euros, ≥ €1, no cap. Lists show "€X/day" (brief rate), "· custom budget" or "· entered budget" (`formatCampaignDailyCost`). **Edit budget** works on any active campaign (`updateCampaignBudgetInDb`; 400 invalid, 409 unchanged). Each change appends a `budget_changed` history record with `fromEur`/`toEur`; spend charges each day at the budget in effect that day (`calculateCampaignSpendEur`).
- **Marketing review handoff (demo assumption, decided with the user):** Sales Manager (and Dealer Admin) can **Request marketing review** on the vehicle page for an available vehicle aged 60+ days with no campaign running or awaiting retry and a recommendation that isn't rejected: required reason (≥ 10 characters), optional sales context, urgency Normal/High (`evaluateReviewRequest` in `src/lib/rules/review-request.ts`). One open request per vehicle. It's an extra path, not a gate: Marketing can still activate without one. Marketing Manager (and Dealer Admin) **approves by activating a campaign** (activation or a successful retry marks the open request `approved` and links the campaign) or **declines** with a reason (≥ 5 characters); a decline leaves the recommendation pending, so Sales can defer, reject or ask again. The requester can **withdraw**; rejecting or deferring the recommendation, or selling the vehicle, withdraws it automatically (`closeOpenReviewRequest`). No separate queue: in Stock, requested vehicles show *Review requested* (*· High*) and sort first in Ready to promote (high urgency first). Entity `MarketingReviewRequest` + append-only `ReviewRequestHistoryRecord`.
- **Decisions:** *rejected* means declined, so it can't be activated. *Deferred* means postponed, so it can still be activated from the vehicle page. *Reserved* blocks activation (a demo assumption).
- **Failed activation:** while a recommendation's linked campaign is `activation_failed`, a new activation is blocked (409) and the user is pointed to **Retry**. This prevents duplicate campaign records. Retry is refused (409; the buttons are disabled with the reason) while the vehicle is sold or reserved, when another campaign is active, or when the recommendation was rejected (`getRetryBlockReason`; Stock rows get it as `retryBlockedReason`). Rejected is final: it can't be deferred or rejected again. **Selling** a vehicle closes its open failed activation as `cancelled` with a history note (demo assumption); campaigns that never activated don't count in Insights' sale rate.
- **Retry takes today's band (demo assumption, like a new activation):** if the vehicle moved into a higher band since the failed attempt, the retried campaign gets that band's type and cost (`getRetryBandChange`); moving into 120+ needs a daily budget (`retryRequiresBudget`, 400 without), entered on the vehicle page, so Stock and Campaigns show *Review retry* instead of one-click Retry. The history note records the band change.
- **Cancel** asks for confirmation everywhere (`ConfirmDialog`), returns the recommendation to pending and clears its old decision (who, when, note).
- **Spend to date** (Insights) = stated daily cost × days active, with a minimum of 1 day (none for `upgraded` campaigns: the successor bills the upgrade day, so a same-day upgrade isn't charged twice). It's elapsed spend, not a planned total, because campaign duration isn't specified.
- **Older Model signal** (5+ years since manufacture) is a demo assumption that isn't in the brief. It flags most of the seeded stock, so it appears only as secondary context on the vehicle page, not in dashboards, summaries or list filters. The API `olderModel` query param is kept but has no UI.
- **Idempotency:** the UI disables action buttons while a mutation is pending. Activation and upgrade requests carry an idempotency key held in a ref for one attempt (reset when it settles); a replayed key returns the current state instead of acting again (upgrade checks the key before the "active" guard). Duplicate protection really comes from the server-side "already active" and "failed activation pending" checks.

## Coding conventions

- **TypeScript:** no `any`. Prefer `type` aliases for data shapes, use string-literal unions instead of enums, and give exported functions explicit return types where they aren't obvious.
- **Naming:** files and folders in `kebab-case` (`vehicle-table.tsx`), components in `PascalCase`, hooks as `useXxx`, services as verbs (`getVehicles`, `createCampaign`).
- **Exports:** named exports everywhere, except where Next.js requires a default (`page.tsx`, `layout.tsx`, ...). No barrel `index.ts` files.
- **Imports:** always use the `@/` alias across folders. Relative imports are only for files in the same folder.
- **Styling:** Tailwind utilities and shadcn theme tokens (`bg-background`, `text-muted-foreground`, ...). Avoid raw hex colours. Merge classes with `cn()` from `@/lib/utils`.
- **Theme:** tokens live in `src/app/globals.css` (light and a matching dark set). The UI is monochrome: white surfaces, near-black `--primary`, zinc greys, and a black sidebar (`--sidebar-*`). Colour is kept only for status (healthy / warning / critical, ageing bands). Selected states never rely on tint alone: table rows get a grey band plus a leading bar (`--selection`), and nav items get a bar. Change colours there, never per component.
- **Tables:** header and cell styling comes from `src/components/ui/table.tsx` (uppercase muted header band, 12px cell padding, 16px at the row edges, tabular numbers). Don't restyle headers per table. Alignment: text, dates and status badges left; numbers, money and days right (header too); actions right. Sortable numeric headers put the sort icon before the label so the label lines up with the numbers. Seven-column tables get full width, not half.
- **Components:** small, single-purpose and typed via explicit `Props` types. Compose shadcn primitives instead of forking them.
- **Accessibility:** semantic HTML, labelled form controls, `aria-hidden` on decorative icons, keyboard-reachable interactions.
- **Dependencies:** don't add a package when a few lines of code will do. Justify any new dependency.
- **Abstractions:** don't build generic layers ahead of need. Extract on the second or third repetition.
