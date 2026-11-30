# Carsite Mitra — System Design and Project Context

**Purpose:** Persistent handoff for Claude Code. This document captures the product brief, our design decisions, and the eight-step system-design method to use throughout implementation.

**Mandatory method:** Follow these eight steps in order:
1. Requirements
2. Estimation
3. Storage schema (optional)
4. High-level design
5. APIs
6. Detailed design
7. Evaluation
8. Distinctive component/feature

Read this document together with `CLAUDE.md` and the original `Senior Frontend Engineer – Product Case Study.pdf` before making changes.

---

# Product context

## Product identity

- **Project name:** Carsite Mitra
- **Positioning:** Dealership Inventory & Sales Intelligence Platform
- **Interview:** Senior Frontend Engineer case study for TheCarSite
- **Implementation constraint:** Frontend-only demonstration using mock data and mock APIs. The case study explicitly says a backend need not be built.
- Carsite Mitra is our proposed name for this case-study solution. Do not represent it as an official existing TheCarSite product.

## Product problem

Unsold vehicles tie up dealer capital. Dealership teams need to know what stock they hold, which vehicles are ageing, which need attention, what intervention is recommended, and whether that intervention is improving the likelihood of sale.

The experience should answer:
1. What vehicles do I currently have in stock?
2. Which vehicles are becoming difficult to sell?
3. Which vehicles need immediate attention?
4. What marketing action should I take?
5. Is the action improving the likelihood of selling the vehicle?

The imagined dealer group has 150 vehicles across 3 dealership locations, multiple makes/models/prices/categories, different lifecycle stages, multiple user responsibilities, and campaigns triggered by inventory-age thresholds.

**Location assumption for our prototype:** use these three Bengaluru dealerships:
- HSR Layout
- Whitefield
- Indiranagar

The original brief only specifies three dealership locations; it does not name them or specify Bengaluru. These names and the city are our chosen demo scenario, not facts from the case-study PDF. Use the locations consistently in seed data, filters, dashboard breakdowns and location-aware role examples.

---

# 1. Requirements

## 1.1 Functional requirements from the case study

### Inventory overview
- Total vehicles in stock.
- Average days in stock.
- Vehicles grouped by ageing category.
- Vehicles requiring attention.
- Active marketing campaigns.

### Vehicle inventory experience
- Search, filter and sort vehicles.
- Display registration or stock reference, make, model and price.
- Display date added and days in stock.
- Display vehicle status.
- Display recommended next action.
- Open a detailed vehicle view.

### Vehicle detail and recommendation workflow
- Understand inventory history.
- Understand why the vehicle has been flagged.
- Review the suggested campaign.
- See campaign cost.
- Activate, reject or defer the recommendation.
- Understand current campaign status.

### Operational scenarios
- Vehicle sold while a campaign is active.
- Vehicle reserved.
- Campaign activation fails.
- Inventory data delayed or unavailable.
- Dealer does not want to activate a recommendation.
- User does not have permission to activate campaigns.

## 1.2 Illustrative business rules from the brief

| Days in stock | Suggested action | Stated cost |
|---|---|---:|
| 0–59 | Standard listing and monitoring | Not specified |
| 60–89 | Social media promotion | €50/day |
| 90–119 | Enhanced TikTok promotion | €100/day |
| 120+ | Escalated promotion / additional marketing intervention | Not specified |

These rules are explicitly illustrative, not fixed product requirements. Keep thresholds and known costs in one configuration/constants module. Do not invent the cost for the 120+ intervention. If it appears in the UI, label it as unspecified/to be confirmed.

A dealer should understand a recommendation, review it, and decide whether to activate it.

## 1.3 Non-functional requirements and quality goals

The brief asks us to explain:
- Frontend architecture and component structure.
- Application state and server state.
- API communication.
- Loading, empty, error and retry handling.
- Responsiveness at 150, 1,500 and 15,000 vehicles.
- Accessibility, performance and testing.
- Delivery priorities and rationale.

Our proposed quality goals:
- Maintainable feature-oriented architecture.
- Responsive layouts for operational desktop use and smaller screens.
- Accessible semantic UI, keyboard support, focus visibility and labelled controls.
- WCAG 2.2 AA as a target, not a literal case-study requirement.
- Typed API/service boundaries.
- Explicit loading, empty, error, permission and mutation states.
- Testable business rules and key user workflows.

## 1.4 Users and roles

