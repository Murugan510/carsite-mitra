# Carsite Mitra

Dealership Inventory & Sales Intelligence Platform, built for TheCarSite interview case study. Frontend only: all data comes from mock APIs and mock data, and there is no real backend.

@AGENTS.md

## Development rules

- Implement **one module at a time**.
- Inspect only the files relevant to the task.
- Don't rewrite working code without a reason.
- Avoid unnecessary dependencies and abstractions.
- **Never invent backend capabilities or business rules.** If the brief doesn't specify something (e.g. the 120+ day intervention cost), leave it unspecified in data and UI and flag it. Don't make up a value.
- After each change, run targeted checks: lint, type-check and tests (once a test runner is added).
- Keep responses concise.
- Update this file when an important decision changes.

## Business context

- Initial dataset: **150 vehicles across 3 dealership locations**.
- Inventory ageing thresholds (days in stock):

  | Days     | Status                      | Action cost    |
  | -------- | --------------------------- | -------------- |
  | 0–59     | Standard monitoring         | none           |
  | 60–89    | Social media promotion      | €50/day        |
  | 90–119   | Enhanced TikTok promotion   | €100/day       |
  | 120+     | Escalated intervention      | **unspecified** |

- A vehicle can have **multiple recommendations and multiple campaigns**.
- Inventory history and campaign history are **event-based**, modelled as **current-state entities plus append-only history records**. This is *not* full Event Sourcing:
  - Entities (`Vehicle`, `Campaign`, `Recommendation`) store their current state and are read directly. State is never rebuilt by replaying history.
  - Every mutation updates the entity **and** appends a history record (`VehicleHistoryRecord`, `CampaignHistoryRecord`) in the same mock API call.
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
    <feature>/          dashboard | inventory | sales-health | campaigns | performance
      components/       UI for this feature only
      hooks/            TanStack Query hooks and feature UI hooks (useInventoryQuery, ...)
      services/         Data access: calls the mock API and returns typed data
      utils/            Pure business logic: calculations, mappers, filter/sort helpers
  lib/                  Cross-cutting utilities (cn, query-client, mock-api helpers)
  mocks/                Static mock datasets (vehicles, locations, events, ...)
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
| Inventory search, applied filters, sorting, page, page size        | URL search params                         |
| Temporary local UI state (open dialog, draft filter input, active tab) | `useState`                            |

- Don't copy query data into `useState`. Derive it during render.
- No global client store (Redux, Zustand).
- Query keys are defined per feature as a key factory, e.g. `inventoryKeys.list(params)`, and include every URL param that affects the result.
- URL params are parsed and validated in one place per feature (`features/inventory/utils/search-params.ts`) into a typed object. Invalid values fall back to defaults.

## Inventory module

- Search, filtering, sorting and pagination run **server-side**, in the mock API. The client sends params and renders the page it gets back. It never filters or sorts the full dataset itself.
- Page size defaults to **10**. The options are **10, 20 and 50**.
- It uses a standard table with pagination. **No virtualisation** for now.
- **`InventoryPage` owns data fetching** through feature hooks. Table components are **presentation-only**: they take typed props and raise callbacks, with no queries and no URL access.

## Data layer

- **Components never fetch directly.** Data flows like this: page → hook (`features/x/hooks`) → service (`features/x/services`) → mock API → mock data.
- Services are plain async functions that return typed data. They use `mockResponse()` from `@/lib/mock-api` to simulate latency, and throw `MockApiError` to simulate failures.
- Services are shaped like a real API (query params in; `{ items, total, page, pageSize }` out), so swapping in a real backend later only touches services.
- **The backend (mock API) is the source of truth for mutations.** After a mutation, invalidate or refetch the affected queries. Don't treat local edits as authoritative. Use optimistic updates only if they roll back on error.
- Every query-driven view handles loading, error and empty states.

## Business logic

- Business rules (days in stock, ageing bucket, recommended action, campaign cost, sales health, history-based metrics) are **pure TypeScript functions in `features/<x>/utils`**. They take typed input and return typed output, with no React and no I/O.
- Components format and render. They don't compute business rules inline.

## Coding conventions

- **TypeScript:** no `any`. Prefer `type` aliases for data shapes, use string-literal unions instead of enums, and give exported functions explicit return types where they aren't obvious.
- **Naming:** files and folders in `kebab-case` (`vehicle-table.tsx`), components in `PascalCase`, hooks as `useXxx`, services as verbs (`getVehicles`, `createCampaign`).
- **Exports:** named exports everywhere, except where Next.js requires a default (`page.tsx`, `layout.tsx`, ...). No barrel `index.ts` files.
- **Imports:** always use the `@/` alias across folders. Relative imports are only for files in the same folder.
- **Styling:** Tailwind utilities and shadcn theme tokens (`bg-background`, `text-muted-foreground`, ...). Avoid raw hex colours. Merge classes with `cn()` from `@/lib/utils`.
- **Components:** small, single-purpose and typed via explicit `Props` types. Compose shadcn primitives instead of forking them.
- **Accessibility:** semantic HTML, labelled form controls, `aria-hidden` on decorative icons, keyboard-reachable interactions.
- **Dependencies:** don't add a package when a few lines of code will do. Justify any new dependency.
- **Abstractions:** don't build generic layers ahead of need. Extract on the second or third repetition.
