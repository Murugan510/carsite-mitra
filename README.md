# Carsite Mitra — 120-Day Vehicle Sales Accelerator

A frontend prototype for TheCarSite's Senior Frontend Engineer case study. It helps a dealer group (150 vehicles, 3 dealerships) monitor inventory ageing, decide on rule-based promotional interventions, and follow the resulting campaigns.

> **Scope:** Frontend only. All data comes from a deterministic, in-browser **mock API**; there is no backend, authentication or real advertising integration. "Carsite Mitra" is our name for this solution, not an official TheCarSite product.

## Run it

```bash
npm install
npm run dev        # http://localhost:3000 (redirects to /dashboard)
npm test           # Vitest unit tests: business rules + mock API
npm run lint
npm run typecheck
npm run build
```

The **Demo role** selector in the header switches between Dealer Admin, Sales Manager (HSR Layout only) and Marketing Manager. Mock data resets on page reload.

## How it answers the brief's five questions

| Question | Where |
| --- | --- |
| 1. What vehicles do I have in stock? | **Dashboard** totals and **Stock** list (search, filter, sort, paginate) |
| 2. Which are becoming difficult to sell? | Ageing bands on the Dashboard; Stock's **At risk** view lists every in-stock vehicle aged 60+ days with why it's flagged |
| 3. Which need immediate attention? | Dashboard **Needs attention** queue: available, 60+ days, no active campaign, no recorded decision |
| 4. What marketing action should I take? | Rule-based recommendation with channel and stated cost on the vehicle page and in Stock's **Ready to promote** view |
| 5. Is the action improving likelihood of sale? | **Insights** (aggregates) and the outcome block on each campaign in **Campaigns**: sample data, explicitly *not* causal |

## Modules and roles

| Module (route) | Purpose | Dealer Admin | Sales Manager | Marketing Manager |
| --- | --- | :-: | :-: | :-: |
| Dashboard (`/dashboard`) | Stock, average age, ageing bands, attention queue, active campaigns | ✓ | ✓ | ✓ |
| Stock (`/inventory`) | One vehicle list with role-aware views (below); server-side search/filter/sort/pagination (10/20/50) | ✓ | ✓ | ✓ |
| Vehicle page (`/inventory/[id]`) | History, why flagged, recommendation, activate/reject/defer, campaign status | ✓ | ✓ | ✓ |
| Campaigns (`/campaigns`) | Campaign list, history, outcome (sample data), retry and cancel | ✓ | | ✓ |
| Insights (`/performance`) | Aggregate campaign indicators and sample funnel (illustrative only) | ✓ | ✓ | ✓ |

### Stock views (`/inventory?view=`)

| View | Vehicles shown | Opens first for |
| --- | --- | --- |
| All stock (`all`) | Everything in stock; sold only via the status filter | Dealer Admin |
| At risk (`at-risk`) | In stock, 60+ days, including reserved, rejected and deferred, with their status | Sales Manager |
| Ready to promote (`ready`) | Available, 60+ days, recommendation not rejected or deferred; **Activate / Retry / Cancel** on each row | Marketing Manager |

Each row shows **one status** (Sold, Reserved, Promoting, Activation failed, Available, Rejected, Deferred or Needs decision) and a one-line **next action** (channel · stated cost; none for sold or reserved vehicles). At **120+ days** the next action is *Escalate · Budget set at activation*: the brief gives no cost, so the list offers **Review** and the vehicle page asks for a daily budget before activating. The seed keeps only a few 120+ vehicles (6).

Every role can open every view; the role only decides the default view and whether row actions appear (Dealer Admin and Marketing Manager can act; Sales Manager sees Ready read-only and decides reject/defer on the vehicle page). Button states come from the existing rules (`evaluateRecommendationDecision`, `canRetryOrCancelCampaign`), computed by the mock API. The old `/sales-health` and `/promote` routes redirect to the matching view (`next.config.ts`).