The brief says multiple users have different responsibilities; it does not prescribe exact role names, job descriptions, reporting lines or a permission matrix. The following three roles are our proposed role-based access model for the prototype. We choose them because they represent three distinct responsibility areas in the case study: dealership operations and access administration, inventory/sales oversight, and marketing campaign execution.

### Dealer Admin — dealership and access owner
**Why this role exists:** A dealer group operating across HSR Layout, Whitefield and Indiranagar needs someone who can oversee the whole group and manage who can access which dealership and actions.

**Proposed capabilities:**
- View the group-wide dashboard and all three dealership inventories.
- Switch/filter by dealership and compare location-level stock health.
- View vehicle details, ageing flags, recommendations, campaigns and performance.
- Manage demo users and assign roles/dealership access (simulated in the prototype; no real identity provider).
- Perform all recommendation and campaign actions: activate, reject, defer, retry and cancel, subject to the demo's business-state rules.
- Access group-wide operational summaries.

**Boundary:** Do not add real user provisioning, authentication or organisation administration infrastructure. Simulate role selection/access only as needed for the demo.

### Sales Manager — inventory and sales-health owner
**Why this role exists:** The sales function needs to monitor stock, identify ageing vehicles, understand what is blocking sales, and decide which vehicles need attention.

**Proposed capabilities:**
- View inventory for assigned dealership(s); optionally view group-wide data if assigned group scope.
- Search, filter, sort and inspect vehicle details.
- Monitor ageing categories, attention queues and vehicle inventory history.
- Review why a vehicle is flagged and inspect the suggested intervention.
- Record a recommendation decision: reject or defer; may request/approve an intervention.
- View campaign status and performance related to their inventory.
- Cannot manage users/roles.
- Cannot directly activate, retry or cancel campaigns in the proposed default permission matrix; those are Marketing Manager actions. Dealer Admin retains override capability.

### Marketing Manager — campaign execution owner
**Why this role exists:** The marketing function owns the execution and monitoring of promotional interventions once ageing recommendations have been identified and reviewed.

**Proposed capabilities:**
- View inventory and recommendations needed to understand campaign opportunities.
- Review the proposed campaign, channel, duration and stated cost.
- Activate eligible campaigns.
- Retry failed activations and cancel active campaigns where permitted by the demo rules.
- View campaign status/history and performance summaries.
- Cannot manage users/roles or alter core inventory records.
- Cannot invent or edit campaign pricing; the illustrative €50/day and €100/day values come from the central business-rule configuration. The 120+ day cost remains unspecified.
  - *Superseded (decided with the user, 30 Nov 2026):* the brief's rates are now editable defaults, and the 120+ budget is entered by the person activating. No price is invented. See `CLAUDE.md` → Budgets.

### Proposed demo permission matrix

| Capability | Dealer Admin | Sales Manager | Marketing Manager |
|---|---:|---:|---:|
| View group dashboard | Yes | Assigned scope | Campaign-relevant view |
| View/filter inventory | All locations | Assigned scope | All or assigned campaign scope |
| View vehicle details/history | Yes | Yes | Yes |
| Review recommendation | Yes | Yes | Yes |
| Reject/defer recommendation | Yes | Yes | No by default |
| Activate campaign | Yes | No by default | Yes |
| Retry/cancel campaign | Yes | No by default | Yes |
| View campaign performance | Yes | Assigned scope | Yes |
| Manage demo users/roles | Yes | No | No |

**Important:** This is a proposed prototype policy, not a rule from the case-study PDF. Keep the permission map centralised and easy to change. A real product would confirm the role matrix with dealership stakeholders. Frontend checks are only for UX; the backend must enforce authorization. For the demo, include a permission-denied state so the interviewer can see how an unauthorised activation is handled.

## 1.5 Scope and non-goals

Core modules:
1. **Overview** — stock summary, ageing distribution, attention queue and active campaigns.
2. **Inventory** — searchable, filterable, sortable, paginated vehicle list.
3. **Sales Health** — ageing risk, flag explanations and recommended next actions.
4. **Campaigns** — recommendation decisions and campaign lifecycle.
5. **Performance** — campaign and inventory outcome indicators.

Explicitly out of scope:
- CRM and lead management.
- Procurement, accounting, finance or ERP.
- Full dealer-management system.
- Real TikTok/social-platform integrations.
- Real AI/ML prediction or claims of predictive accuracy.
- Production backend, database, authentication provider or billing.
- Unspecified 120+ day campaign pricing. *(Implemented later without inventing a price: the person activating enters the budget.)*

