# Carsite Mitra — Technical Handover

**Audience:** you, preparing for a Senior Frontend Engineer case-study interview.
**Basis:** the source code on `main` (30 Nov 2026), including the bug-fix pass that followed commit `de45369`, read file by file. Where the docs and the code disagree, the code wins, and the mismatch is listed in [§11.6](#116-documentation-vs-implementation-inconsistencies).

**Status labels used throughout**

| Label | Meaning |
|---|---|
| **IMPLEMENTED** | In the code, exercised by the UI, and (where noted) covered by tests |
| **PARTIAL** | Exists but incomplete, inconsistent, or only covered in one layer |
| **PROPOSED** | Design idea or next step only. Not in the code |

**Headline facts (verified)**

| Fact | Value | Where |
|---|---|---|
| Vehicle records in the seed | 152 (150 in stock + 2 historical sold) | `src/mocks/seed/create-seed.ts` |
| Dealerships | 3 (HSR Layout 58, Whitefield 52, Indiranagar 40 in stock) | `src/mocks/seed/catalogue.ts`, `DEALERSHIP_TARGET_COUNTS` |
| Recommendations / campaigns / enquiries | 62 / 27 / 41 | seed |
| Inventory / campaign history records | 206 / 58 | seed |
| Requiring attention (Dealer Admin) | 36 | `buildDashboardOverview` |
| Active campaigns / daily spend | 20 / €1,450 per day | same |
| Stock view counts (all / at-risk / ready) | 150 / 60 / 54 | `queryVehiclesInDb().facets.viewCounts` |
| Tests | **164 passing in 21 files** (Vitest, `node` environment) | `npx vitest run` |
| Source files | 100 non-test TS/TSX files (+ 8 shadcn primitives in `components/ui`, + 21 test files) | `git ls-files src` |

> These figures were computed from `createSeed(new Date(2026, 10, 30, 12))`. The seed is deterministic for a given date, but **days in stock are relative to "today"**, so numbers drift slightly on other days.

---

## Table of contents

1. [Product understanding](#1-product-understanding)
2. [Technology stack](#2-technology-stack)
3. [Application architecture](#3-application-architecture)
4. [State management and data fetching](#4-state-management-and-data-fetching)
5. [Business logic](#5-business-logic)
6. [Role-based access control](#6-role-based-access-control)
7. [API and mock database architecture](#7-api-and-mock-database-architecture)
8. [Performance and scalability](#8-performance-and-scalability)
9. [Testing](#9-testing)
10. [Technical decisions and trade-offs](#10-important-technical-decisions-and-trade-offs)
11. [Known limitations and unfinished work](#11-known-limitations-and-unfinished-work)
12. [Interview preparation material](#12-interview-preparation-material)

---

## 1. Product understanding

### 1.1 What is Carsite Mitra?

Carsite Mitra is a **frontend-only dealership inventory and sales-intelligence prototype**. It was built for TheCarSite's Senior Frontend Engineer case study, *"The 120-Day Vehicle Sales Accelerator"*. "Carsite Mitra" is your project name, not a TheCarSite product.

It runs entirely in the browser:
- Next.js 16 (App Router) and React 19.
- TanStack Query for server state.
- An **in-memory mock backend** (`src/mocks`) that behaves like a real API: validation, permissions, paging, mutations and history.

### 1.2 Business problem

Unsold vehicles tie up dealer capital. The longer a car sits in stock, the harder and more expensive it is to sell. The brief asks for an experience that answers five dealer questions (recorded in `docs/PROJECT_CONTEXT.md` §"Product problem"):

1. What vehicles do I currently have in stock?
2. Which vehicles are becoming difficult to sell?
3. Which vehicles need immediate attention?
4. What marketing action should I take?
5. Is the action improving the likelihood of selling the vehicle?

| Question | Where the app answers it |
|---|---|
| 1 | Dashboard totals, and Stock → *All stock* |
| 2 | Ageing distribution on the Dashboard, and Stock → *At risk* |
| 3 | Dashboard attention queue, and Stock → *Ready to promote* |
| 4 | Next action per row in Stock, and the Recommended intervention panel on the vehicle page |
| 5 | Insights (aggregates) and the Campaign Details drawer (per-campaign outcome). Both are labelled *sample data, not causal* |

### 1.3 Original case-study requirements

These come from the PDF, as recorded in `docs/PROJECT_CONTEXT.md` §1.1–1.3.

| Requirement | Status | Implementation |
|---|---|---|
| 150 vehicles, 3 locations | IMPLEMENTED | `VEHICLE_COUNT = 150`, `DEALERSHIP_TARGET_COUNTS` in `create-seed.ts` |
| Overview: total stock, average days, ageing groups, attention, active campaigns | IMPLEMENTED | `buildDashboardOverview` (`src/mocks/api/dashboard.ts`), `features/dashboard/*` |
| Inventory: search, filter, sort; ref/make/model/price; date added and days; status; next action; open detail | IMPLEMENTED | `queryVehiclesInDb` (`src/mocks/api/vehicles.ts`), `InventoryPage`, `InventoryTable` |
| Vehicle detail: inventory history, why flagged, suggested campaign, cost, activate / reject / defer, campaign status | IMPLEMENTED | `features/vehicle-detail/*`, `decideRecommendationInDb` |
| Scenarios: sold while a campaign is active; reserved; activation fails; data unavailable; dealer declines; no permission | IMPLEMENTED | See [§5](#5-business-logic). Data unavailable = query error states plus a demo failure toggle |
| Illustrative ageing rules: 0–59 monitoring, 60–89 social €50/day, 90–119 TikTok €100/day, 120+ escalated (cost unspecified) | IMPLEMENTED | `AGEING_RULES` in `src/lib/rules/ageing.ts` |
| Explain architecture, state, API communication, loading / empty / error / retry, scale (150 / 1,500 / 15,000), accessibility, performance, testing | IMPLEMENTED (code) / PARTIAL (measured evidence) | This document. No load tests or a11y audits were run |

### 1.4 Assumptions and features you introduced (not in the brief)

Each of these is a **demo assumption** and is labelled as one in `CLAUDE.md`.

| # | Assumption / feature | Code |
|---|---|---|
| A1 | Locations are HSR Layout, Whitefield and Indiranagar (Bengaluru). Prices stay in € | `catalogue.ts` |
| A2 | Three demo roles with a permission matrix and a dealership scope | `src/lib/rules/permissions.ts` |
| A3 | "In stock" = `available` or `reserved` (not sold) | `isInStock` (`ageing.ts`) |
| A4 | Days in stock = whole calendar days, frozen at the sale date for sold cars | `getDaysInStock`, `getDaysInStockEnd` (`src/mocks/db.ts`) |
| A5 | *Requiring attention* = available, 60+ days, no active campaign, not rejected or deferred | `requiresAttention` (`ageing.ts`) |
| A6 | Reserved blocks activation, retry and upgrade | `evaluateRecommendationDecision`, `getRetryBlockReason`, `upgradeCampaignInDb` |
| A7 | Older Model signal (≥ 5 years since manufacture), secondary context only | `src/lib/rules/older-model.ts` |
| A8 | 120+ escalated = **Social media + TikTok together**, plus an optional free-text extra intervention | `AGEING_RULES[3].channel`, `Campaign.interventionNote` |
| A9 | Budgets: the brief's €50/€100 are **defaults**, overridable; escalated needs an entered budget; any active campaign's budget can be edited | `resolveDailyBudget` (`campaign-tiers.ts`), `updateCampaignBudgetInDb` |
| A10 | Urgent tier choice: a higher tier than the age band recommends, with a mandatory reason (≥ 5 characters) | `validateTierChoice` |
| A11 | Upgrade = one step. The old campaign ends as `upgraded` and a linked new campaign starts today | `upgradeCampaignInDb` |
| A12 | Retry of a failed activation uses today's band, and needs a budget if it moves into 120+ | `getRetryBandChange`, `retryRequiresBudget` |
| A13 | Rejected is final (it can't be deferred, re-rejected or revived by retry) | `evaluateRecommendationDecision`, `getRetryBlockReason` |
| A14 | Selling a car closes its open failed activation as `cancelled` | `markVehicleSoldInDb` (`vehicles.ts`) |
| A15 | Spend to date = daily budget × days active (minimum 1, none for `upgraded`), using each day's budget. No planned duration or total budget | `calculateCampaignSpendEur` (`funnel.ts`) |
| A16 | Funnel data (impressions, clicks, enquiries) is **sample data**, not causal | seed `campaignFunnels`, `enquiries` |
| A17 | Monochrome theme. Colour is used only for status | `src/app/globals.css` |
| A18 | **Marketing review handoff**: Sales requests a review (reason, context, urgency); Marketing approves by activating or declines with a reason. An extra path, not a gate | `src/lib/rules/review-request.ts`, `requestMarketingReviewInDb`, `MarketingReviewCard` |

### 1.5 Complete user workflow

```mermaid
flowchart LR
  A[Dashboard<br/>stock health, attention queue] --> B[Stock<br/>All / At risk / Ready views]
  B -->|row click / Inspect| C[Vehicle page]
  C --> D{Recommended intervention}
  D -->|Activate: tier, budget, reason| E[Campaign active]
  D -->|Defer| B
  D -->|Reject| B
  E -->|Edit budget / Upgrade / Upgrade early| E
  E -->|Cancel with confirmation| D
  E -->|Mark sold| F[Campaign stopped, sale recorded]
  D -->|Activation fails 503| G[activation_failed] -->|Retry| E
  E --> H[Campaigns: Details drawer<br/>outcome + history]
  F --> I[Insights: sale rate, spend, funnel]
```

Typical demo path (Marketing Manager):
1. **Dashboard**: 36 vehicles need a decision.
2. **Stock**: opens on *Ready to promote*. Each row shows one status and a one-line next action.
3. **One-click Activate** (recommended tier at the brief rate), or **Inspect** to open the vehicle page.
4. **Vehicle page**:
   - Pick the tier (Recommended or Urgent), the budget, and a reason or extra intervention when they apply.
   - Optionally tick *Simulate channel activation failure*. Activation then fails (503), and **Retry** appears.
5. **Campaign status card**: Edit budget, Upgrade early, or Cancel (with confirmation).
6. **Campaigns**: the full lifecycle list. **Details** opens a right-side drawer with the outcome and a history timeline.
7. **Insights**: aggregates by dealership and channel (spend, sale rate, funnel).

### 1.6 Modules and their business purpose

| Module (route) | Business purpose | Status |
|---|---|---|
| Dashboard (`/dashboard`) | One-screen stock health: totals, ageing distribution, attention queue (top 6), active campaigns (top 6), per-dealership breakdown | IMPLEMENTED |
| Stock (`/inventory?view=all\|at-risk\|ready`) | Server-paged list. Three role-aware **views** replace the former Risks and Promote pages, which are now 307 redirects in `next.config.ts` | IMPLEMENTED |
| Vehicle page (`/inventory/[id]`) | Explains *why* the car is flagged, recommends an intervention, takes the decision, manages the campaign, and shows both histories | IMPLEMENTED |
| Campaigns (`/campaigns`) | Lifecycle list (active, failed, cancelled, sold, upgraded) with Retry, Cancel and a Details drawer | IMPLEMENTED (Dealer Admin and Marketing Manager only) |
| Insights (`/performance`) | Aggregate outcomes by dealership and channel. Per-campaign outcome is deliberately only in the Campaigns drawer | IMPLEMENTED |

---

## 2. Technology stack

Versions are from `package.json`.

| Technology | Version | Why selected | Where used | Problem solved | Alternatives and trade-offs |
|---|---|---|---|---|---|
| **Next.js (App Router, Turbopack)** | 16.4.6 | The brief's ecosystem; file-based routing, layouts, Server Components, built-in redirects and metadata | `src/app/**`, `next.config.ts` (`cacheComponents: true`, `partialPrefetching: true`, `redirects()`) | Routing, the layout shell, code-splitting per route, SEO metadata | *Vite + React Router*: lighter, but you'd hand-roll layouts and SSR. Trade-off: Next 16 has new conventions (`PageProps` params as Promises, `cacheComponents`) that demand discipline |
| **React** | 19.3.0 | Required by Next 16; modern hooks | Everywhere | — | — |
| **TypeScript (`strict`)** | ^5 | Typed domain and API contracts; no `any` | `tsconfig.json`, `src/types/*` | Catches contract drift between the mock API and the UI | — |
| **TanStack Query** | ^5.108.4 | Server-state caching, dedupe, loading and error flags, mutations, invalidation | `src/lib/query-client.ts`, `src/lib/query-keys.ts`, `features/*/hooks` | Keeps server data out of `useState`; cache isolation per role | *SWR* (fewer mutation features); *RTK Query* (needs Redux); hand-rolled `useEffect` fetching (race conditions, no cache) |
| **Tailwind CSS v4** | 4.3.3 | CSS-first tokens, no runtime cost | `src/app/globals.css` (`@theme inline`, light and dark tokens) | One design-token system, responsive utilities | *CSS Modules* / *styled-components*: more files and runtime cost; Tailwind trades verbose class lists for speed |
| **shadcn/ui (`base-nova` style)** | CLI ^4.23.1 | Copy-in, owned primitives; accessible behaviour from Base UI | `src/components/ui/*` (button, badge, card, table, sheet, alert-dialog, separator, skeleton) | Accessible Dialog / Sheet / AlertDialog without building focus traps yourself | *MUI* / *Chakra*: heavier and harder to theme. shadcn code is owned, so you maintain it |
| **Base UI** | `@base-ui/react` ^1.9.0 | Headless primitives under shadcn base-nova | `sheet.tsx` (Dialog), `alert-dialog.tsx`, `button.tsx`, `badge.tsx` | Focus trap, Esc to close, `aria-*`, return focus | *Radix*: shadcn's older default; equivalent capability |
| **lucide-react** | ^1.84.0 | Tree-shakable icons | Throughout | — | — |
| **class-variance-authority** | ^0.7.1 | Variant APIs for Button and Badge | `components/ui/button.tsx`, `badge.tsx` | Typed variants | — |
| **`cn`** | ^0.5.2 | shadcn's compiled replacement for `clsx` + `tailwind-merge` | `src/lib/utils.ts` re-exports it; UI primitives import from `"cn"` directly | Merges conflicting Tailwind classes | Newer and less battle-tested than `clsx` + `tailwind-merge` |
| **tw-animate-css** | ^1.4.0 | Enter and exit animations for dialogs | `globals.css`, `alert-dialog.tsx` | — | — |
| **next/font (Geist)** | built-in | Self-hosted font, no layout shift | `src/app/layout.tsx` | — | — |
| **Vitest** | ^5.1.2 | Fast, ESM-native, Jest-compatible | `vitest.config.ts` (`environment: "node"`, `src/**/*.test.ts`) | Unit and integration tests for rules and the mock API | *Jest*: slower ESM and TS setup |
| **ESLint 9 flat config** | ^9 / `eslint-config-next` 16.4.6 | Next's rules plus React hooks rules (including `react-hooks/set-state-in-effect`) | `eslint.config.mjs` | Catches hooks misuse | — |
| **React Query Devtools** | dev only | Inspect the cache | `src/app/providers.tsx` (dev only) | — | — |

**Not used, deliberately:** Redux, Zustand, axios, React Hook Form, date-fns, a charting library (the bars are CSS), MSW, Playwright or React Testing Library. See [§10](#10-important-technical-decisions-and-trade-offs).

---

## 3. Application architecture

### 3.1 Architecture diagram

```mermaid
flowchart TB
  subgraph Browser
    subgraph App["src/app (routes only)"]
      RL[layout.tsx<br/>fonts + Providers]
      AL["(app)/layout.tsx<br/>AppShell"]
      P1[dashboard/page.tsx]
      P2[inventory/page.tsx<br/>Suspense]
      P3["inventory/[id]/page.tsx<br/>await params"]
      P4[campaigns/page.tsx<br/>Suspense]
      P5[performance/page.tsx]
    end
    subgraph Shell["components/layout"]
      AS[AppShell: sidebar, header, bottom nav]
      RG[RouteGuard]
      RS[RoleSwitcher]
    end
    subgraph Features["src/features/*"]
      FP["Feature page (client)<br/>e.g. InventoryPage"]
      H["hooks/<br/>useInventoryQuery, useStockActions"]
      S["services/<br/>getVehicles, retryCampaign"]
      U["utils/<br/>search-params, row-display"]
      C["components/<br/>presentational tables, cards"]
    end
    subgraph Lib["src/lib"]
      QK[query-keys.ts<br/>key factories + invalidation]
      QC[query-client.ts]
      DR[demo-role.tsx<br/>React context]
      R["rules/ (pure)<br/>ageing, recommendation, campaign-tiers,<br/>permissions, funnel, older-model"]
      MA[mock-api.ts<br/>latency + MockApiError]
    end
    subgraph Mocks["src/mocks (fake backend)"]
      API["api/*.ts<br/>handlers: *InDb pure functions"]
      DB[(db.ts<br/>in-memory singleton)]
      SEED[seed/create-seed.ts<br/>deterministic PRNG]
    end
  end
  RL --> AL --> AS
  AS --> RG --> P1 & P2 & P3 & P4 & P5
  P2 --> FP
  FP --> H --> S --> API --> DB
  SEED --> DB
  FP --> U
  FP --> C
  H --> QK
  API --> R
  FP --> R
  API --> MA
  RS --> DR
  H --> DR
```

### 3.2 Next.js App Router structure (IMPLEMENTED)

- `src/app/layout.tsx`: root HTML. Loads Geist fonts, sets `metadata.title.template = "%s · Carsite Mitra"`, and wraps everything in `<Providers>`.
- `src/app/providers.tsx` (`"use client"`):
  - `QueryClientProvider` with `getQueryClient()`.
  - `DemoRoleProvider`.
  - React Query Devtools in development only.
- `src/app/page.tsx`: `redirect("/dashboard")`.
- `src/app/(app)/layout.tsx`: the route group wraps every page in `AppShell`.
- **Pages are thin Server Components** that set `metadata` and render one feature page:
  - `inventory/page.tsx` and `campaigns/page.tsx` wrap the feature page in `<Suspense>` with a skeleton fallback. This is required because those pages call `useSearchParams` (a Next rule enforced at build time).
  - `inventory/[id]/page.tsx` is the Next 16 pattern: `params` is a **Promise**, awaited inside an async child (`VehicleDetailRoute`) under `<Suspense fallback={<VehicleDetailSkeleton/>}>`.
- `next.config.ts`:
  - `cacheComponents: true` and `partialPrefetching: true`.
  - Three **temporary (307) redirects**: `/sales-health` → `/inventory?view=at-risk`; `/promote` and `/campaign-opportunities` → `/inventory?view=ready`.
  - Why there: `redirect()` inside a page conflicted with `cacheComponents` in development ("Could not validate `instant`").
- **No `loading.tsx`, `error.tsx` or `not-found.tsx` route files.** Loading and error handling lives inside the feature pages (see [§4.4](#44-loading-error-and-empty-states)). This is a known gap ([§11](#11-known-limitations-and-unfinished-work)).

### 3.3 Server Components vs Client Components

| Layer | Kind | Why |
|---|---|---|
| `app/**/page.tsx`, `app/(app)/layout.tsx` | Server | Static shell, metadata; no state |
| `components/layout/app-shell.tsx` | Server (no directive) | Static markup; its interactive leaves are client components inside `<Suspense>` |
| `NavLinks`, `RoleSwitcher`, `RouteGuard`, `DealerScope`, `MobileBottomNav` | Client | Need `usePathname`, the role context, or scroll listeners |
| `features/*/components/*-page.tsx` | Client | TanStack Query hooks, URL state, local UI state |
| Presentational components (tables, cards, badges) | Client by import | They don't fetch; they take typed props and raise callbacks |
| `src/mocks/**` | Runs in the browser | It's a fake backend. In production this moves behind `fetch` |

**Honest framing for the interview:** almost everything below the route is a Client Component, because the data source (the mock DB) lives in the browser. Server Components are used for the shell, metadata and Suspense boundaries. With a real backend, you would prefetch on the server (`queryClient.prefetchQuery` plus `HydrationBoundary`). That is **PROPOSED**, not implemented.

### 3.4 Folder structure and feature organisation

```
src/
  app/                     routes only (pages, layouts, providers)
  components/
    ui/                    shadcn primitives (owned, restyled; no business logic)
    layout/                AppShell, NavLinks, RoleSwitcher, RouteGuard, DealerScope, MobileBottomNav
    shared/                EmptyState, PageHeader, QueryErrorState, StatCard, ConfirmDialog, ModulePlaceholder*
  features/
    dashboard | inventory | vehicle-detail | campaigns | performance
      components/  hooks/  services/  utils/
  lib/
    rules/                 pure business rules + tests
    query-keys.ts, query-client.ts, demo-role.tsx, mock-api.ts, format.ts, cancel-campaign-copy.ts
  mocks/
    seed/                  catalogue + deterministic seed
    db.ts                  in-memory DB singleton
    api/                   mock handlers (+ tests)
  types/                   shared domain and API types
```
\* `ModulePlaceholder` is unused (technical debt).

**Dependency rule:** `app` → `features` → `components` / `lib` / `types` / `mocks`.
- Features never import each other. Shared things are promoted to `lib` or `components/shared`. For example, `query-keys.ts` lives in `lib` so a vehicle mutation can invalidate the Campaigns cache without importing the campaigns feature.
- Only `services/` and `mocks/api` import from `src/mocks`.

### 3.5 Component hierarchy (Stock as an example)

```
app/(app)/inventory/page.tsx              (Server; Suspense + skeleton)
└─ InventoryPage                          (Client; owns data + URL state)
   ├─ PageHeader (+ Refresh button)
   ├─ StockViewTabs                       (aria-pressed buttons, counts from facets)
   ├─ InventoryFilters                    (search input, selects; collapses on phones)
   ├─ InventoryTable                      (presentation only)
   │   ├─ table (≥ xl) / card list (< xl)
   │   ├─ RowStatusBadge, NextActionCell  (from row-display.ts)
   │   └─ RowActionButtons                (Activate / Retry / Cancel / Upgrade / Review)
   ├─ InventoryPagination
   └─ ConfirmDialog                       (cancel confirmation)
```

The other feature pages follow the same pattern:
- `VehicleDetailPage` → VehicleOverviewCard, SalesHealthCard, RecommendationPanel (with `CampaignSetupFields`), CampaignStatusCard (with `CampaignBudgetEditor`, `CampaignUpgradeControl`, `CampaignRetryWithBudget`), InventoryHistoryCard.
- `CampaignsPage` → CampaignSummaryStats, CampaignFilters, CampaignTable (cards below `xl`), CampaignPagination, CampaignDetailSheet, ConfirmDialog.
- `DashboardPage` → OverviewStats, AgeingDistribution, AttentionQueue, ActiveCampaigns, DealershipBreakdown.
- `PerformancePage` → PerformanceSummary, CampaignFunnelSection, DealershipPerformanceTable, ChannelPerformanceTable.

### 3.6 Data flow

```
Route page (Server) → Feature page (Client)
  → hook (useQuery / useMutation, key from lib/query-keys)
    → service (features/x/services: typed, shaped like REST)
      → mock handler (src/mocks/api: await delay(); structuredClone(result))
        → pure *InDb function (validation, permissions, filtering, mutation + history append)
          → db.ts singleton (seeded once from create-seed.ts)
```

Example: Activate from Stock.
1. `RowActionButtons` calls `actions.onActivate(item)`.
2. `useStockActions().activate` runs `useMutation` → `inventory-service.decideRecommendation` → `mocks/api/vehicle-detail.decideRecommendation` → `decideRecommendationInDb`.
3. `onSettled` calls `invalidateAfterCampaignOrVehicleChange`, which refetches every module.

### 3.7 Separation of concerns

| Concern | Lives in | Example |
|---|---|---|
| Business rules (pure, tested) | `src/lib/rules/*`, `features/*/utils/*` | `getAgeingRule`, `evaluateRecommendationDecision`, `getNextAction` |
| Backend behaviour (authoritative) | `src/mocks/api/*InDb` | `queryVehiclesInDb`, `upgradeCampaignInDb` |
| Data access seam (to swap for `fetch`) | `features/*/services` | `getVehicles(params)` |
| Server-state orchestration | `features/*/hooks` | `useVehicleDetailQuery`, `useUpgradeCampaignMutation` |
| URL ↔ typed params | `features/*/utils/search-params.ts` | `parseInventorySearchParams`, `buildInventorySearchParams` |
| Presentation | `features/*/components`, `components/*` | `InventoryTable` takes props, raises callbacks |
| Formatting | `src/lib/format.ts` | `formatCampaignDailyCost`, `describeDealershipScope` |

### 3.8 Reusable components and custom hooks

| Reusable | File | Used by |
|---|---|---|
| `PageHeader`, `EmptyState`, `QueryErrorState`, `StatCard` | `components/shared/*` | Every feature page |
| `ConfirmDialog` (Base UI AlertDialog) | `components/shared/confirm-dialog.tsx` | Cancel on Stock, Campaigns and the vehicle page |
| `CampaignSetupFields` + `useCampaignSetup` | `features/vehicle-detail/components/campaign-setup-fields.tsx` | Activation form and upgrade form (tier, budget, reason, intervention) |
| `CampaignStatusBadge` | `features/campaigns/components/campaign-status-badge.tsx` | Campaign table and drawer |
| `Sheet`, `AlertDialog`, `Table`, `Button`, `Badge`, `Card` | `components/ui/*` | Everywhere |

| Hook | File | Notes |
|---|---|---|
| `useDemoRole` | `lib/demo-role.tsx` | Role context (throws outside its provider) |
| `useInventoryQuery` | `features/inventory/hooks/use-inventory-query.ts` | Keeps previous data only when the role is unchanged |
| `useStockActions` | `features/inventory/hooks/use-stock-actions.ts` | Activate / retry / cancel; resets the other mutations' errors |
| `useVehicleDetailQuery` + six mutation hooks | `features/vehicle-detail/hooks/use-vehicle-detail.ts` | `setQueryData` on success, then invalidate everything else |
| `useCampaignsQuery`, `useCampaignDetailQuery`, list mutations | `features/campaigns/hooks/use-campaigns.ts` | Detail query is `enabled` only when a campaign is selected |
| `useDashboardOverview`, `usePerformanceOverviewQuery` | dashboard / performance hooks | Keyed by role |
| `useCampaignSetup` | `campaign-setup-fields.tsx` | Form state with derived validity (`valid`, `blocker`, `payload`) |

---

## 4. State management and data fetching

### 4.1 State ownership (IMPLEMENTED)

| State | Owner | Example |
|---|---|---|
| Server data | TanStack Query | Vehicle list, vehicle detail, campaigns, dashboard, insights |
| View, search, filters, sort, page, page size | **URL search params** | `/inventory?view=ready&dealershipId=hsr&sortBy=priceEur&page=2` |
| Demo role | React context (`DemoRoleProvider`, `useState`) | `useDemoRole()` |
| Temporary UI | `useState` | Draft search text, open drawer, cancel target, form inputs |

Rules:
- Query data is never copied into `useState`; it is derived during render.
- One adjusted-during-render pattern is used deliberately. In `InventoryPage` and `CampaignsPage`, `prevUrlSearch` re-syncs the draft search input when the URL changes (Back/Forward) without an effect.

### 4.2 TanStack Query setup

`src/lib/query-client.ts`:

```ts
new QueryClient({ defaultOptions: { queries: { staleTime: 60 * 1000, refetchOnWindowFocus: false } } })
// getQueryClient(): new client per request on the server, singleton in the browser
```

- `staleTime: 60s`. Navigating between pages reuses cached data for a minute.
- `refetchOnWindowFocus: false`. Avoids surprise refetches during a demo.
- **`retry: shouldRetryQuery`.** Client errors (400–499: forbidden, not found, conflict) are never retried, so they show at once; transient failures retry at most twice. Tested in `src/lib/query-client.test.ts`.

### 4.3 Query keys and key factories

`src/lib/query-keys.ts` is the single place keys are built:

```ts
dashboardKeys.overview(role)              // ["dashboard","overview",role]
inventoryKeys.list(params)                // ["inventory","list",{...params, role}]
vehicleDetailKeys.detail(vehicleId, role) // ["vehicle-detail",id,role]
campaignKeys.list(params)                 // ["campaigns","list",{...params, role}]
campaignKeys.detail(campaignId, role)
performanceKeys.overview(role)
```

- **Every key contains the role**, directly or inside `params`. `parseInventorySearchParams(searchParams, role)` and `parseCampaignSearchParams(..., role)` inject it.
- That is the cache-isolation mechanism. A Sales Manager can never be served Dealer Admin's cached list. Tested in `query-keys.test.ts` ("isolates cache keys across Dealer Admin, Sales Manager, and Marketing Manager") and `scope.test.ts`.
- List keys include **every URL param** that affects the result, so each filter combination is its own cache entry.

**`placeholderData` (keep previous data while paging):**

```ts
// use-inventory-query.ts / use-campaigns.ts
placeholderData: (previousData, previousQuery) => {
  const prevParams = previousQuery?.queryKey[2] as InventoryQueryParams | undefined;
  return prevParams?.role === params.role ? previousData : undefined;
}
```

Paging and filtering keep the old page on screen, with no skeleton flash. A **role switch never shows the previous role's rows**, even for a moment.

### 4.4 Loading, error and empty states (IMPLEMENTED)

Every feature page branches the same way:

```tsx
isPending ? <Skeleton/> : isForbidden ? <QueryErrorState title="…outside your role scope"/> :
error ? <QueryErrorState onRetry={refetch}/> : data.items.length === 0 ? <EmptyState/> : <Table/>
```

- **Skeletons:** `InventorySkeleton`, `CampaignsSkeleton`, `DashboardSkeleton`, `PerformanceSkeleton`, `VehicleDetailSkeleton`. They are also used as Suspense fallbacks.
- **Background refetch:** a polite live region reads "Updating…" (`aria-live="polite"` in the page header actions), and the Refresh button spins.
- **Errors:** `QueryErrorState` (`role="alert"`, a *Try again* button). Its comment explains the rule: an error is never rendered as "zero results".
- **Empty:** `EmptyState`, with different copy for "no matches" (offers *Clear filters*) and "nothing exists".
- **Permission states:**
  - The vehicle page distinguishes 404 (`isNotFound`) from 403 (`isForbidden`).
  - Campaigns explains read-only roles with a `role="status"` banner.
- **Mutation errors:**
  - Shown in `role="alert"` banners next to the action.
  - Reset before every new action and on role switch (`stockActions.clearError()`, `retryMutation.reset()`; the vehicle page's `resetMutationErrors()`).

### 4.5 Mutations and cache invalidation

Shared helper, `invalidateAfterCampaignOrVehicleChange(queryClient, except)` in `query-keys.ts`:
- Invalidates `vehicle-detail`, `inventory`, `dashboard`, `campaigns` and `performance`.
- It runs on **success and error**. A 409 or 503 still changes authoritative state (a failed activation is persisted).

Two patterns:

| Where | Pattern |
|---|---|
| Vehicle page (`use-vehicle-detail.ts`, `useInvalidateRelated`) | `onSuccess`: `setQueryData(vehicleDetailKeys.detail(id, role), updated)` (the mutation response is authoritative for this vehicle), then invalidate everything else, skipping `vehicleDetailKeys.all`. `onError`: invalidate everything |
| Stock rows and the Campaigns list (`use-stock-actions.ts`, `use-campaigns.ts`) | `onSettled` / `onSuccess` + `onError`: invalidate everything |

There are **no optimistic updates**, by design. The mock API is the source of truth, and optimistic UI for money-spending actions risks showing "Active" for something that failed.

**Double-submit protection:**
1. Buttons are disabled while `isPending`.
2. On the vehicle page, `activationKeyRef` (`vehicle-detail-page.tsx`) keeps the same `idempotencyKey` for one activation attempt and clears it in `onSettled`.
3. The server rejects duplicates anyway ("already active" and "failed activation pending" checks).

### 4.6 Search, filtering, sorting and pagination

All of it runs **server-side** (in the mock API). The client never filters the full dataset.

- **Search:**
  - Draft input in `useState`.
  - **250 ms debounce** (`SEARCH_DEBOUNCE_MS`) via `setTimeout` in an effect, then `router.replace(url, { scroll: false })` with `page: 1`.
  - Server match: case-insensitive `includes` over a haystack of stock reference, registration, make, model and dealership name (`queryVehiclesInDb`).
- **Filters:** dealership, status, ageing band, decision (At risk only), make. Each change resets `page` to 1.
- **Sort:** `sortBy ∈ {daysInStock, priceEur, dateAdded, make, stockReference}`.
  - Numeric and date columns start descending; text columns start ascending (`handleSortChange`).
  - The server adds a stable tiebreak on `stockReference`.
- **Pagination:**
  - Page sizes 10, 20, 50 (`INVENTORY_PAGE_SIZES`).
  - The server clamps out-of-range pages (`safePage`) and returns `{ items, total, page, pageSize, facets }`.
- **Facets:** the dealership list (scoped by role), makes, views and **view counts** (for the tab badges) all come from the same response.

### 4.7 URL-based state

`features/inventory/utils/search-params.ts` (the Campaigns equivalent has the same shape):

- `parseInventorySearchParams(searchParams, role)`:
  - Validates every value against allow-lists. Invalid values fall back to defaults.
  - Picks the role's default view (`getDefaultStockView`).
  - **Drops filters the current view has no control for** (e.g. `status` in *Ready*, decision outside *At risk*, `0-59` outside *All*).
  - Ignores `olderModel`, which has no UI.
- `buildInventorySearchParams(params)`: serialises only non-defaults. The view is omitted when it is the role's default, which keeps URLs clean and shareable.
- `hasActiveInventoryFilters(params)`: drives *Clear filters* and the phone "Filters (active)" toggle.

Why the URL:
- Shareable and bookmarkable.
- Back/Forward works.
- A refresh keeps the view.
- Query keys derive from it directly, so the URL is the single source of truth for list state.

### 4.8 Local state vs server state

- **Local:** the search draft, `cancelTargetId` (which campaign the confirm dialog is for), `isDetailOpen` and `selectedCampaignId` for the drawer, form fields in `useCampaignSetup` and the budget editors.
- The Campaigns drawer keeps `selectedCampaignId` while it animates closed (`isDetailOpen` is separate), so the content doesn't flash empty.
- **Server:** everything else, via queries.

### 4.9 Why not Redux or Zustand?

- Server state is ~90% of the state, and TanStack Query already provides caching, dedupe, status flags and invalidation. A global store would duplicate it and add sync bugs.
- List state belongs in the URL (shareable, survives refresh).
- The one piece of global client state (the demo role) is a ~25-line context (`demo-role.tsx`).
- **When you would add Zustand:** complex cross-page client state, such as a multi-step bulk-action wizard, a persistent comparison basket, or offline drafts.

---

## 5. Business logic

All rules are **pure functions** (no React, no I/O), shared by the mock API (authoritative) and the UI (to disable buttons and explain why).

### 5.1 Vehicle ageing (IMPLEMENTED; `src/lib/rules/ageing.ts`)

```ts
AGEING_RULES = [
  { category: "0-59",   minDays: 0,   action: "standard_monitoring",       channel: "Core listing",         dailyCostEur: null },
  { category: "60-89",  minDays: 60,  action: "social_media_promotion",    channel: "Social media",         dailyCostEur: 50 },
  { category: "90-119", minDays: 90,  action: "enhanced_tiktok_promotion", channel: "TikTok",               dailyCostEur: 100 },
  { category: "120+",   minDays: 120, action: "escalated_intervention",    channel: "Social media + TikTok", dailyCostEur: null },
]
```

- `getDaysInStock(dateAdded, now)`:
  - Whole **calendar** days, computed via UTC midnight of both local dates.
  - Time-of-day and DST don't matter.
  - Never negative (`Math.max(0, …)`).
- `getDaysInStockEnd(vehicle, soldAt, now)` (`src/mocks/db.ts`): for sold cars, counting stops at the sale date. That date is read from inventory history (`getSoldAtByVehicle`), never stored on the vehicle.
- `getAgeingRule(days)`: walks the rules from the highest `minDays` down. A test checks the bands are contiguous with no gaps.
- `requiresAttention({status, daysInStock, hasActiveCampaign, recommendationStatus})` = `available && days ≥ 60 && !active && rec ∉ {rejected, deferred}`.
- `PROMOTION_THRESHOLD_DAYS = 60`.
- Boundary tests at 59/60, 89/90 and 119/120 are in `ageing.test.ts` (25 tests).

### 5.2 Recommendation engine (IMPLEMENTED; `src/lib/rules/recommendation.ts`)

This is **rule-based, not ML**. One recommendation per vehicle is seeded once the vehicle is 60+ days old.

| Function | Purpose |
|---|---|
| `getCampaignTypeForDays(days)` | Band → campaign type (`null` below 60) |
| `alignRecommendationWithBand(rec, days)` | A **pending or deferred** recommendation always reflects today's band. Activated and rejected ones keep the band they were decided in. Applied when reading (`getVehicleDetailInDb`) and when activating |
| `explainVehicleFlag(...)` | Headline and explanation for the "why flagged" card. Includes *First-time intervention overdue* (120+, never promoted) |
| `describeCampaignLifecycle(campaigns, vehicleStatus)` | Never promoted / active / cancelled / stopped (sold) / activation failed |
| `evaluateRecommendationDecision(...)` | **Eligibility**. See 5.4 |
| `getUpgradeTarget(type, days)` | The band-driven upgrade target (only up) |
| `getRetryBandChange`, `retryRequiresBudget`, `getRetryBlockReason` | Retry rules (5.5) |
| `hasPendingFailedActivation(rec, campaigns)` | Whether the linked campaign is `activation_failed` |

**Tier choice** (`src/lib/rules/campaign-tiers.ts`, IMPLEMENTED):
- `CAMPAIGN_TIERS = [social, tiktok, escalated]`; `getTierRank`, `getSelectableTiers(recommended)` (the recommended tier and above), `getUpgradeTiers(current)` (strictly above).
- `validateTierChoice({chosen, recommended, urgentReason})`:
  - Below the recommendation → 409.
  - Above it without a reason of at least 5 characters → 400.
- `resolveDailyBudget(type, entered)`:
  - Nothing entered → the brief rate (`isBriefRate: true`), or an error for escalated.
  - Otherwise → must be a whole euro ≥ 1.

**Stock list display** (`features/inventory/utils/row-display.ts`, IMPLEMENTED):
- `getRowStatus`: one status per row, in priority order: Sold, Reserved, Promoting, Activation failed, Available (< 60 days), Rejected, Deferred, Needs decision.
- `getNextAction`:
  - `null` for sold or reserved.
  - *Upgrade to …* when the band has moved.
  - *Keep promoting · channel · cost* when a campaign is active.
  - *Retry activation* after a failure.
  - *Escalate · Budget set at activation* at 120+.
  - *Monitor* below 60.
  - Otherwise, channel · cost.

### 5.3 Older Model risk (IMPLEMENTED; `src/lib/rules/older-model.ts`)

- `assessOlderModelRisk(manufacturingYear, now, thresholdYears = 5)`:
  - Returns `older_model` when `currentYear − year ≥ 5`, otherwise `not_older`.
  - Returns `unknown` for a missing, non-integer, pre-1900 or future year, and **never flags unknown**.
- A demo assumption, not in the brief. It flags 104 of 150 cars, so it is shown only as secondary context on the vehicle page (`SalesHealthCard`) and as `olderModelCount` in the dashboard payload.
- The `olderModel` API filter still exists in `queryVehiclesInDb`, but the URL parser ignores it (no UI). **PARTIAL by design.**

### 5.4 Campaign eligibility (IMPLEMENTED; `evaluateRecommendationDecision`)

Checks run in this order (the first failure wins):

| # | Condition | Result |
|---|---|---|
| 1 | Vehicle sold | 409 |
| 2 | Days < 60 | 422 |
| **Activate** |||
| 3 | Role lacks `activateCampaign` | 403 |
| 4 | Vehicle reserved | 409 |
| 5 | Active campaign exists, or rec already activated | 409 |
| 6 | Linked campaign is `activation_failed` | 409 ("Retry that campaign instead") |
| 7 | Recommendation rejected | 409 |
| 8 | Deferred → **allowed** (postponed, not declined) | ✓ |
| **Reject / Defer** |||
| 3 | Role lacks `rejectOrDeferRecommendation` | 403 |
| 4 | Active campaign or activated | 409 |
| 5 | Already rejected (final) | 409 |
| 6 | Defer when already deferred | 409 |

The same function feeds:
- `canActivate` on every Stock row (`queryVehiclesInDb`), which drives whether the Activate button is enabled.
- The vehicle page's disabled states and tooltips (`RecommendationPanel`).
- The API's authoritative check (`decideRecommendationInDb`).

### 5.5 Activation, retry, cancel, upgrade, budget (IMPLEMENTED; `src/mocks/api/vehicle-detail.ts`)

**`decideRecommendationInDb(db, input, now)`**
1. 404 if the vehicle is missing, 403 if out of the role's scope, 404 if the recommendation is missing.
2. **Idempotency:** if `idempotencyKey` was already processed, return the current detail (no new campaign).
3. Eligibility (5.4).
4. On activate: `planActivation({chosenType, recommendedType, urgentReason, dailyBudgetEur, interventionNote})`. It validates the tier and resolves the budget (400 or 409 on failure) and builds the history note (brief rate, custom budget, or entered budget; urgent reason; extra intervention).
5. Record the idempotency key.
6. Activate:
   - Align the recommendation to the band.
   - Create a campaign `cmp-NNN`: status `active`, or `activation_failed` when `simulateFailure` is set.
   - Append `activation_requested`, then `activated` or `activation_failed`.
   - On failure: link the campaign to the recommendation, then **throw 503**. The failed state is persisted on purpose.
   - On success: the recommendation becomes `activated` with `decidedAt`, `decidedByRole`, note and `campaignId`.
7. Reject or defer: set the status and decision fields.

**`retryCampaignInDb`**
1. Role check (403), campaign exists (404), status is `activation_failed` (409), scope (403).
2. `getRetryBlockReason` returns 409 when the car is sold or reserved, another campaign is active, or the recommendation is rejected.
3. **Re-band:** if today's band is higher than the failed campaign's type, the campaign takes the new type and cost. Moving into 120+ needs `dailyBudgetEur` (400 otherwise). The history note records the band change.
4. `simulateFailure` → append `activation_failed` and throw 503. Otherwise the campaign becomes `active` and the recommendation `activated`.

**`cancelCampaignInDb`**
- Only an `active` campaign (409 otherwise); role and scope checks.
- Status `cancelled`, `endedAt`, a history record.
- The linked recommendation goes back to `pending` and its decision fields are cleared.
- UI: every Cancel goes through `ConfirmDialog` with `CANCEL_CAMPAIGN_CONFIRM` (`src/lib/cancel-campaign-copy.ts`).

**`upgradeCampaignInDb`**
1. `getActiveManageableCampaign` guard: needs both activate and retry/cancel permission, scope, and an `active` campaign.
2. Idempotency key check.
3. Reserved → 409.
4. Target = `input.targetType ?? getUpgradeTarget(...)`. It must be above the current tier (409) and no lower than the band (via `planActivation`).
5. Old campaign → `upgraded` + history `upgraded` with `replacedByCampaignId`. New campaign → `active` today, with `activation_requested` + `activated`.
6. The recommendation keeps the **band** (not the urgent tier) and points at the new campaign.

**`updateCampaignBudgetInDb`**
- Any active campaign. Whole euros ≥ 1 (400). Unchanged → 409.
- Appends `budget_changed` with `fromEur` / `toEur`. Spend then uses each day's budget.

### 5.6 Sold and reserved handling (IMPLEMENTED)

- **Demo status controls** on the vehicle page call `updateDemoVehicleStatusInDb`:
  - Needs `manageDemoVehicleStatus` (Dealer Admin and Sales Manager; **not** Marketing Manager) and scope.
  - Sold can't be reopened (409).
- **Sold** → `markVehicleSoldInDb` (`vehicles.ts`):
  - Status `sold` + an inventory `status_changed` record.
  - Every `active` campaign → `stopped` ("Stopped automatically when vehicle was sold").
  - Every `activation_failed` campaign → `cancelled` ("Closed automatically…").
  - Days in stock freeze at the sale date.
  - Sold cars leave every Stock view except *All* filtered by `status=sold`.
  - No next action is shown.
- **Reserved:**
  - Stays in stock and in the ageing metrics.
  - Excluded from *Requiring attention* and the *Ready* view; shown in *At risk*.
  - Activation, retry and upgrade are blocked (409 in the API, disabled with a reason in the UI).
  - The Dashboard reports `reservedBlockedCount`.

### 5.6b Marketing review handoff (IMPLEMENTED; `src/lib/rules/review-request.ts`, `src/mocks/api/vehicle-detail.ts`)

Closes the gap where Sales (At risk) and Marketing (Ready to promote) worked on the same cars with no formal handoff. Decided with the user.

| Step | Who | What happens |
|---|---|---|
| Request | Sales Manager, Dealer Admin | `requestMarketingReviewInDb`: `evaluateReviewRequest` (available, 60+ days, no campaign running or awaiting retry, recommendation not rejected, no open request; 403/409/422) + reason ≥ 10 chars, urgency normal/high (400). Creates `MarketingReviewRequest` `open` + history `requested` |
| Queue | Marketing Manager | No new tab (user's choice): `queryVehiclesInDb` sorts open requests first in *Ready* (high urgency first); `getRowStatus` shows *Review requested* (*· High*). The vehicle page's Recommended intervention shows the request |
| Approve | Marketing Manager, Dealer Admin | By **activating** a campaign (Stock one-click or vehicle page). `decideRecommendationInDb` / `retryCampaignInDb` call `closeOpenReviewRequest(..., "approved", campaignId)` on success only, so a 503 keeps the request open |
| Decline | Marketing Manager, Dealer Admin | `declineReviewRequestInDb`: reason ≥ 5 chars; the recommendation **stays pending**; Sales can ask again |
| Withdraw | Sales Manager, Dealer Admin; automatic | `withdrawReviewRequestInDb`; also on reject / defer (`decideRecommendationInDb`) and on sale (`markVehicleSoldInDb`) |

A request is an extra path, not a gate: activation never requires one. `closeOpenReviewRequest` lives in `src/mocks/api/review-request-lifecycle.ts`, which imports no other handler, so `vehicles.ts` and `vehicle-detail.ts` can both use it without an import cycle.

### 5.7 Inventory history (IMPLEMENTED)

- Type `InventoryHistoryRecord` (`src/types/domain.ts`): `added_to_stock {dealershipId, priceEur}` | `price_changed {fromEur, toEur}` | `status_changed {from, to}`.
- Seeded for every car; 40% of cars older than 45 days get a price cut.
- **Append-only.** Every status change appends a record in the same handler call.
- Shown newest first in `InventoryHistoryCard`.
- Used analytically: the sale date (`getSoldAtByVehicle`).

### 5.8 Campaign history (IMPLEMENTED)

- `CampaignHistoryRecord.type`: `activation_requested | activated | activation_failed | cancelled | stopped | budget_changed | upgraded`, with optional `note`, `fromEur`, `toEur` and `replacedByCampaignId`.
- Model: **current-state entities + append-only history, not event sourcing.** Entities are read directly, history is never replayed, and records are never edited.
- Shown:
  - on the vehicle page (`CampaignStatusCard`, per vehicle);
  - in the Campaigns Details drawer as a timeline (`CampaignDetailSheet`, per campaign; the dot turns red for failures).
- Used by spend (`budget_changed`) and audit (who did what, as text in `note`).

### 5.9 Campaign performance and enquiry funnel (IMPLEMENTED with sample data; `src/lib/rules/funnel.ts`, `src/mocks/api/performance.ts`)

- `calculateCampaignSpendEur(dailyCost, daysActive, activatedAt, budgetChanges, minimumOneDay)`:
  - Billable days = `daysActive`, with a minimum of 1 unless upgraded.
  - With budget changes, each day is charged at the budget in effect that calendar day.
- `computeCampaignFunnel`:
  - Impressions and clicks come from the seeded `campaignFunnels` record.
  - Enquiries count only if the `campaignId`, `vehicleId` **and** `dealershipId` all match.
  - A converted enquiry counts as an attributed sale only if the vehicle is sold, and **only once per vehicle** (`attributedVehicleIds`).
  - Failed or never-activated campaigns produce zero activity.
- `finalizeFunnelMetrics`: CTR, click → enquiry rate, resolved-enquiry conversion, cost per enquiry, cost per attributed sale. A zero denominator gives `null`, never `Infinity` or `NaN` (tested).
- `buildPerformanceOverview(db, now, role)`:
  - Summary, `byDealership`, `byChannel`.
  - **Sale-rate denominator** = active + (cancelled or stopped **that actually activated**). `upgraded` campaigns are excluded, because the vehicle continues in the successor, but their spend counts.
  - Average days to sale comes from `stopped` campaigns on sold cars.
- Seed figures: 27 campaigns, 20 active, 4 completed, 2 sold after activation, **8.3% (2/24)**, average 9 days, spend €20,400, 41 enquiries.
- **Channel data:** campaigns created during a session have **no funnel record** (reach is seeded sample data). Nothing is invented: `hasChannelData` is `false`, Insights shows a note with how many such campaigns there are, and the Details drawer shows "No channel data yet" for enquiries. Their spend is counted.

---

## 6. Role-based access control

### 6.1 Roles (proposed demo roles, not from the PDF)

| Role | Purpose | Dealership scope |
|---|---|---|
| Dealer Admin | Group oversight; can do everything | All (`null`) |
| Sales Manager | Stock health; reject or defer | **HSR Layout only** (`SALES_MANAGER_ASSIGNED_DEALERSHIPS = ["hsr"]`) |
| Marketing Manager | Campaign execution | All (`null`) |

### 6.2 Permission matrix (`ROLE_PERMISSIONS`, `src/lib/rules/permissions.ts`)

| Capability | Dealer Admin | Sales Manager | Marketing Manager |
|---|:-:|:-:|:-:|
| Activate campaign (incl. urgent tier) | ✓ | ✗ | ✓ |
| Retry / cancel campaign | ✓ | ✗ | ✓ |
| Edit budget / upgrade (needs both rows above) | ✓ | ✗ | ✓ |
| Reject / defer recommendation | ✓ | ✓ | ✗ |
| Request marketing review / withdraw | ✓ | ✓ | ✗ |
| Decline a review request (approve = activate) | ✓ | ✗ | ✓ |
| Change demo vehicle status (reserved / sold) | ✓ | ✓ | ✗ |
| Module: Dashboard, Stock, Insights | ✓ | ✓ | ✓ |
| Module: Campaigns | ✓ | ✗ | ✓ |
| Stock views (all / at-risk / ready) | all, default **all** | all, default **at-risk** | all, default **ready** |

### 6.3 Route-level protection (UX layer, IMPLEMENTED)

- `canAccessRoute(role, pathname)`:
  - `/inventory/*` is always allowed (the API enforces scope).
  - Otherwise `MODULE_ACCESS` decides.
- `RouteGuard` (`components/layout/route-guard.tsx`): when the route isn't allowed, it renders "Redirecting to Dashboard…" and calls `router.replace("/dashboard")` in an effect.
- `getVisibleNavItems(role)` hides links using the **same table**.
- This is **client-side only**: there is no `middleware`/`proxy`. That is fine here, because the role is client state. In production, protection would be server-side.

### 6.4 Resource-level and API-level checks (authoritative, IMPLEMENTED)

Every mock handler re-checks; the UI checks are for UX only.

| Check | Where |
|---|---|
| Module access | `queryVehiclesInDb` (`/inventory`), `queryCampaignsInDb` (`/campaigns`) → 403 |
| View access | `canUseStockView` in `queryVehiclesInDb` |
| Dealership scope | Every handler, via `isDealershipInScope`: list filters (scoped dealership facets), detail (403 for another dealership's vehicle), decision, retry, cancel, upgrade, budget, demo status, campaign detail, performance detail |
| Action permission | `evaluateRecommendationDecision` (activate, reject, defer), `canRetryOrCancelCampaign` (retry, cancel), `getActiveManageableCampaign` (upgrade, budget), `ROLE_PERMISSIONS.manageDemoVehicleStatus` |

Tested in:
- `scope.test.ts`: Sales Manager restricted to HSR across Dashboard, Inventory, Campaigns, Performance and every Stock view; 403 on Whitefield `veh-071`.
- `permissions.test.ts`, `vehicle-detail.test.ts`, `campaign-changes.test.ts`.

`getCampaignDetailInDb` checks `/campaigns` module access (403 for the Sales Manager) as well as scope. Tested in `campaigns.test.ts`.

### 6.5 Role switching

1. `RoleSwitcher` (a labelled `<select>` in the header) calls `setRole`. If the new role can't access the current path, it also calls `router.replace("/dashboard")`.
2. Because the role is in every query key, new queries are fetched and **old-role data is never shown**. `placeholderData` deliberately refuses to carry data across roles.
3. Pages react:
   - URL filters for an out-of-scope dealership are dropped (an effect in `InventoryPage` / `CampaignsPage`).
   - Mutation errors are cleared.
   - The Campaigns drawer closes (state adjusted during render: `drawerRole`).
   - `DealerScope` in the header says "1 assigned dealership" for the Sales Manager.
4. The role lives in React state: **a page reload resets it to Dealer Admin** (and resets the mock DB).

### 6.6 Query-cache isolation

Role-in-key plus role-aware `placeholderData` (§4.3). The cache is **not** cleared on switch, so switching back is instant from cache and still correct. In production, with real users, you would `queryClient.clear()` on logout (**PROPOSED**).

---

## 7. API and mock database architecture

### 7.1 Where data lives and how it's initialised

- `src/mocks/db.ts`:
  - `let db: MockDb | undefined`.
  - `getDb()` lazily calls `createSeed(new Date())` once per browser session (module singleton).
  - `resetDb(now)` exists for tests.
- `MockDb = SeedData`: `dealerships`, `vehicles`, `recommendations`, `campaigns`, `inventoryHistory`, `campaignHistory`, `campaignFunnels`, `enquiries`, `processedIdempotencyKeys`.

### 7.2 Seeding (`src/mocks/seed/create-seed.ts`)

- **Deterministic PRNG** (mulberry32, `RNG_SEED = 20261129`). The same date gives the same data (tested).
- 150 vehicles:
  - Round-robin dealership schedule to reach 58 / 52 / 40.
  - The catalogue (`catalogue.ts`) supplies make, model, category and a price band.
  - `BOUNDARY_DAYS = [59, 60, 89, 90, 119, 120]` on the first six vehicles, so the thresholds are visible in the demo.
  - Day bands weighted 58% / 22% / 17% / 3% (few 120+ cars).
  - About 7% reserved.
- History: `added_to_stock` for all; price cuts; `status_changed` for reserved.
- Recommendations for 60+ cars. About 45% of brief-priced recommendations get an active campaign; at most 3 fail.
- Deterministic examples:
  - 2 cancelled campaigns (recommendation back to pending, decision cleared).
  - 2 **upgrade-ready** campaigns (`veh-040` Social→TikTok, `veh-011` TikTok→escalated).
  - 2 **historical sold** cars outside the 150, with `stopped` campaigns and converted enquiries.
- Funnel: impressions, clicks and enquiries generated per campaign in strong / average / weak tiers (sample data).

### 7.3 How handlers work

Each resource has **pure `*InDb(db, input, now)` functions**: easy to unit-test with a fixed `now` and a fresh seed. Thin async wrappers add latency and clone the result.

```ts
// src/lib/mock-api.ts
export class MockApiError extends Error { constructor(message, public readonly status = 500) }
export function delay(ms = 400)
export async function mockResponse<T>(data: T, latencyMs = 400) { await delay(latencyMs); return structuredClone(data); }
```

- Queries: `return mockResponse(queryVehiclesInDb(getDb(), params, new Date()))`.
- Mutations: `await delay(); return structuredClone(decideRecommendationInDb(getDb(), input, new Date()))`. The mutation runs **after** the delay, like a server.
- `structuredClone` means the UI can never mutate the "database" by accident.

### 7.4 Important API functions

| HTTP shape (proposed contract) | Handler | File |
|---|---|---|
| `GET /api/dashboard/overview` | `getDashboardOverview(role)` → `buildDashboardOverview` | `src/mocks/api/dashboard.ts` |
| `GET /api/vehicles?…` | `getVehicles(params)` → `queryVehiclesInDb` | `src/mocks/api/vehicles.ts` |
| (internal) mark sold | `markVehicleSoldInDb` | `src/mocks/api/vehicles.ts` |
| `GET /api/vehicles/{id}` (includes histories) | `getVehicleDetail(id, role)` → `getVehicleDetailInDb` | `src/mocks/api/vehicle-detail.ts` |
| `POST /api/recommendations/{id}/decision` | `decideRecommendation` → `decideRecommendationInDb` | same |
| `POST /api/campaigns/{id}/retry` | `retryCampaign` → `retryCampaignInDb` | same |
| `POST /api/campaigns/{id}/cancel` | `cancelCampaign` → `cancelCampaignInDb` | same |
| `PATCH /api/campaigns/{id}/budget` | `updateCampaignBudget` → `updateCampaignBudgetInDb` | same |
| `POST /api/campaigns/{id}/upgrade` | `upgradeCampaign` → `upgradeCampaignInDb` | same |
| `POST /api/vehicles/{id}/review-requests` | `requestMarketingReview` → `requestMarketingReviewInDb` | same |
| `POST /api/review-requests/{id}/decline` | `declineReviewRequest` → `declineReviewRequestInDb` | same |
| `POST /api/review-requests/{id}/withdraw` | `withdrawReviewRequest` → `withdrawReviewRequestInDb` | same |
| (demo) `PATCH /api/vehicles/{id}/status` | `updateDemoVehicleStatus` → `updateDemoVehicleStatusInDb` | same |
| `GET /api/campaigns?…` | `getCampaigns` → `queryCampaignsInDb` | `src/mocks/api/campaigns.ts` |
| `GET /api/campaigns/{id}` (+ history + outcome) | `getCampaignDetail` → `getCampaignDetailInDb` | same |
| `GET /api/performance/campaigns` | `getPerformanceOverview(role)` → `buildPerformanceOverview` | `src/mocks/api/performance.ts` |

### 7.5 Simulated latency and failures

- **Latency:** a fixed 400 ms on every call (`DEFAULT_LATENCY_MS`).
- **Failures:**
  - Deterministic business errors (400 / 403 / 404 / 409 / 422).
  - A user-triggered **503** for activation and retry (*Simulate channel activation failure* checkbox, `simulateFailure`).
  - **No random failures and no network timeouts** are simulated.

### 7.6 Persistence and reset

- Changes persist **in memory for the browser session only**.
- A full reload re-seeds the database and resets the role.
- Client-side navigation keeps the DB (module state).

### 7.7 Limitations vs a real backend

- No concurrency between users. No transactions or locks (a single JS thread hides races).
- The idempotency key list grows forever, with no TTL.
- No authentication: the role is trusted from the client.
- History records are not validated server-side for immutability beyond convention.
- Every list request recomputes enrichment over the whole dataset, O(n) per request (fine at 150).
- Over-fetching: `PerformanceOverview.campaigns` (every per-campaign item) is returned but not rendered by Insights.
- Time is `new Date()` on the client, so days in stock depend on the user's clock and timezone.

---

## 8. Performance and scalability

### 8.1 Implemented

| Technique | Where |
|---|---|
| Server-side filter, sort and paginate; the client renders ≤ 50 rows | `queryVehiclesInDb`, `queryCampaignsInDb` |
| Debounced search (250 ms) using `router.replace` (no history spam) | `InventoryPage`, `CampaignsPage` |
| Query cache: `staleTime` 60 s, keyed per params and role; `placeholderData` keeps the previous page | `query-client.ts`, hooks |
| Small aggregate payloads for the Dashboard and Insights (computed in the "backend") | `buildDashboardOverview`, `buildPerformanceOverview` |
| Route-level code splitting (App Router default) and Suspense skeletons | `src/app/**` |
| `useMemo` for URL parsing (the parsed params object is stable, so query keys are stable) | `InventoryPage`, `CampaignsPage` |
| Precomputed lookup maps (`recByVehicle`, `campaignsByVehicle`) instead of nested finds | `queryVehiclesInDb` |
| Tabular numbers, no layout shift from fonts (`next/font`) | `globals.css`, `layout.tsx` |

`React.memo` / `useCallback` are barely used (4 `useMemo`/`useCallback` occurrences outside `ui/`). That's intentional at this size; rendering 50 rows doesn't need memoisation.

### 8.2 At 150, 1,500 and 15,000 vehicles

| Scale | Behaviour today | What changes |
|---|---|---|
| **150** | Instant. Enrichment over 152 records per request in the browser | Nothing |
| **1,500** | Still fine: the client renders 10–50 rows; the mock's O(n) enrichment is ~1.5k objects per request | Nothing for the UI. A real API would index `dealershipId`, `status` and `dateAdded` |
| **15,000** | The UI is unchanged (it never holds more than one page). The **mock** would slow down (it enriches all 15k on every keystroke after debounce) | **PROPOSED:** real DB queries with indexes; compute days in stock in SQL (`current_date - date_added`) and the band via a CASE expression or a generated column; keyset (cursor) pagination for deep pages; precomputed aggregates or materialised views for the Dashboard; server-side search (Postgres trigram or full-text search) |

Virtualisation is **not** used and isn't needed: the maximum page size is 50. It would matter only for an "infinite scroll" or "export all" design (**PROPOSED** if one is ever added).

### 8.3 Accessibility (IMPLEMENTED, not audited)

- Skip link "Skip to content" → `#main-content` (`app-shell.tsx`).
- Semantic landmarks (`aside`, `nav aria-label="Main"`, `header`, `main`). `aria-current="page"` on nav links.
- Sortable headers are `<button>`s inside `<th aria-sort=…>`. Stock view tabs use `aria-pressed`.
- Every form control is labelled:
  - The role switcher, filters and budget inputs.
  - The urgent reason uses `aria-describedby` help text and `aria-invalid`.
  - The tier picker is a `fieldset`/`legend` with radio inputs.
- Live regions:
  - `role="status"` for loading, "Updating…" and read-only notices.
  - `role="alert"` for errors.
- Decorative icons use `aria-hidden`. "—" cells carry screen-reader text ("No action: vehicle sold").
- Dialogs (Base UI): focus trap, Esc to close, focus returns to the trigger (verified in the browser for the Details drawer).
- Selection is never shown by colour alone: rows get a grey band plus a leading bar.
- The mobile bottom nav uses `motion-reduce:transition-none`.
- **Not done:** an automated axe run, screen-reader testing, a measured WCAG 2.2 AA contrast audit (a target, not verified).

### 8.4 Responsive design (IMPLEMENTED)

- Sidebar at `md` and above; below that, a header plus a **bottom nav** (hides on scroll down, shows on scroll up) themed like the sidebar.
- Tables at `xl` and above; **card lists below `xl`** for Stock, Campaigns and the Dashboard dealership breakdown. Filters collapse behind a toggle on phones.
- 16 px gutters; no horizontal page scroll (verified at 375 px for Campaigns).

### 8.5 Potential production bottlenecks

1. Full-dataset enrichment per request (the mock), which must move into a real query.
2. `invalidateAfterCampaignOrVehicleChange` refetches **five** modules after every mutation. That's fine now; with heavy pages, invalidate selectively, or use `refetchType: "active"` (TanStack's default only refetches active queries, so inactive ones refetch only when next used).
3. Insights computes every campaign's funnel on each request. Pre-aggregate in production.
4. Retries are tuned for 4xx vs 5xx, but there's no request timeout or circuit breaker (mock calls can't hang).
5. Client clock and timezone for day counts. In production the server's date should be authoritative.

---

## 9. Testing

### 9.1 Framework and configuration

- **Vitest 5** (`vitest.config.ts`): `environment: "node"`, `include: ["src/**/*.test.ts"]`, `@` alias.
- **Only `.ts` tests.** There are no component (`.tsx`) tests and no DOM environment.

### 9.2 Inventory: 164 tests in 21 files, all passing

| File | Tests | Kind | What it proves |
|---|--:|---|---|
| `src/lib/rules/ageing.test.ts` | 25 | Unit (rules) | Band boundaries 0/59/60/89/90/119/120/400; contiguous bands; calendar days (time of day, never negative); `requiresAttention` matrix; campaign duration across midnight; `requiresEnteredBudget` / `isValidDailyBudget` |
| `src/lib/rules/recommendation.test.ts` | 14 | Unit | `explainVehicleFlag` at boundaries; lifecycle kinds; eligibility (reserved, sold, permissions, duplicate, deferred allowed, failed-activation block); band alignment; `getUpgradeTarget`; `getRetryBandChange` / `retryRequiresBudget` |
| `src/lib/rules/campaign-tiers.test.ts` | 3 | Unit | Selectable and upgrade tiers; reason required above the recommendation; budget defaults, overrides and escalated rule |
| `src/lib/rules/funnel.test.ts` | 6 | Unit | Rates with zero denominators → `null`; attribution integrity (no duplicates, no unattributed sales); per-day budget spend; no minimum day for upgraded |
| `src/lib/rules/older-model.test.ts` | 3 | Unit | ≥ 5 years, < 5 years, invalid/future → unknown |
| `src/lib/rules/permissions.test.ts` | 9 | **Permission** | Per-role actions, Sales Manager scope, `canAccessRoute` matrix, Stock views per role |
| `src/lib/query-keys.test.ts` | 2 | Unit | Invalidation covers every module (with `except`); **role-isolated keys** |
| `src/lib/query-client.test.ts` | 2 | Unit | No retries for 400–499; transient failures retried at most twice |
| `src/lib/format.test.ts` | 2 | Unit | `describeDealershipScope` wording |
| `src/features/inventory/utils/search-params.test.ts` | 8 | Unit | Parsing, fallbacks, role default view, clean serialisation, hidden filters dropped |
| `src/features/inventory/utils/row-display.test.ts` | 9 | Unit | One status per row; next action for sold, reserved, upgrade, 120+, running and failed campaigns (incl. custom budget label) |
| `src/features/campaigns/utils/search-params.test.ts` | 3 | Unit | Campaign URL parsing and serialisation |
| `src/mocks/api/vehicles.test.ts` | 12 | **Integration** (rules + mock DB) | Server-side filter, sort and paginate over the full dataset; page clamping; sold days frozen; Stock views; `canActivate` parity; activate → fail → retry → cancel from the Ready view; 403 out of scope |
| `src/mocks/api/vehicle-detail.test.ts` | 14 | Integration, **error handling** | 404; activation + history + duplicate prevention (**idempotency keys `key-1` / `key-2`**); reject/defer; 403/409; persisted 503 + retry + cancel (decision cleared); 120+ budget 400s; brief rate vs override; current-band type and cost; rejected can't be retried or deferred; selling closes the failed activation; retry re-bands (incl. 120+ budget) |
| `src/mocks/api/campaign-changes.test.ts` | 11 | Integration | Upgrade flows (band-driven, 120+ budget, 403, reserved 409); edit budget on any tier (400/409/403) and spend per day; **urgent tier** activation and upgrade (reason 400, never down 409); **upgrade idempotent replay**; Stock row `retryBlockedReason` |
| `src/mocks/api/campaigns.test.ts` | 5 | Integration | Summary counts and filters; detail + history + permission on retry/cancel; outcome for sold and failed; **detail refused without the Campaigns module (403)**; session campaigns flagged as having no channel data |
| `src/mocks/api/dashboard.test.ts` | 14 | Integration | Seed invariants (150, uneven, deterministic, history); totals consistency; attention exclusions; sold handling; no invented 120+ cost; reserved 120+ |
| `src/mocks/api/performance.test.ts` | 6 | Integration | Sale rate and average days to sale (before and after a sale); `null` with no campaigns; 404; exclusion rules; scoped funnel aggregation |
| `src/lib/rules/review-request.test.ts` | 5 | Unit + **permission** | Who may request / decline / withdraw; eligibility (59/60, reserved, sold, running, failed, rejected, duplicate); deferred allowed; reason lengths |
| `src/mocks/api/review-requests.test.ts` | 7 | Integration | Seeded requests; Ready ordering (high first); request validation (409/403/400, scope); approve by activation and by retry after a 503; decline keeps the rec pending; withdraw, reject and sale close it |
| `src/mocks/api/scope.test.ts` | 4 | **Permission (cross-module)** | Sales Manager → HSR only everywhere; 403s; other roles' scope; query-key isolation |

### 9.3 Coverage by category

| Category | Present? | Evidence |
|---|---|---|
| Unit (pure rules, utils) | **Yes** | 86 tests across 12 files under `src/lib` and `src/features/*/utils` |
| Business-logic boundaries | **Yes** | 59/60, 89/90, 119/120 in ageing, recommendation and row-display tests |
| Integration (handler + rules + seeded DB) | **Yes** (no UI) | 66 tests across 7 files in `src/mocks/api/*.test.ts` |
| Permission tests | **Yes** | `permissions.test.ts`, `scope.test.ts`, 403 cases in handler tests |
| Error handling (400/403/404/409/422/503) | **Yes** at the API level | handler tests use `statusOf()` or `toThrow` |
| Idempotency | **Yes** (in-memory) | Decision endpoint (`vehicle-detail.test.ts`, keys `key-1` / `key-2`) and upgrade replay (`campaign-changes.test.ts`, "upgrade idempotency") |
| Concurrency | **No** | Single-threaded mock; no race tests |
| Component tests (React Testing Library) | **No** | — |
| End-to-end (Playwright) | **No** | — |
| Accessibility (axe) | **No** | — |
| Visual regression | **No** | — |
| Hooks / cache invalidation in React | **No** | Only the key factory and the invalidation helper are unit-tested |

### 9.4 Not tested

- Every React component, including the RouteGuard redirect, the role switch UI and the drawer/dialog behaviour.
- `useCampaignSetup` form logic (validity, budget reset on tier change).
- URL ↔ UI synchronisation (debounce, Back/Forward).
- Responsive layouts and theming.
- `updateDemoVehicleStatusInDb` for `reserved` is covered only indirectly.

### 9.5 Verification commands

```bash
npm test               # vitest run → 164 passed (21 files)
npx tsc --noEmit       # type-check
npm run lint           # eslint (or: npx eslint src)
npm run build          # production build (also type-checks; fails if useSearchParams lacks Suspense)
npm run dev            # http://localhost:3000 for manual checks
```

All four checks (`test`, `tsc`, `eslint src`, `build`) pass after the fix pass.

---

## 10. Important technical decisions and trade-offs

| # | Decision | Why | Alternatives | Trade-off accepted | In production |
|---|---|---|---|---|---|
| 1 | **Mock backend inside the app** (`src/mocks`), with pure `*InDb` functions | The brief doesn't require a backend; pure functions make the "server" unit-testable with a fixed `now` | MSW; JSON Server; Next Route Handlers | No real HTTP, so status codes are thrown errors, not responses | Replace `services/*` bodies with `fetch`; the handlers become backend code |
| 2 | **Service layer as the single swap point** | Components and hooks never know where data comes from | Calling mocks from hooks | One more file per feature | Services call `fetch` + zod validation |
| 3 | **TanStack Query for all server state** | Caching, status flags, invalidation, dedupe | SWR, RTK Query, `useEffect` | Library learning curve | Same, plus server prefetch / `HydrationBoundary` |
| 4 | **Role in every query key** | Cache isolation is enforced by construction | Clearing the cache on role change | More cache entries | Key by user/tenant; `clear()` on logout |
| 5 | **URL as the source of truth for list state** | Shareable, bookmarkable, Back/Forward, refresh-safe | `useState`; a global store | Parsing and validation code (`search-params.ts`) | Same |
| 6 | **Server-side search, sort and paginate** even with 150 rows | Scales to 15k unchanged; one code path | Client-side filtering | A request per change (debounced) | DB indexes, cursor pagination |
| 7 | **No optimistic updates; invalidate all modules on settle** | Money-spending actions must reflect the authoritative state; a 503 still persists state | Optimistic with rollback | Slightly slower feedback (400 ms) | Keep for campaigns; optimistic only for low-risk edits |
| 8 | **Pure rules shared by UI and API** (`evaluateRecommendationDecision`, `getRetryBlockReason`, `validateTierChoice`) | UI disabled state and API behaviour can't drift; one test suite | Duplicate checks | The UI imports the "backend" rules | Share via a package, or return `canX` flags from the API (as `canActivate`, `retryBlockedReason` already do) |
| 9 | **Current-state entities + append-only history (not event sourcing)** | Simple reads, full audit | Event sourcing (rebuild state from events) | History may disagree with state if a handler forgets to append (convention, not enforced) | Write both in one DB transaction; DB constraints |
| 10 | **Days in stock derived, never stored** | Can't go stale; the sale date comes from history | A stored counter | Computed per request | Compute in SQL / a generated column |
| 11 | **Ageing rules in one config module** (`AGEING_RULES`) | The brief calls them illustrative | Hard-coded in components | — | Served by the API / an admin config |
| 12 | **Don't invent the 120+ cost**: entered budget instead; escalated = Social + TikTok bundle | Honour the brief's "not specified" | Make up a price | A user must type a budget | Product decides the real offering and pricing |
| 13 | **Brief rates as editable defaults; urgent tier with a mandatory reason** | Business flexibility with an audit trail | Fixed prices; free choice | More form complexity | Approval workflow / spend caps (PROPOSED) |
| 14 | **Upgrade = two linked campaign records** (`upgraded` + successor) | Spend and outcome per channel stay separable | Mutate one campaign in place | More rows in the list | Same |
| 15 | **Stock views instead of separate Risks/Promote pages** (307 redirects kept) | One list, one code path, role-based default view | Three pages | View-specific filter rules | Same |
| 16 | **Idempotency key + server duplicate checks** | Double clicks and retries must not create two campaigns | Button disabling only | A key store in the DB | A unique constraint "one active campaign per vehicle" + key TTL |
| 17 | **Client-side RouteGuard only** | The role is client state in the demo | Next middleware/proxy | Not real security (the API enforces it) | Server auth (session / JWT claims) + middleware + API checks |
| 18 | **shadcn/ui on Base UI** | Owned code; accessible dialogs | MUI, Chakra | You maintain the primitives | Same |
| 19 | **Monochrome theme with colour only for status** | Status colour always carries meaning; clear selection states | Brand-coloured UI | Less "branded" | Design-system tokens |
| 20 | **Vitest on rules and the mock API, no UI tests yet** | Highest risk is business logic; fast feedback | RTL / Playwright first | UI regressions are caught only by manual checks | Add Playwright for the key journey, RTL for forms, axe in CI |
| 21 | **`cacheComponents` + `redirect` in `next.config.ts`** | `redirect()` in pages conflicted in development | Page-level redirects | Redirects live away from the routes | Same |

---

## 11. Known limitations and unfinished work

### 11.1 Known bugs: found and fixed

A code review found these six. All are fixed, and each fix has a test unless noted.

| # | Issue (before) | Fix | Test |
|---|---|---|---|
| B1 | Upgrade idempotency was checked after the "active" guard, so a replay got 409; the UI made a new key per click | The key is checked first (a replay still enforces permission and scope via `getActiveManageableCampaign(..., { requireActive: false })`); the page holds one key per attempt in `upgradeKeyRef` | `campaign-changes.test.ts` "upgrade idempotency" |
| B2 | Query errors (incl. 403/404) were retried 3× before showing | `shouldRetryQuery` in `query-client.ts`: no retries for 400–499, at most 2 for transient errors | `query-client.test.ts` |
| B3 | `getCampaignDetailInDb` didn't check `/campaigns` module access | Module check added (403) | `campaigns.test.ts` |
| B4 | Campaigns started in-session silently showed 0 impressions and clicks | `hasChannelData` flag; Insights note with the count; drawer shows "No channel data yet". No reach data is invented | `campaigns.test.ts` |
| B5 | Stock-row Retry didn't know when the API would refuse | `VehicleListItem.retryBlockedReason` (same `getRetryBlockReason`); the button is disabled with the reason as its tooltip | `campaign-changes.test.ts` |
| B6 | Docs claimed "multiple recommendations" per vehicle; code uses one | Docs corrected (`CLAUDE.md`): one recommendation per vehicle, many campaigns. No code change needed | n/a |

### 11.2 Incomplete or partial functionality

- No `error.tsx` / `loading.tsx` / `not-found.tsx` route boundaries. An unexpected render error has no route-level boundary (PARTIAL).
- The dark theme tokens exist (`.dark`), but there is **no toggle** and nothing sets the class (PARTIAL).
- The Older Model API filter has no UI (by design, PARTIAL).
- No planned campaign duration, total budget or spend cap (the brief doesn't specify them).
- **Reserving a car doesn't stop its running campaign** (an assumption also listed in the prep doc). Only new activation, retry and upgrade are blocked while reserved. Needs business confirmation.
- The observed sale rate includes still-running campaigns in its denominator, so it's understated. It's labelled "observed" with the denominator shown.
- No bulk actions, export, notifications or real-time updates.
- `ModulePlaceholder` component is unused.

### 11.3 Mock-only behaviour

- The in-memory DB resets on reload; the role resets to Dealer Admin on reload.
- Latency is a fixed 400 ms; failures are a user toggle (no random or network failures).
- Funnel, enquiries and outcomes are sample data, not causal attribution.
- "Today" is the browser clock.

### 11.4 Technical debt

- No Prettier config. Formatting is inconsistent: some files are wrapped at 80 columns, others at about 100.
- `shadcn` (the CLI) is listed under `dependencies` rather than `devDependencies`.
- `PerformanceOverview.campaigns` is sent but unused by the Insights UI (over-fetch).
- History "immutability" is a convention, not enforced.
- `HISTORY_LABEL` maps are duplicated in `campaign-status-card.tsx` and `campaign-detail-sheet.tsx`; a third copy of the campaign badge map lives in `campaign-status-card.tsx`.

### 11.5 Missing production capabilities (PROPOSED)

Real authentication and authorisation; real backend and DB; HTTP error contracts and zod validation; server prefetch / streaming; observability (logging, Sentry, Web Vitals); feature flags; i18n and currency handling; audit trail with user identity (today it's the role name in the note); rate limiting; CI pipeline; E2E, component and a11y tests.

### 11.6 Documentation vs implementation inconsistencies

All the mismatches found in the first version of this document have been corrected:
- **README and prep doc test counts:** were 131 / 17 files; now 152 tests in 19 files.
- **`PROJECT_CONTEXT.md` §1.4** ("cannot edit pricing"): marked as superseded by the editable-budget decision.
- **`PROJECT_CONTEXT.md` §1.5** (120+ pricing out of scope): clarified as "implemented without inventing a price".
- **`PROJECT_CONTEXT.md` §5.1 endpoints:** marked as the original proposal, with a note on what was built.
- **`CLAUDE.md`:** "multiple recommendations" is now one recommendation per vehicle.
- **Service comments** for budget and upgrade: updated.
- **Prep doc:** the stale "action fixed at creation" row is updated, the retry and idempotency rows reflect the fixes, and a new section covers the urgent tier, editable budgets and the escalated bundle.

One thing worth saying in the interview: `PROJECT_CONTEXT.md` §1.5 still lists five modules including "Sales Health". That's how the design started; it later became the Stock *At risk* view plus the Sales Health card on the vehicle page.

---

## 12. Interview preparation material

### 12.1 Three-minute introduction (script)

> "Carsite Mitra is my answer to TheCarSite's *120-Day Vehicle Sales Accelerator* case study. The problem is ageing stock: every day a car sits unsold costs the dealer money. The brief asks five questions, from 'what do I have' to 'is the marketing action working?'.
>
> It's a Next.js 16 App Router app in React 19 and strict TypeScript. The brief says no backend is needed, so I built a **mock backend inside the app**. Pure functions over an in-memory, deterministically seeded database do validation, permissions, filtering, paging and mutations, and every mutation appends to an audit history. Services are the one seam I'd swap for `fetch`.
>
> There are five areas. The **Dashboard** shows stock health. **Stock** is one server-paged list with three role-aware views: all, at-risk and ready-to-promote. The **vehicle page** explains why a car is flagged and lets you activate, defer or reject the recommended campaign, including choosing a higher tier for urgent cases with a reason. **Campaigns** shows the lifecycle (retry, cancel, upgrade, budgets) with a details drawer. **Insights** shows aggregates like spend and observed sale rate, clearly labelled as sample, non-causal data.
>
> Architecturally: TanStack Query owns server state, the URL owns list state, and a tiny context holds the demo role. The role is part of every query key, so caches can't leak between roles. Business rules (ageing bands, eligibility, tier choice, retry rules) are pure functions shared by the UI and the mock API, so a disabled button and a 409 always agree. They're covered by 164 Vitest tests, including boundary days 59/60, 89/90 and 119/120 and cross-module permission tests.
>
> Where the brief was silent, for example the 120+ cost, I didn't invent numbers. The person activating enters a budget, and every such assumption is documented. What's missing for production is real auth, a real API with indexes and cursor pagination, and UI-level tests: Playwright and axe."

### 12.2 Twenty-minute case-study presentation outline

| Min | Section | Show |
|---|---|---|
| 0–2 | Problem and the five questions | §1.2 table |
| 2–4 | Requirements → modules map; what's assumed | §1.3, §1.4 (pick A4, A8, A9, A10) |
| 4–9 | **Live demo**: Dashboard → Stock (Ready view as Marketing Manager) → vehicle page: urgent TikTok with a reason and custom budget → simulate failure → Retry → Upgrade early → Campaigns drawer → mark sold → Insights | Browser |
| 9–12 | Architecture diagram, data flow, folder rules | §3.1, §3.6 |
| 12–14 | State: query keys with role, URL state, invalidation, no optimistic updates | §4.3, §4.5, §4.7 |
| 14–16 | Business rules and eligibility table; history model | §5.4, §5.8 |
| 16–17 | RBAC: UI vs API enforcement; scope tests | §6 |
| 17–18 | Scale: 150 → 15,000 | §8.2 |
| 18–19 | Testing: what's covered, what isn't | §9 |
| 19–20 | Trade-offs and next steps (honest limitations) | §10, §11 |

### 12.3 Module-by-module explanation (talk track)

- **Dashboard** (`features/dashboard`, `buildDashboardOverview`):
  - One aggregate request per role.
  - Totals count only in-stock cars.
  - Active campaigns count only on in-stock cars, so the totals stay consistent if a car is sold.
  - The attention queue holds the top 6 by days.
  - The dealership breakdown is a table at `xl` and cards below.
- **Stock** (`features/inventory`, `queryVehiclesInDb`):
  - Three views as one list (`isInStockView`).
  - One row status and next action (`row-display.ts`).
  - Row actions only in Ready, and only for roles that can act.
  - `canActivate` computed by the same rule as the API.
  - 120+ rows send you to *Review* (a budget is needed).
- **Vehicle page** (`features/vehicle-detail`):
  - Overview, why-flagged and Older Model signal.
  - Recommended intervention with `CampaignSetupFields` (tier, budget, reason, extra intervention).
  - Campaign status card: edit budget, upgrade (band-driven or early), retry with budget, cancel with confirmation.
  - Inventory history. Demo status controls (reserved/sold).
- **Campaigns** (`features/campaigns`, `queryCampaignsInDb`):
  - Lifecycle list with summary (active / failed / ended), filters, sort and pagination.
  - Retry is disabled with a reason; *Review retry* when a budget is needed.
  - Details drawer: outcome and timeline.
  - Dealer Admin and Marketing Manager only.
- **Insights** (`features/performance`, `buildPerformanceOverview`):
  - Aggregates by dealership and channel: spend to date, sale rate with an explicit denominator, average days to sale, funnel rates with null-safe maths.
  - Per-campaign outcome is only in the drawer.

### 12.4 Thirty technical questions (with grounded answers)

1. **How do you prevent one role seeing another's cached data?**
   - The role is in every query key: `inventoryKeys.list(params)` with `params.role`, `vehicleDetailKeys.detail(id, role)`.
   - `placeholderData` only reuses previous data if `prevParams.role === params.role`.
   - Tested in `query-keys.test.ts` and `scope.test.ts`.
2. **Why is filtering done "server-side" when all the data is in the browser?**
   - It matches the production contract and scales to 15k without changing the UI.
   - The client never holds more than one page. `queryVehiclesInDb` filters, sorts (stable tiebreak) and clamps the page.
3. **Walk me through what happens when I click Activate in Stock.**
   1. `useStockActions().activate` resets the other mutations' errors.
   2. `decideRecommendation({…, idempotencyKey: randomUUID()})` → service → `decideRecommendationInDb`: scope, idempotency, eligibility, `planActivation`, then campaign + history.
   3. `onSettled` → `invalidateAfterCampaignOrVehicleChange` refetches all five modules.
4. **Why invalidate on error too?**
   A simulated 503 persists an `activation_failed` campaign, and a 409 means our view was stale. Either way the authoritative state changed or differs.
5. **How is double activation prevented?**
   Three layers:
   - Pending-disabled buttons.
   - A per-attempt idempotency key (`activationKeyRef`, cleared on settle) checked against `processedIdempotencyKeys`.
   - Server rules: 409 if active, or if a failed activation is pending.
6. **How are days in stock calculated, and why not stored?**
   - `getDaysInStock` diffs the UTC-midnight values of local dates, so time of day doesn't matter.
   - Sold cars stop at the sale date, read from inventory history.
   - Storing it would go stale daily.
7. **What does "requiring attention" mean exactly?**
   `requiresAttention`: available, ≥ 60 days, no active campaign, not rejected or deferred. It's a subset of the Ready view (which also includes promoting cars).
8. **What happens when a car is sold during a campaign?**
   `markVehicleSoldInDb`:
   - The car becomes `sold` with an inventory history record.
   - Active campaigns become `stopped`, with history.
   - A failed activation becomes `cancelled`.
   - Days freeze; it drops out of the views; Insights counts it as sold after activation.
9. **How do you handle reserved vehicles?**
   - Kept in stock and in the ageing metrics.
   - Excluded from attention and the Ready view.
   - Activation, retry and upgrade return 409. The UI disables them and shows the reason.
10. **How does URL state work?**
    - `parseInventorySearchParams(searchParams, role)` validates against allow-lists, picks the role's default view and drops filters the view can't show.
    - `buildInventorySearchParams` writes only non-defaults.
    - Updates use `router.replace(..., { scroll: false })`.
11. **How is search debounced, and why `replace` not `push`?**
    - A 250 ms `setTimeout` in an effect with cleanup.
    - `replace`, so typing doesn't create history entries.
    - The draft text is re-synced from the URL during render (Back/Forward) via `prevUrlSearch`.
12. **Why `useSearchParams` inside `Suspense`?**
    Next requires a Suspense boundary for client components reading search params during prerender. The build fails otherwise. The route pages provide skeleton fallbacks.
13. **Why are route `params` awaited?**
    In Next 16, `params` and `searchParams` are Promises. `inventory/[id]/page.tsx` awaits them in an async child under Suspense.
14. **How do you keep UI permissions consistent with the API?**
    - The same pure functions: `evaluateRecommendationDecision`, `getRetryBlockReason`, `validateTierChoice`.
    - The API also returns computed flags (`canActivate`, `retryBlockedReason`, `retryNeedsBudget`).
15. **Explain the recommendation-follows-band rule.**
    - `alignRecommendationWithBand`: pending or deferred recommendations always show today's band.
    - Decided ones keep their band.
    - Activation takes the type and cost from today's band (or a chosen higher tier).
16. **How does the urgent tier work?**
    - `getSelectableTiers(recommended)` offers the recommended tier and above.
    - `validateTierChoice` requires a reason of ≥ 5 characters above the recommendation and refuses lower tiers.
    - The reason is stored on `Campaign.urgentReason` and in the history note. The recommendation still reflects the band.
17. **How is spend calculated with budget changes?**
    - `calculateCampaignSpendEur` charges each billable day at the budget in effect that day, taken from `budget_changed` records.
    - Minimum one day, except for upgraded campaigns.
18. **What's in the upgrade flow?**
    - `upgradeCampaignInDb`: permission, scope, active and not reserved.
    - The target must be higher (and not below the band; a reason is needed above it).
    - The old campaign becomes `upgraded` with `replacedByCampaignId`; the new one becomes `active`.
    - The recommendation stays on the band.
19. **How does retry behave if the car aged meanwhile?**
    - `getRetryBandChange` moves the failed campaign up to today's band.
    - Into 120+, a budget is required. The vehicle page shows an inline budget form; the lists show *Review retry*.
20. **Why is a rejected recommendation final?**
    Otherwise Defer, then Activate would bypass the decline, and Retry could revive a failed activation. Both are blocked in `evaluateRecommendationDecision` / `getRetryBlockReason`.
21. **How are loading and error states structured?**
    - Every page branches: skeleton, forbidden (403), error (`QueryErrorState` with retry), empty (`EmptyState`, with copy for filtered vs nothing), data.
    - Background refetch shows "Updating…" in a polite live region.
22. **Why no optimistic updates?**
    They're expensive actions with server-side validation, and a 503 still mutates state. The vehicle page writes the mutation response with `setQueryData`, which is authoritative and immediate after 400 ms.
23. **How is the mock latency simulated, and why `structuredClone`?**
    `mockResponse` awaits 400 ms, then deep-clones, so consumers can't mutate DB objects and React sees fresh references.
24. **How is the seed deterministic?**
    Mulberry32 with a fixed seed, a fixed band distribution and boundary ages on the first six cars. Tested ("is deterministic for the same date").
25. **How do you test the backend logic without a server?**
    Each handler has an `*InDb(db, input, now)` twin. Tests create `createSeed(now)` with a fixed date and assert the results and thrown `MockApiError.status`.
26. **What accessibility work is in place?**
    - Skip link, landmarks, `aria-current`, `aria-sort`, `aria-pressed`.
    - Labelled controls, `aria-describedby` help, live regions.
    - Base UI dialogs (focus trap and return).
    - Non-colour selection indicators; reduced-motion on the bottom nav.
    - Not audited with axe yet.
27. **How does the responsive layout work?**
    - Sidebar at `md` and above, otherwise a bottom nav.
    - Tables at `xl` and above, otherwise card lists (Stock, Campaigns, dealership breakdown).
    - Filters collapse on phones.
28. **Why a side drawer for campaign details?**
    The previous card pushed the table down above the list. The Sheet keeps the list in place, highlights the row, traps focus and returns focus on close. It keeps the selected id while closing to avoid a content flash.
29. **How do you avoid stale error banners?**
    - Each action resets the other mutations' errors first.
    - Role switches clear errors (an effect calling `reset()`).
    - The Campaigns drawer closes on a role switch (state adjusted during render, because ESLint's `set-state-in-effect` rule forbids the effect version).
30. **What would you change to go to production first?**
    1. Real auth and server-side authorisation.
    2. A real API with zod-validated responses, HTTP error mapping (the 4xx-aware retry policy is already in place) and server prefetch.
    3. DB constraints (one active campaign per vehicle) and transactional history.
    4. Playwright + axe in CI.

### 12.5 Twenty architecture and trade-off questions

1. **Why App Router if almost everything is a client component?**
   The routing, layouts, Suspense boundaries, metadata and redirects are still valuable. With a real API you'd move data loading to server prefetch without changing feature components.
2. **Server Components: where would you use them more?**
   Prefetch the Dashboard and first Stock page on the server (`prefetchQuery` + `HydrationBoundary`), and render static explanations server-side.
3. **Why a service layer if it just forwards?**
   It's the contract seam. Swapping to `fetch` touches only `services/*`, and tests stay on the handlers.
4. **Why no global store?**
   Server state belongs in TanStack Query and list state in the URL. The only global client state is the role (context).
5. **Why put the role in the key instead of clearing the cache?**
   Correct by construction, and instant switch-back. Clearing would also work, but loses the cache.
6. **Where does business logic live, and why not in components?**
   `lib/rules` and `features/*/utils` as pure functions. Shared by UI and API, unit-testable, no React.
7. **Why isn't event sourcing used for history?**
   Read simplicity. State is read directly; history is for audit and analytics only. Event sourcing adds rebuild complexity the brief doesn't need.
8. **How would you guarantee history is written with every mutation in production?**
   Same transaction (or outbox pattern), DB-level append-only permissions, and integration tests.
9. **What's the cost of invalidating five modules after every mutation?**
   Up to five refetches, but only active queries refetch immediately. Acceptable at this scale; in production, invalidate selectively by entity id.
10. **Pagination: offset or cursor?**
    Offset now (simple, page numbers in the URL). Cursor (keyset) for 15k+ with deep pages or live inserts.
11. **How would you make Insights fast at scale?**
    Pre-aggregate (materialised views or a nightly job), plus incremental updates on campaign events. Never compute all funnels per request.
12. **Why compute `canActivate` on the server per row?**
    The UI shouldn't guess eligibility. One rule, evaluated where the data is.
13. **Why redirects in `next.config.ts` rather than pages?**
    They're 307s that keep old links working, and page-level `redirect()` conflicted with `cacheComponents` in development.
14. **Why copy shadcn components into the repo?**
    You own and theme them; Base UI provides the accessibility behaviour. The cost is maintenance.
15. **What's the testing strategy, and why that order?**
    Rules and handler integration first (highest risk, fastest). Next would be a Playwright happy path, RTL for the setup form, then axe.
16. **Is the client RouteGuard security?**
    No, it's UX. The handlers enforce module, scope and action permissions. Production needs server-side auth.
17. **Why is the 120+ intervention a "bundle"?**
    The brief gives no channel or cost. Defining it as the two known channels avoids inventing new ones; the budget is entered; the extra intervention is free text.
18. **Why editable budgets if the brief gives prices?**
    The brief calls them illustrative. Defaults keep the brief's values, and overrides are labelled "custom budget" and recorded in history.
19. **Why keep upgrades as two records?**
    Spend, outcome and audit per channel stay clean. The sale-rate denominator excludes upgraded campaigns to avoid double-counting the car.
20. **How would you handle time zones?**
    Today the browser's local date is used. In production the server's (dealership's) timezone is authoritative, and `daysInStock` is returned by the API.

### 12.6 Fifteen challenging follow-ups (with honest answers)

1. **"Is your upgrade idempotent?"**
   Yes, in memory. The key is checked before the "active" guard, so a replay returns the current state instead of a 409. The page holds one key per attempt in a ref. A review caught the original ordering bug (B1), and a test now covers it. In production the keys need a TTL and a DB constraint.
2. **"Do you retry 403s?"**
   No. `shouldRetryQuery` skips 400–499, so forbidden and not-found screens show at once; transient errors retry at most twice. It was TanStack's default (3×) until a review caught it (B2).
3. **"Can a Sales Manager fetch campaign details through the API?"**
   No. The detail handler checks `/campaigns` module access (403) as well as dealership scope. The module check was missing at first (B3), and a test now covers it.
4. **"How many recommendations can a vehicle have?"**
   One, kept on the current band while undecided. A vehicle can have many campaigns. The docs once said "multiple recommendations"; that's corrected (B6).
5. **"Is your sale rate causal?"**
   No. It's the observed share of campaigns whose car later sold, on sample data, and labelled as such. Causality needs control groups or A/B holdouts.
6. **"What happens if two users activate the same car at the same time?"**
   In the mock, the single thread serialises the calls; the second gets a 409. In production I'd add a unique partial index (one active campaign per vehicle) plus idempotency keys with a TTL.
7. **"Why is almost everything a client component in a Next app?"**
   Because the backend is in the browser. With a real API I'd move initial reads to the server; the hooks and keys stay.
8. **"How do you know it's accessible?"**
   It's built to the patterns (labels, roles, focus management) and checked manually. I haven't run axe or a screen reader; that's next.
9. **"Where do impressions come from for a campaign I just started?"**
   Nowhere, and the UI says so. Reach is seeded sample data, so a new campaign has `hasChannelData: false`. Insights notes how many campaigns lack data, and the drawer shows "No channel data yet". Spend still counts. In production a channel API feeds reach.
10. **"Why not virtualise the table?"**
    The maximum is 50 rows per page, from server paging. Virtualisation solves a problem we don't have and hurts a11y and find-in-page.
11. **"What if the role switches mid-mutation?"**
    The mutation completes under the old role (captured in its input). Invalidation refetches with the new role's keys; errors are cleared on the switch.
12. **"How do you stop the UI and API rules drifting?"**
    The same functions run in both. The API returns derived flags; the tests assert parity (`computes canActivate … with the same rule as the API`).
13. **"Why does a rejected recommendation block retry? Isn't that surprising?"**
    Reject means declined. Allowing a retry would launch a campaign the dealer refused. The button is disabled with the reason.
14. **"What's your biggest regret / technical debt?"**
    No UI tests, duplicated label maps, no Prettier config. The domain logic is solid and tested; the UI safety net is thin.
15. **"How long would a real backend swap take?"**
    The service layer is the only data seam. Endpoints map 1:1 to handlers (§7.4). The work is HTTP error mapping, auth, response validation and moving `*InDb` logic to the server.

### 12.7 Files to know line by line

| Priority | File | Why |
|---|---|---|
| ★★★ | `src/lib/rules/ageing.ts` | Bands, days in stock, attention, budget validity |
| ★★★ | `src/lib/rules/recommendation.ts` | Eligibility, band alignment, upgrade and retry rules |
| ★★★ | `src/lib/rules/campaign-tiers.ts` | Urgent tier and budget resolution |
| ★★★ | `src/lib/query-keys.ts` | Key factories, role isolation, invalidation |
| ★★★ | `src/mocks/api/vehicle-detail.ts` | Decision, retry, cancel, upgrade, budget, status (the "backend") |
| ★★★ | `src/features/inventory/components/inventory-page.tsx` | URL state, debounce, role effects, actions wiring, confirm dialog |
| ★★ | `src/mocks/api/vehicles.ts` | Server-side query, views, `canActivate`, sold transition |
| ★★ | `src/features/inventory/utils/search-params.ts` | Parse/serialise, hidden-filter rules |
| ★★ | `src/features/vehicle-detail/hooks/use-vehicle-detail.ts` | `setQueryData` + invalidate pattern |
| ★★ | `src/lib/rules/permissions.ts` | Matrix, scope, module access, views, route check |
| ★★ | `src/features/vehicle-detail/components/campaign-setup-fields.tsx` | Form-state hook with derived validity |
| ★★ | `src/lib/rules/funnel.ts` | Spend with budget changes, attribution, null-safe rates |
| ★ | `src/mocks/db.ts`, `src/mocks/seed/create-seed.ts` | Singleton, sale date, deterministic seed |
| ★ | `src/lib/query-client.ts`, `src/app/providers.tsx`, `src/lib/demo-role.tsx` | Client setup |
| ★ | `src/components/layout/route-guard.tsx`, `role-switcher.tsx` | Route protection and role switching |
| ★ | `src/features/campaigns/components/campaigns-page.tsx` + `campaign-detail-sheet.tsx` | Drawer state, render-time adjustment, confirm |
| ★ | `next.config.ts` | `cacheComponents`, redirects |

---

*Generated from the code on `main`, 30 Nov 2026. Re-run `npm test` and re-check the figures in the header before the interview; days in stock move with the calendar.*