The roles and this matrix are a **proposed demo policy**; the brief only says users have different responsibilities. Access is defined once (`MODULE_ACCESS` in `src/lib/rules/permissions.ts`) and enforced by the navigation, the route guard **and** the mock API. Dealership scoping (Sales Manager → HSR Layout) is enforced in the mock API.

## Architecture

```mermaid
flowchart LR
  subgraph Next["Next.js App Router"]
    R["app/(app)/*/page.tsx<br/>Server Components"] --> FP["Feature page<br/>Client Component"]
  end
  FP --> H["Feature hooks<br/>TanStack Query"]
  FP -. "search, filters, sort,<br/>page, page size" .-> URL[("URL search params")]
  FP -. "dialogs, drafts" .-> LS[("useState")]
  H --> S["Services<br/>(swap point for a real API)"]
  S --> API["Mock API handlers<br/>validation · permissions · scoping<br/>filter/sort/paginate · mutations"]
  API --> RULES["src/lib/rules<br/>pure, unit-tested business rules"]
  H -.-> RULES
  API --> DB[("In-memory mock DB<br/>current state + append-only history")]
```

- **Feature-based structure:** `src/features/<module>/{components,hooks,services,utils}`; shared UI in `src/components`; shared rules and helpers in `src/lib`; mock backend in `src/mocks`.
- **Server state:** TanStack Query with role-aware query keys that include every parameter affecting results. After any vehicle, recommendation or campaign mutation, one helper invalidates all affected caches. On success, the mutation response is written straight to the vehicle's cache.
- **URL state** owns Stock (including the view) and Campaigns criteria. Each feature parses and validates its params in one place, with safe defaults. Text search is debounced (250 ms).
- **Same rules in UI and "backend":** `evaluateRecommendationDecision` drives disabled states and explanations in the UI *and* the authoritative check in the mock API.
- **Persistence model:** current-state entities (Vehicle, Recommendation, Campaign) plus append-only `InventoryHistoryRecord` / `CampaignHistoryRecord`. Each mutation updates the entity and appends history in the same call. This is **not** event sourcing.

## Business rules (from the brief: illustrative)

| Days in stock | Suggested action | Stated cost |
| --- | --- | --- |
| 0–59 | Standard listing and monitoring | No paid promotion |
| 60–89 | Social media promotion | €50/day |
| 90–119 | Enhanced TikTok promotion | €100/day |
| 120+ | Escalated promotion / additional marketing intervention | **Not in the brief:** a daily budget is entered at activation (demo assumption; never invented) |

All thresholds and costs live in `src/lib/rules/ageing.ts`. The recommendation engine is deterministic and explainable; it is **not** AI or ML.

### Assumptions (labelled in the UI where relevant)

- **In stock** = available or reserved. **Days in stock** = whole calendar days since the vehicle was added (up to the sale date for sold vehicles, taken from history), always derived. **Average** = mean across in-stock vehicles.
- **Requiring attention** = available, 60+ days, no active campaign, recommendation not rejected/deferred.
- **Reserved** vehicles stay in stock and ageing metrics, but activation is blocked.
- **Deferred** = postponed (can still be activated); **rejected** = declined (cannot be activated).
- **Insights** spend = stated daily cost × days active (elapsed, not a planned total). Impressions, clicks and enquiries are **sample data**. Attribution needs a converted enquiry on a sold vehicle; only 2 historical sold examples exist, so rates are illustrative and prove no causal lift.
- **Locations** (HSR Layout, Whitefield, Indiranagar, Bengaluru) and the **roles** are our demo choices.

## Operational scenarios: how to demo