A contextual Sales Health assistant was considered as a possible enhancement, but it is not core scope. Do not build a generic chatbot or let it delay the primary workflow.

## 1.6 Primary end-to-end user journey

1. User opens Overview and sees inventory health and vehicles needing attention.
2. User navigates to Inventory and searches/filters for a vehicle.
3. User opens vehicle details and sees lifecycle history and why it is flagged.
4. User reviews the recommended intervention and its known cost.
5. User activates, rejects or defers the recommendation, subject to permission and eligibility.
6. UI reflects the result returned by the mock API and shows current campaign status.
7. User can inspect campaign activity and available performance indicators.

## 1.7 Assumptions and open business questions

Do not silently turn these into facts:
- Exact eligibility rules for reserved vehicles are not fully defined in the brief.
- Exact behaviour and cost of 120+ day interventions are unspecified.
- Actual backend endpoint shapes are unknown; our API design is a proposed frontend contract.
- Actual campaign attribution methodology and proof of improved sale likelihood are unspecified.
- The real role/permission matrix is unspecified.
- The meaning and calculation of average days in stock should be documented as a product assumption in the demo.
- Campaign performance metrics should be clearly labelled as sample/demo data when mocked.

---

# 2. Estimation

Estimation must justify design choices. Do not merely state that the system supports 15,000 vehicles. Show assumptions and arithmetic, and label estimates as planning assumptions rather than measured production facts.

## 2.1 Dataset scale

Case-study anchor: 150 vehicles across 3 locations.

Discuss three requested operating sizes:
- 150 vehicles: initial dealer group.
- 1,500 vehicles: 10× initial inventory.
- 15,000 vehicles: 100× initial inventory.

For a simple planning model, assume a vehicle list payload averages approximately 2 KB per record **as an illustrative estimate only**. Validate actual payload sizes during implementation rather than claiming this is measured.

| Dataset | Approx. full dataset payload at 2 KB/vehicle |
|---:|---:|
| 150 | 300 KB |
| 1,500 | 3 MB |
| 15,000 | 30 MB |

This makes a strong case for server-side pagination, filtering and sorting instead of downloading the complete inventory for every view.

## 2.2 Pagination and query strategy

Decisions:
- Default page size: 10.
- Page-size options: 10, 20, 50.
- Server-side search, filtering, sorting and pagination over the complete dataset.
- The client sends query parameters and renders the returned page.
- Never filter or sort only the currently visible page when the expected semantics are whole-inventory search/filter/sort.
- Changing search, filters, sort or page size resets page to 1.
- Use a conventional paginated table. Do not introduce virtualization for a table capped at 50 visible rows.
- Reconsider virtualization only if the interaction model becomes unpaginated/infinite scrolling or profiling shows a real bottleneck.

## 2.3 Request/load estimates

For the interview, estimate based on an explicitly stated usage scenario, not invented telemetry. Example planning scenario:
- 3 dealership locations.
- 10 active users per location at peak = 30 concurrent active users (assumption).
- Each user makes a list request when opening inventory and additional requests when changing filters/pages.
- Cache stable reads with TanStack Query to avoid unnecessary duplicate requests.
- Debounce text search to reduce request frequency.
- Use server-side query parameters and bounded response sizes.

Claude should show the assumptions and explain how they affect the design. Do not claim these are real TheCarSite traffic numbers.

## 2.4 Growth implications

- 150 records: basic paginated query is sufficient.
- 1,500 records: same API contract and server-side query strategy; avoid transferring the full collection.
- 15,000 records: indexed backend search/filter/sort would be important in a real system; client still receives only a page. The mock API demonstrates the contract and interaction, not real database performance.
- Avoid claiming the mock implementation benchmarks production-scale throughput.

---

# 3. Storage schema (optional)

The exercise does not require a real database. We still use a conceptual data model to explain entity relationships and support typed mock data.

## 3.1 Conceptual entities

- DealerGroup
- Dealership
- User
- Vehicle
- Recommendation
- Campaign
- InventoryHistory
- CampaignHistory

## 3.2 Relationships

