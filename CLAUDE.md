# Carsite Mitra

Dealership inventory and sales intelligence platform. Built as a Senior Frontend Engineer case study. Frontend only: all data comes from mock data and mock APIs, and there is no real backend.

@AGENTS.md

## Stack

| Concern       | Choice                                                    |
| ------------- | --------------------------------------------------------- |
| Framework     | Next.js 16 (App Router, `src/` dir, Turbopack)            |
| Language      | TypeScript (`strict`)                                     |
| Styling       | Tailwind CSS v4 (CSS-first config in `src/app/globals.css`) |
| UI primitives | shadcn/ui (`base-nova` style, built on Base UI)           |
| Icons         | lucide-react                                              |
| Server state  | TanStack Query v5                                         |
| Linting       | ESLint 9 flat config (`eslint-config-next`)               |

Next.js 16 differs from older versions. Check `node_modules/next/dist/docs/` before using an API you're unsure of. `cacheComponents` is enabled in `next.config.ts`.

## Commands

```bash
npm run dev     # dev server at http://localhost:3000
npm run build   # production build (also type-checks)
npm run lint    # ESLint
npx shadcn@latest add <component>   # add a shadcn/ui component into src/components/ui
```

## Folder structure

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
  mocks/                Static mock datasets (vehicles, sales, campaigns, ...)
  types/                Shared domain types (Vehicle, Dealer, Campaign, ...)
```

Feature-specific types can live in `features/<feature>/types.ts`. Move a type to `src/types` once a second feature needs it.

### Dependency direction

`app` → `features` → `components` / `lib` / `types` / `mocks`

- A feature never imports from another feature. Shared code moves to `components/shared`, `lib` or `types`.
- `components/*` never imports from `features/*`.
- Only `services/` files import from `src/mocks`.

## Rendering rules

- **Server Components by default.** Add `"use client"` only for interactivity, browser APIs, or hooks (state, effects, TanStack Query, `useSearchParams`).
- Push `"use client"` to the leaves. Keep pages and layouts as Server Components and pass data down as props.
- Pages receive `searchParams` / `params` as **Promises** (`PageProps<"/route">`). `await` them.
- A Client Component that calls `useSearchParams` must sit inside a `<Suspense>` boundary, or the production build fails.

## State management

| State type                                              | Where it lives                                    |
| ------------------------------------------------------- | ------------------------------------------------- |
| Server / async data                                     | TanStack Query (`useQuery`, `useMutation`)        |
| Inventory search, filters, sorting, pagination          | URL search params (shareable, survives refresh)   |
| Local UI state (open dialog, active tab, hover)         | `useState`                                        |

- Don't copy query data into `useState`. Derive it during render.
- No global client store (Redux, Zustand). Add one only if a real need appears.
- Query keys are defined per feature as a key factory, e.g. `inventoryKeys.list(filters)`, so cache invalidation stays predictable.
- URL params are parsed and validated in one place per feature (`features/inventory/utils/search-params.ts`) into a typed object. Invalid values fall back to defaults.

## Data layer

- **Components never fetch directly.** Data flows like this: component → hook (`features/x/hooks`) → service (`features/x/services`) → mock data.
- Services are plain async functions that return typed data. They use `mockResponse()` from `@/lib/mock-api` to simulate latency, and throw `MockApiError` to simulate failures.
- Services should be shaped like a real API (filtering, sorting, pagination params in; `{ items, total, page, pageSize }` out), so swapping in a real backend later only touches services.
- Every query-driven view handles loading, error and empty states.

## Business logic

- Calculations (days in stock, aging buckets, sales health scores, campaign ROI, ...) are **pure functions in `features/<x>/utils`**. They take typed input and return typed output, with no React and no I/O.
- Components format and render. They don't compute business rules inline.

## Coding conventions

- **TypeScript:** no `any`. Prefer `type` aliases for data shapes, use string-literal unions instead of enums, and give exported functions explicit return types where they aren't obvious.
- **Naming:** files and folders in `kebab-case` (`vehicle-table.tsx`), components in `PascalCase`, hooks as `useXxx`, services as verbs (`getVehicles`, `updateVehiclePrice`).
- **Exports:** named exports everywhere, except where Next.js requires a default (`page.tsx`, `layout.tsx`, ...). No barrel `index.ts` files.
- **Imports:** always use the `@/` alias across folders. Relative imports are only for files in the same folder.
- **Styling:** Tailwind utilities and shadcn theme tokens (`bg-background`, `text-muted-foreground`, ...). Avoid raw hex colours. Merge classes with `cn()` from `@/lib/utils`.
- **Components:** small, single-purpose and typed via explicit `Props` types. Compose shadcn primitives instead of forking them.
- **Accessibility:** semantic HTML, labelled form controls, `aria-hidden` on decorative icons, keyboard-reachable interactions.
- **Dependencies:** don't add a package when a few lines of code will do. Justify any new dependency.
- **Abstractions:** don't build generic layers ahead of need. Extract on the second or third repetition.