| Brief scenario | Behaviour |
| --- | --- |
| Sold while a campaign is active | Vehicle page → *Mark as sold*: the campaign is stopped, history appended, and the vehicle leaves stock metrics |
| Vehicle reserved | *Mark as reserved*: activation blocked (409) with an explanation; still counted in stock and in the At risk view |
| Activation fails | Tick *Simulate channel activation failure* → failed campaign persisted; **Retry** is offered and a duplicate activation is blocked |
| Data delayed / unavailable | Skeletons, error state with retry, "Updated HH:MM" plus manual refresh; a failed request is never shown as zero stock |
| Dealer declines | Reject or defer with an optional note; recorded with role and time |
| Vehicle ages into the next band during a campaign | *Upgrade to TikTok* (or *escalated*) in Stock and on the vehicle page: the old campaign ends as **Upgraded**, the new one starts today (demo assumption) |
| Change a budget | **Edit budget** on any active campaign; the brief's €50/€100 are defaults. The change is in history and spend uses each day's budget (demo assumption) |
| Urgent case | On the vehicle page, pick a higher tier than the age band recommends (TikTok, or Social media + TikTok) with a reason, at activation or via **Upgrade early** (demo assumption) |
| Sales needs Marketing's help | As Sales Manager, **Request marketing review** on the vehicle page (reason, context, urgency). As Marketing Manager the car is at the top of *Ready to promote*; activating approves the request, **Decline** records a reason (demo assumption) |
| No permission | Switch to Sales Manager and try to activate: action disabled with a reason, and the mock API returns 403 |

A good demo vehicle is `veh-002` (WFD-001): exactly **60 days**, available and never promoted. The first six seeded vehicles sit on the boundaries 59, 60, 89, 90, 119 and 120 days.

## Scale: 150, 1,500, 15,000 vehicles

Search, filtering, sorting and pagination happen in the API over the full dataset. The browser only receives one page (at most 50 rows) plus small facets and summaries; the Dashboard receives aggregates, not records. At an illustrative ~2 KB per record, the full dataset would be ~0.3 / 3 / 30 MB, so shipping it to the client does not scale. The paged contract stays the same at every size. With a real backend, indexed queries carry the load. Virtualisation isn't needed for a 50-row page. *The mock API demonstrates the contract, not production performance.*

## Testing

`npm test` runs **164 Vitest tests in 21 files** covering:

- Ageing boundaries (59/60, 89/90, 119/120) and calendar-day calculations
- Recommendation eligibility: permissions, reserved/sold conflicts, duplicate activation, failed-activation retry, reject vs defer
- Mock API: full-dataset filter/sort/paginate, Stock views (at risk / ready, 59/60 boundary, reject removes from Ready), dealership scoping, module access (403), sold-stops-campaign, retry/cancel, append-only history, dashboard totals reconciling with dealership and stock-list totals
- Marketing review requests (eligibility, approve by activation or retry, decline, withdraw, auto-withdraw, Ready ordering)
- Campaign tiers (urgent choice with a reason), editable budgets with per-day spend, upgrades (band-driven and early, idempotent replay), retry re-banding and retry block rules
- URL param parsing with invalid-value fallbacks, role-aware query keys, cache invalidation, and the query retry policy (no retries on 4xx)

**Not yet covered** (next steps): component tests (React Testing Library), end-to-end flows (Playwright: stock → vehicle → activate → failure → retry → sold), and automated accessibility checks (axe).

## Two-week plan and what's deferred

**Week 1:** foundation, app shell, mock API contract, Dashboard, Stock list with URL state.
**Week 2:** vehicle page and the recommendation → campaign workflow, including failure, conflict and permission states; Campaigns; basic Insights; tests; responsive and accessibility pass.

**Deferred:** real backend and auth, server-side prefetch/hydration, persistent role selection, saved filters, notifications, real ad-platform integrations, attribution methodology, and the 120+ intervention's real cost policy and approval process (today the activating user enters a daily budget; needs business input).

## Further reading

- `docs/PROJECT_CONTEXT.md`: full design record (requirements, estimation, schema, APIs, evaluation)
- `CLAUDE.md`: architecture and coding conventions