- A DealerGroup contains multiple Dealerships.
- A User may be associated with one or more Dealerships (many-to-many if needed for the demo).
- A Vehicle belongs to a Dealership.
- A Vehicle has a current lifecycle status such as available, reserved or sold.
- A Vehicle can have multiple Recommendations over time.
- A Vehicle can have multiple Campaigns over time.
- A Recommendation can be associated with one or more Campaign records depending on the workflow.
- InventoryHistory records vehicle lifecycle changes.
- CampaignHistory records campaign/recommendation decisions and campaign state transitions.

## 3.3 Important persistence decision: current state plus append-only history

**Do not implement full Event Sourcing.**

Use:
- Current-state `Vehicle` and `Campaign` records for normal reads and rendering.
- Append-only `InventoryHistory` and `CampaignHistory` records for audit/history timelines.

When a relevant state transition occurs:
1. Validate the transition in the mock service/API layer.
2. Update the current-state entity.
3. Append the corresponding history event in the same mock-service operation.
4. Return the authoritative updated state to the UI.

Do not rebuild current entities by replaying all history events. Do not edit/delete history records in normal flows. Keep mock current state and history consistent.

This is not a full database design exercise. Avoid spending time on database vendor choices or migrations when no backend is being built.

---

# 4. High-level design

## 4.1 Stack decisions

- Next.js 16 App Router, `src/` directory.
- React 19.
- TypeScript strict mode.
- Tailwind CSS v4 (CSS-first configuration).
- shadcn/ui, base-nova style, built on Base UI.
- lucide-react.
- TanStack Query v5 for server/async state.
- React `useState` for temporary local UI state.
- URL query parameters for inventory search/filter/sort/pagination.
- Mock APIs and mock data; no backend.
- No Redux/Zustand/global client store unless a concrete requirement emerges.

## 4.2 Architecture and data flow

Preferred flow:

`Next.js route → feature page/client boundary → feature hook (TanStack Query) → service → mock API → mock data`

Responsibilities:
- `app/`: routing and layouts, not feature business logic.
- Feature page: composes the feature and owns feature-level orchestration.
- Feature hooks: query/mutation orchestration.
- Services: typed async functions; no React components.
- Mock API: simulates backend behaviour and owns demo mutation state.
- Mock data: initial seed data.
- Components: render typed props and emit callbacks; no direct fetching.
- Pure TypeScript utilities: business rules and transformations, independent of React and I/O.

## 4.3 Rendering boundaries

- Server Components by default.
- Use Client Components only where interactivity, hooks, browser APIs, TanStack Query or URL hooks are required.
- Inventory feature page is a Client Component because it owns URL state and TanStack Query fetching.
- The Next.js route page can remain a Server Component.
- InventoryTable is presentation-only: typed props/callbacks, no query hooks and no URL access.
- For Next.js 16, route `params`/`searchParams` are Promise-based and should be awaited in Server Components. A Client Component using `useSearchParams` must be placed under Suspense where required by Next.js build/runtime rules. Verify exact behaviour against installed Next.js documentation.

## 4.4 State ownership

- Server/async data: TanStack Query.
- Inventory search, applied filters, sorting, current page and page size: URL query parameters.
- Temporary UI state (dialog visibility, local tab, unsubmitted draft input): React `useState`.
- Do not copy query data into `useState`.
- No global client store by default.
- Use feature query-key factories; inventory list keys include every URL parameter that affects results.
- Parse/validate URL params in one place per feature; invalid values fall back to safe defaults.
- URL params describe query criteria, not data storage. Scalability comes from server-side operations, not URL state itself.

## 4.5 Folder structure

Suggested feature-oriented structure:
- `src/app/` — routes/layouts only.
- `src/components/ui/` — UI primitives.
- `src/components/layout/` — app shell/navigation.
- `src/components/shared/` — cross-feature shared components.
- `src/features/dashboard/`
- `src/features/inventory/`
- `src/features/sales-health/`
- `src/features/campaigns/`
- `src/features/performance/`
- `src/lib/`, `src/mocks/`, `src/types/` — shared utilities, mock infrastructure/data, shared types.

Dependency direction:
- `app → features → components/lib/types`
- Features must not import other features. Move genuinely shared code to shared modules.
- `components/*` must not import features.
- Only service/mock API layers should import `src/mocks`.
- Avoid barrel `index.ts` files unless there is a concrete reason.

---

# 5. APIs

These are proposed mock/frontend contracts, not endpoints supplied by the case study or confirmed real backend APIs.

## 5.1 Proposed endpoints

> *Original proposal.* As built: history is embedded in `GET /api/vehicles/{id}` and `GET /api/campaigns/{id}`; activation goes through `POST /api/recommendations/{id}/decision`; `PATCH /api/campaigns/{id}/budget` and `POST /api/campaigns/{id}/upgrade` were added. See `docs/HANDOVER.md` §7.4.

- `GET /api/dashboard/overview`
- `GET /api/vehicles?search=&dealershipId=&status=&ageingCategory=&make=&sortBy=&sortOrder=&page=&limit=`
- `GET /api/vehicles/{id}`
- `GET /api/vehicles/{id}/history`
- `GET /api/recommendations`
- `GET /api/vehicles/{id}/recommendations`
- `POST /api/recommendations/{id}/decision`
- `GET /api/campaigns`
- `POST /api/campaigns/{id}/activate`
- `POST /api/campaigns/{id}/retry`
- `POST /api/campaigns/{id}/cancel`
- `GET /api/campaigns/{id}/history`
- `GET /api/performance/campaigns`
- `GET /api/campaigns/{id}/performance`

## 5.2 Inventory query and response contract

Query parameters should support:
- Search text.
- Dealership/location.
- Vehicle status.
- Ageing category.
- Make.
- Sort field and sort direction.
- Page and page size.

Example response shape:

```ts
type PaginatedResponse<T> = {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
};
```

The service contract should accept typed query parameters and return typed data. Filtering/sorting/pagination should occur in the mock API layer across the complete dataset, not inside the table component.

## 5.3 Mutation and error contracts

Proposed conventional error mappings:
- 400 validation error.
- 401 unauthenticated.
- 403 insufficient permission.
- 404 resource not found.
- 409 state conflict (e.g. vehicle sold before activation).
- 422 business-rule validation failure.
- 429 rate limiting.
- 500/503 server/service failure.

Use a typed `MockApiError`. Simulate latency through a shared `mockResponse()` helper. Add deterministic failure/conflict scenarios for key flows where practical.

## 5.4 Query cache behaviour

- Query keys must include all parameters that affect returned data.
- On successful campaign activation, use the mutation response as authoritative for the relevant detail state and invalidate affected inventory, recommendations, campaigns and dashboard queries.
- Do not invalidate performance queries on activation unless the underlying performance data changes.
- On 409 conflict, show the conflict and refetch/invalidate vehicle, inventory, recommendation and campaign data.
- Avoid optimistic activation initially; wait for the mock API response. Optimistic updates may be introduced only with explicit rollback handling and a clear benefit.

---

# 6. Detailed design

## 6.1 Business logic

Keep ageing thresholds and recommendation rules in pure TypeScript utilities/configuration. Components should display results, not implement business rules inline.

Test boundary values:
- 59 and 60 days.
- 89 and 90 days.
- 119 and 120 days.

Days-in-stock should be derived from the relevant inventory date and lifecycle rules, not maintained as an unrelated mutable number.

## 6.2 Recommendation decision lifecycle

Recommendation decisions:
- Activate.
- Reject.
- Defer.

Represent each decision explicitly in types and UI. Rejected/deferred recommendations must not be represented as active campaigns.

Activation sequence:
1. User requests activation.
2. UI checks role affordance and current known eligibility for UX.
3. Service/mock API validates permission and current vehicle/recommendation state again.
4. Service prevents duplicate activation (proposed idempotency key in a real API contract).
5. Service updates current campaign/recommendation/vehicle state as appropriate and appends history.
6. UI receives authoritative response and updates/invalidate queries.
7. On failure, show a recoverable error; do not show false success.

## 6.3 Edge-case handling

- **Vehicle sold during active campaign:** reject or stop further activation as appropriate to the explicit demo rule; show a state-conflict message; refresh relevant data. Do not silently present the campaign as eligible.
- **Vehicle reserved:** show reserved state and explain whether activation is blocked according to the documented demo assumption. The brief does not specify the exact eligibility policy, so make the assumption explicit and centralised.
- **Activation failure:** retain a clear failure state and offer retry where appropriate.
- **Delayed/unavailable inventory:** show stale/loading/error state, timestamp where available, and retry; never show an empty list as if it were confirmed zero stock when the request failed.
- **Rejected recommendation:** record rejection and reflect the decision in the UI/history.
- **Deferred recommendation:** record deferral and reflect its status; do not imply it was activated.
- **Insufficient permission:** disable/hide the action appropriately and provide an explanation; mock API must still enforce the permission.
- **Duplicate activation:** avoid duplicate campaigns with idempotency/duplicate-state handling.

## 6.4 Loading, empty, error and retry

Every query-driven view must handle:
- Loading/skeleton state.
- Empty dataset state.
- No results for current filters.
- Error state with retry where meaningful.
- Stale/refetch feedback where useful.
- Mutation pending/success/failure.
- Accessible announcements for important async changes.

Avoid blank screens and fake success.

## 6.5 Distinctive component/feature — 120-Day Vehicle Sales Accelerator

This is the signature feature and should be treated as the central differentiator, not an unrelated add-on.

It should:
1. Identify vehicles crossing ageing thresholds.
2. Explain clearly why a vehicle is flagged (days in stock and applicable rule).
3. Recommend the next action based on the illustrative rule configuration.
4. Show known campaign cost; never invent 120+ day cost.
5. Let an authorised user review and activate, reject or defer.
6. Handle campaign lifecycle and operational conflicts.
7. Show campaign status/history.
8. Connect campaign activity to available performance indicators, while making clear that mock/sample data does not prove causation or predictive accuracy.

Keep the recommendation engine deterministic and explainable. Do not describe it as AI or machine learning.

Possible UI composition:
- Ageing/attention indicator.
- “Why this vehicle needs attention” explanation.
- Recommended intervention and duration/cost if known.
- Decision actions with permission-aware states.
- Campaign status/history.
- Outcome/performance summary when data is available.

The distinctive feature should be implemented as a cohesive vertical slice from inventory discovery through recommendation decision and campaign feedback.

---

# 7. Evaluation

Claude must evaluate the proposed design against the case-study goals and explain trade-offs. Do not merely list libraries.

## 7.1 Scale and performance
- Server-side search/filter/sort/pagination for 150, 1,500 and 15,000 records.
- Bounded page size 10/20/50.
- Debounced text search.
- TanStack Query caching and controlled refetching.
- No virtualization for the current paginated table; explain why.
- Avoid transferring the full inventory to the browser.
- Do not claim the mock API is a real production-scale benchmark.

## 7.2 Accessibility and responsive design
- Semantic HTML.
- Keyboard-operable controls.
- Visible focus.
- Labels and accessible names.
- Dialog/menu focus behaviour.
- Sufficient contrast.
- Responsive navigation and inventory presentation.
- WCAG 2.2 AA is our proposed target, not a literal case-study requirement.

## 7.3 Reliability and correctness
- Typed API/service boundaries.
- Explicit loading/empty/error/conflict states.
- Mutation pending and failure handling.
- Authoritative mock API state.
- Append-only history consistency.
- Duplicate activation protection.
- Permission checks at the service/API boundary.
- Query invalidation after mutations.

## 7.4 Testing strategy
Prioritise:
- Ageing thresholds and boundary values.
- Days-in-stock calculations.
- URL parsing/defaults/invalid values.
- Full-dataset mock API search/filter/sort/pagination.
- Recommendation activate/reject/defer.
- Sold/reserved conflict.
- Activation failure and retry.
- Permission denied.
- Loading, empty, error and retry.
- Cache invalidation and consistency after mutation.
- Keyboard and accessible interactions.
- Main end-to-end inventory → detail → recommendation → campaign flow.

## 7.5 Trade-offs to be prepared to defend
- Why TanStack Query rather than Redux for server data.
- Why URL parameters own inventory criteria.
- Why no global store initially.
- Why paginated table instead of virtualization.
- Why client-side feature page fetching is reasonable for an authenticated operational dashboard with no SEO requirement.
- Why mock API/service boundaries are used rather than embedding mock arrays in components.
- Why current-state records plus append-only history are chosen instead of full event sourcing.
- Why the recommendation engine is deterministic/rule-based rather than AI.
- What must change when a real backend is introduced.

---

# 8. Distinctive component/feature

The distinctive feature is the **120-Day Vehicle Sales Accelerator**, implemented as an explainable recommendation-to-campaign workflow.

It is not a generic dashboard card, generic chatbot, or speculative AI feature. It demonstrates:
- Translating business rules into maintainable domain logic.
- Explaining recommendations to users.
- Human decision-making and role-aware actions.
- State transitions and history.
- Concurrency/conflict handling.
- Mutation reliability and cache consistency.
- Connecting operational action to measurable outcomes without overclaiming causation.

A strong demonstration should take one ageing vehicle from inventory, explain its status, show its recommendation and known cost, let the user decide, and show the resulting campaign state/history. Include at least one failure or conflict scenario.

---

# Interview deliverables and presentation

The case study expects:
1. Product experience: wireframes, Figma designs or working prototype of key screens.
2. Technical approach: simple architecture diagram and explanation of frontend decisions.
3. Working demonstration: small React/Next.js implementation of core inventory experience and one key workflow; mock data is acceptable.
4. Testing approach and important scenarios.
5. Prioritisation: what to deliver in first two weeks and what to defer.

The brief says a complete production application is not expected.

Presentation guidance in the PDF: 20-minute presentation followed by 20 minutes of discussion:
- 3 min — problem understanding and assumptions.
- 4 min — product and UX decisions.
- 5 min — demonstration.
- 5 min — frontend architecture and technical decisions.
- 3 min — trade-offs, limitations and next steps.

Use the latest recruiter communication if it gives a different meeting duration.

Suggested two-week delivery order:
1. Project foundation, app shell, navigation, design tokens and mock infrastructure.
2. Overview with stock/ageing/attention.
3. Inventory list with URL-driven query criteria and server-side mock operations.
4. Vehicle detail, history and recommendation explanation.
5. Complete recommendation decision/campaign workflow including success and failure/conflict.
6. Campaign list and basic performance indicators.
7. Loading/empty/error/permission states, tests, responsive/accessibility pass.
8. Architecture diagram, README/demo notes and presentation narrative.

Preserve the inventory-to-recommendation vertical slice if time is constrained. Defer non-core enhancements and explain them honestly.

---

# Source distinction

- **Case-study requirements:** Product problem, five dealer questions, 150 vehicles/3 locations, illustrative ageing rules, required overview/inventory/detail/operational scenarios, technical expectations, deliverables, constraints and presentation outline are from the uploaded case-study PDF.
- **Project decisions:** Carsite Mitra name, HSR Layout/Whitefield/Indiranagar as the three Bengaluru demo locations, module names, Dealer Admin/Sales Manager/Marketing Manager roles and their proposed permission matrix, stack, state ownership, folder structure, pagination, conceptual schema, API contracts, mutation strategy and implementation order are our chosen solution.
- **Engineering recommendations:** 2 KB/vehicle planning estimate, 30 concurrent-user example, WCAG 2.2 AA target, conventional HTTP error mappings, idempotency-key approach and testing priorities are proposals/assumptions, not facts from the PDF.
- **Unspecified:** Real backend, exact 120+ day intervention cost, exact eligibility policy for reserved/sold vehicles, actual permissions matrix, campaign attribution and real marketing integrations are not defined in the brief.

---

# Claude Code operating instructions

1. Read `CLAUDE.md`, this `PROJECT_CONTEXT.md`, and the original case-study PDF before implementing.
2. Follow the eight-step method in order. Maintain a concise design/decision record as needed; do not skip estimation, evaluation or the distinctive feature.
3. Inspect the current repository and Git status first. Preserve existing files, commits and working code. Never reset or recreate the project.
4. Treat the PDF as the source for case-study requirements. Treat this document and `CLAUDE.md` as our recorded design decisions. Label assumptions and proposed contracts; do not present them as source requirements.
5. If you find a genuine contradiction, report it and use the explicit project decision unless it conflicts with the original brief. Do not silently invent a resolution.
6. Work autonomously on routine implementation: ordinary edits, justified dependencies, lint/type/test fixes and local commits do not require user approval.
7. Implement one coherent module/vertical slice at a time. Do not build all screens shallowly.
8. Inspect only relevant files. Avoid repeated broad scans, unnecessary rewrites and excessive token-heavy status reports.
9. Run relevant lint, type-check, tests (when configured) and build checks at milestones. Fix failures before reporting completion.
10. Create local Git commits at logical milestones with clear messages. Never push to a remote, publish externally, expose secrets or perform destructive actions without explicit approval.
11. Do not invent requirements, business rules, costs, data, integrations or backend capabilities.
12. Keep milestone reports concise: implementation, checks and results, commit hash, limitations, next milestone.
13. Prefer readable, conventional React/TypeScript and explainable design over clever abstractions. The candidate must be able to defend the solution in an interview.
