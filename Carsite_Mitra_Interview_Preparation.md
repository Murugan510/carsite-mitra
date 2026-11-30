# Carsite Mitra: Interview Preparation

**Purpose:** study material for presenting and defending Carsite Mitra in TheCarSite Senior Frontend Engineer interview (20-minute presentation followed by a 20-minute discussion).

**Sources:** the original *Senior Frontend Engineer – Product Case Study.pdf*, the audited Carsite Mitra source code (after the approved P0/P1 corrections), `README.md`, `CLAUDE.md` and `docs/PROJECT_CONTEXT.md`.

**Labels used throughout:**

| Label | Meaning |
| --- | --- |
| **[Brief]** | Explicitly required or stated by the case-study PDF |
| **[Built]** | Implemented in the code, as it stands today |
| **[Assumption]** | A decision of ours where the brief is silent; label it as such when you speak |
| **[Future]** | What you would do in a production product. It does not exist in the code, so never present it as built |

> Golden rule for the interview: **never claim a production capability that isn't in the code.** The prototype has no backend, no authentication, no real campaign integration and no proof of causal marketing lift. Say so confidently; it's a strength to know where your own boundaries are.

---

## Contents

- [Part A — Product understanding and problem framing](#part-a--product-understanding-and-problem-framing)
- [Part B — Complete product walkthrough](#part-b--complete-product-walkthrough)
- [Part C — Architecture and technical deep dive](#part-c--architecture-and-technical-deep-dive)
- [Part D — Important code walkthrough](#part-d--important-code-walkthrough)
- [Part E — Senior-level technical discussion questions](#part-e--senior-level-technical-discussion-questions)
- [Part F — Product and architecture trade-offs](#part-f--product-and-architecture-trade-offs)
- [Part G — Weaknesses to be ready to defend](#part-g--weaknesses-to-be-ready-to-defend)
- [Part H — 20-minute presentation script](#part-h--20-minute-presentation-script)
- [Part I — 20-minute technical discussion preparation](#part-i--20-minute-technical-discussion-preparation)
- [Part J — Preparation checklist](#part-j--preparation-checklist)
- [Appendix — Numbers and IDs to know](#appendix--numbers-and-ids-to-know)

---

# Part A — Product understanding and problem framing

## A1. The problem TheCarSite is solving **[Brief]**

TheCarSite builds technology for automotive dealers. One of the biggest dealer challenges is **time in inventory**: every unsold vehicle is **tied-up capital**. Dealers need to know which vehicles require attention, understand why they aren't selling, and act in time.

The brief asks for a **"Vehicle Sales Accelerator"** (subtitled *"The 120-Day Vehicle Sales Accelerator"*): a frontend that helps a dealer monitor inventory ageing and act to sell vehicles faster.

**Say it like this:**
> "Unsold stock is money sitting on the forecourt. The product's job is to turn 'we have a lot of old cars' into a short, explainable list of what to do today, and then show whether doing it helped."

## A2. Why inventory ageing matters

- **Capital and holding cost:** each day a vehicle sits, the dealer carries its cost and opportunity cost. *(General domain reasoning; the brief only says "tied-up capital".)*
- **Ageing compounds:** the longer a vehicle sits, the harder it tends to be to sell. That's why the brief's rules escalate the intervention at 60, 90 and 120 days.
- **Attention is scarce:** a dealer group with 150 vehicles across 3 sites can't review every vehicle daily. They need prioritisation.

## A3. The five business questions **[Brief]**

| # | Question | Where Carsite Mitra answers it **[Built]** |
| --- | --- | --- |
| 1 | What vehicles do I currently have in stock? | Dashboard totals; **Stock** list (search, filter, sort, paginate) |
| 2 | Which vehicles are becoming difficult to sell? | Ageing bands on the Dashboard; the Stock **At risk** view lists every in-stock vehicle aged 60+ days |
| 3 | Which vehicles need immediate attention? | Dashboard **Needs attention** queue (definition in A5) |
| 4 | What marketing action should I take? | Rule-based recommendation, channel and stated cost on the vehicle page and in the Stock **Ready to promote** view |
| 5 | Is the action improving the likelihood of selling? | **Insights** (aggregates) and the per-campaign **Outcome** block in Campaigns, built on clearly labelled sample data. They show observed outcomes, *not* causal lift |

## A4. Requirements as I understood them **[Brief]**

- **Context:** 150 vehicles, 3 dealership locations, different makes/models/prices/categories, multiple users with different responsibilities, campaigns triggered at inventory-age thresholds.
- **Illustrative rules** (explicitly *"illustrative… not fixed product requirements"*):

  | Days in stock | Suggested action |
  | --- | --- |
  | 0–59 | Standard listing and monitoring |
  | 60–89 | Social media promotion – €50/day |
  | 90–119 | Enhanced TikTok promotion – €100/day |
  | 120+ | Escalated promotion / additional marketing intervention |

- **A. Inventory overview:** total in stock, average days in stock, vehicles by ageing category, vehicles requiring attention, active campaigns.
- **B. Listing:** search, filters, sorting; registration or stock reference, make, model, price; date added, days in stock; status; recommended next action; open a detail view.
- **C. Detail and action:** inventory history, why flagged, suggested campaign, campaign cost, activate/reject/defer, current campaign status.
- **D. Operational experience:** sold while a campaign is active; reserved; activation fails; data delayed or unavailable; dealer declines; user lacks permission.
- **Technical expectations:** architecture and components; application vs server state; API communication; loading/empty/error/retry; responsiveness at 150 / 1,500 / 15,000 vehicles; accessibility, performance, testing; what to build first.
- **Deliverables:** product experience (prototype), technical approach (architecture diagram plus decisions), working demo of the core inventory experience **and one key workflow**, testing approach, two-week prioritisation.
- **Constraints:** React or Next.js with TypeScript; any UI library; mock APIs allowed; AI tools allowed **but you must explain and defend the implementation**; *"You are not expected to build a complete production application."*

## A5. Assumptions and ambiguities (be explicit about these)

| Ambiguity in the brief | What I decided | Label |
| --- | --- | --- |
| No cost for 0–59 | Shown as "No paid promotion" (it isn't a campaign) | [Assumption] |
| No cost for 120+ | Rule cost stays `null`; the person activating enters a **daily budget** (whole €, ≥ €1), stored on the campaign and used for spend. Nothing invented by the app | [Assumption] (honouring the brief) |
| What "in stock" means | `available` or `reserved`; sold is excluded | [Assumption] |
| How to compute "days in stock" | Whole calendar days from `dateAdded` to today (to the sale date for sold vehicles, read from the append-only history), always derived and never stored | [Assumption] |
| What "average days in stock" means | Mean across in-stock vehicles, one decimal place | [Assumption] |
| What "requires attention" means | **Awaiting a decision:** available, 60+ days, no active campaign, recommendation not rejected or deferred | [Assumption] |
| Reserved vehicle behaviour | Still counts in stock and ageing, but **new activation is blocked**; an already-running campaign is not stopped | [Assumption] |
| Reject vs defer | Rejected = declined (cannot activate). Deferred = postponed (can activate later) | [Assumption] |
| Users and permissions | Three demo roles and a matrix (Part B7) | [Assumption] |
| Dealership names | HSR Layout, Whitefield, Indiranagar (Bengaluru), with prices in € because the brief uses € | [Assumption] |
| Campaign duration | Not specified, so no planned duration or planned total cost; Insights shows only spend to date | [Assumption] |
| "Is it improving likelihood of sale?" | Shown as observed outcomes on sample data with an explicit "not causal" disclaimer | [Assumption] |

## A6. How I translated this into Carsite Mitra

- **Four modules**, each mapped to a question or workflow: Dashboard, Stock, Campaigns, Insights, plus the Vehicle page. Stock has three role-aware **views** (All stock, At risk, Ready to promote), so "what's ageing" and "what to promote" are filters on one vehicle list rather than separate pages.
- **One key workflow, built end to end:** ageing vehicle → why it's flagged → recommended intervention and cost → activate / reject / defer → campaign status and history → failure, retry, conflict.
- **Rules as code:** thresholds and costs live in one file (`src/lib/rules/ageing.ts`); one function decides whether an action is allowed and is used by both the UI and the mock API.
- **Operational scenarios are demoable**: "Mark as reserved / sold" controls and a "Simulate channel activation failure" checkbox.

## A7. What I deliberately excluded and why

| Excluded | Why |
| --- | --- |
| Real backend, database, authentication | The brief: "You do not need to build a backend." Mock API boundary instead |
| Real TikTok or social integrations | Out of scope; activation is simulated, including failures |
| AI/ML recommendations or predictions | The brief's rules are deterministic; explainability matters more than cleverness here |
| CRM, lead management, finance/ERP | Not the problem being solved |
| Invented 120+ cost or process | The brief doesn't specify it; inventing it would be making up business rules |
| Virtualised tables | Pages hold at most 50 rows; pagination is server-side |

## A8. The 120-Day Vehicle Sales Accelerator (the signature feature)

**What it is [Built]:** an explainable recommendation-to-campaign workflow, not a dashboard card.

1. **Detect** vehicles crossing the 60 / 90 / 120-day thresholds (`getAgeingRule`).
2. **Explain** in plain language why a vehicle is flagged (`explainVehicleFlag`), e.g. *"In stock for 60 days with no active campaign, crossing the 60-day threshold for Social media promotion."*
3. **Recommend** the action and channel from the rule configuration, with its **stated cost** (or, for 120+, a daily budget the user enters at activation).
4. **Decide**: an authorised user activates, rejects or defers, with an optional note. Ineligible actions are disabled, with the reason shown.
5. **Execute** through the mock API, which re-validates permission, dealership scope and state, then updates the entities and appends history.
6. **Handle reality:** activation failure → retry (duplicate blocked); reserved → blocked; sold → campaign stopped automatically; permission → 403.
7. **Feed back** into Campaigns (per-campaign outcome) and Insights (aggregates), where outcome indicators are clearly labelled as sample data.

---

# Part B — Complete product walkthrough

> Navigation has four items: **Dashboard, Stock, Campaigns, Insights**. Routes kept their original paths: `/dashboard`, `/inventory`, `/campaigns`, `/performance`; the vehicle page is `/inventory/[id]`. `/` redirects to `/dashboard`. The former Risks and Promote pages are now views inside Stock, and their old URLs are temporary (307) redirects in `next.config.ts`: `/sales-health` → `/inventory?view=at-risk`; `/promote` and `/campaign-opportunities` → `/inventory?view=ready`.

## B1. Dashboard (`/dashboard`)

| | |
| --- | --- |
| **Business purpose** | Instant understanding of stock health; answers Q1–Q3 at a glance (brief section A) |
| **Target user** | All roles; a Sales Manager sees only HSR Layout |
| **Displays** | Vehicles in stock (available · reserved); average days in stock; requiring attention (plus how many reserved are excluded); active campaigns with combined stated daily cost and failed activations; ageing distribution with action and cost per band; **Needs attention** queue (oldest 6); by-dealership comparison; latest active campaigns (6) |
| **Actions** | Refresh; open a vehicle; jump to Stock or Campaigns (the Campaigns link is hidden for roles that can't open it). The queue's "View stock" link opens `/inventory?view=ready`, because the attention queue is a subset of the Ready to promote view |
| **Key rules** | Totals computed in the mock API (`buildDashboardOverview`); attention = `requiresAttention`; only campaigns on in-stock vehicles count |
| **Connects to** | Vehicle page (each queue row); Stock (Ready to promote view); Campaigns |
| **Edge cases** | Loading skeleton; error with retry (never "0 vehicles" on failure); confirmed-empty state; "Updated HH:MM" plus manual refresh |
| **Why this UX** | KPI cards first, then *where* (bands, dealerships), then *what to do* (queue). The queue shows the action and cost inline so the dealer can decide without hunting |

**Seed numbers [Built, Dealer Admin]:** 150 in stock (139 available, 11 reserved); average **57.5** days; bands **90 / 29 / 25 / 6**; **36** requiring attention (4 reserved 60+ excluded); **20** active campaigns at **€1,450/day** combined; **3** failed activations. By dealership: HSR Layout 58 (attention 16), Whitefield 52 (12), Indiranagar 40 (8).

## B2. Stock (`/inventory`): one vehicle list with role-aware views

| | |
| --- | --- |
| **Business purpose** | Brief section B: "What do I have in stock?", searchable and sortable. The same list also answers Q2 (what's ageing, and why) and Q4 (what to promote) through views |
| **Target user** | All roles; a Sales Manager sees only HSR Layout |
| **Displays** | Three view tabs with per-view counts (within the role's dealership scope); stock reference and registration, make/model, manufacturing year and category, dealership, price, date added (All stock only), days in stock (colour-coded band), **one status** per row (Sold, Reserved, Promoting, Activation failed, Available, Rejected, Deferred or Needs decision, from `getRowStatus`), a one-line **next action** (channel · stated cost, from `getNextAction`; none for sold or reserved vehicles), Inspect link. The full "why flagged" explanation is on the vehicle page only, to keep the list scannable. At **120+ days** the next action reads *Escalate · Budget set at activation* and the row offers **Review** instead of one-click Activate, because the budget is entered on the vehicle page (the brief states no cost); the seed keeps only six such vehicles |
| **Actions** | Switch view; search (debounced 250 ms); filter by dealership, status (not in Ready), Decision (At risk only, `recommendationStatus`), ageing band, make; sort by days, price, date, vehicle, stock ref; page sizes 10/20/50. In **Ready to promote** only, and only for roles allowed to act (Dealer Admin, Marketing Manager): **Activate**, **Retry** (shown instead of Activate when the latest campaign failed) and **Cancel** per row. Reject and defer stay on the vehicle page |
| **Key rules** | All filtering, sorting and paging happen in the mock API over the **full dataset** (`queryVehiclesInDb` with a `view` param; membership via `isInStockView`). Every criterion, including the view, lives in the URL; the role's default view is omitted from the URL. Row actions are enabled from server-computed `canActivate` (the same `evaluateRecommendationDecision`) and `canRetryOrCancelCampaign` |
| **Connects to** | Vehicle page; Campaigns and Insights (row actions invalidate every module's cache) |
| **Edge cases** | "No results for current filters" vs an empty view vs an empty dataset; invalid URL params (including an unknown `view`) fall back to defaults; page number clamped to range; changing a filter or view resets to page 1; filters that only make sense in one view are dropped when switching |
| **Why this UX** | URL state makes views shareable and back-button friendly. Below the `xl` breakpoint the table becomes cards with a sort select, and on phones the filters collapse behind a toggle |

**The three views [Built]:**

| View (`?view=`) | Contains | Default for |
| --- | --- | --- |
| **All stock** (`all`) | Every in-stock vehicle; sold only via the status filter | Dealer Admin |
| **At risk** (`at-risk`) | In stock and 60+ days, **including reserved, rejected and deferred** vehicles, with their decision shown | Sales Manager |
| **Ready to promote** (`ready`) | Available, 60+ days, with a recommendation that isn't rejected or deferred. It can include vehicles with an active or failed campaign, so Retry and Cancel live here too | Marketing Manager |

- **Every role sees every view** (`STOCK_VIEWS`); the role only decides which view opens first (`getDefaultStockView`). The Sales Manager sees Ready to promote read-only.
- Set relationships: At risk ⊇ Ready to promote ⊇ requiring attention (the Dashboard queue). Reserved vehicles appear in At risk because they're ageing, but never in Ready to promote.
- The old Risks and Promote summary cards were dropped: the Dashboard already shows those numbers.
- **Code:** one list (`src/features/inventory`), one mock API query (`src/mocks/api/vehicles.ts`, which also returns `facets.views` and `facets.viewCounts`), one URL parser (`features/inventory/utils/search-params.ts`), one pagination component. Row mutations live in `features/inventory/hooks/use-stock-actions.ts`. `src/lib/rules/permissions.ts` holds `STOCK_VIEWS`, `getDefaultStockView` and `canUseStockView`.

**Interview story: "One vehicle list with role-aware views."** It answers brief section B directly (search, filters, sorting and the recommended next action on one listing) and settles the obvious question "aren't Risks and Promote the same list?" Yes: they were the same vehicles with different filters, so they are now views of one list.

## B3. Vehicle page (`/inventory/[id]`)

| | |
| --- | --- |
| **Business purpose** | Brief section C: understand one vehicle and decide what to do |
| **Target user** | All roles (each arrives from their default Stock view); the API enforces dealership scope |
| **Displays** | Overview (price, days in stock, dealership, added date, details); **Risk assessment** card (headline and plain-language explanation, plus the secondary Older Model note); **Recommended intervention** (action, channel, stated cost, previous campaigns and attempts, decision record); **Campaign status and history** (each campaign, its append-only lifecycle events, Retry/Cancel); **Inventory history** (added, price changes, status changes); **Demo scenario controls** (mark reserved / sold) |
| **Actions** | Activate (optionally simulating a failure), Defer, Reject (optional note); Retry a failed activation; Cancel an active campaign; mark reserved/available/sold (Admin and Sales Manager only) |
| **Key rules** | `evaluateRecommendationDecision` decides what's enabled. Activation is blocked when the vehicle is sold, reserved, under 60 days, already active, the recommendation was rejected, or a failed activation awaits retry. Each blocked state shows a visible explanation |
| **Connects to** | "Back to stock" (`/inventory`, which opens the role's default view); feeds Campaigns and Insights |
| **Edge cases** | 404 not found; 403 out-of-scope dealership; 409 conflicts; 503 simulated failure; buttons disabled while a mutation is pending |
| **Why this UX** | Everything needed to decide is on one page; the explanation precedes the action; history builds trust in the recommendation |

## B4. Campaigns (`/campaigns`)

| | |
| --- | --- |
| **Business purpose** | "Understand the current campaign status" (brief section C); manage the lifecycle |
| **Target user** | Dealer Admin, Marketing Manager |
| **Displays** | Summary (total, active, failed, cancelled, stopped, active daily spend); a filterable, sortable, paginated list; a detail card with an **"Outcome (sample data, not causal)"** block (days active, spend to date, enquiries, result: sold N days after activation, running, or not sold) and the append-only campaign history |
| **Actions** | Retry failed; cancel active; filter by status, channel, dealership; search |
| **Key rules** | Status set: `active`, `activation_failed`, `cancelled`, `stopped` ("Stopped (sold)"). The per-campaign outcome comes from `CampaignDetail.performance`, built by the same performance code as Insights |
| **Why this UX** | Per-campaign outcome sits next to that campaign's status and history, where a marketer looks at one campaign; Insights stays about totals |

## B5. Insights (`/performance`)

| | |
| --- | --- |
| **Business purpose** | Q5, answered honestly: what happened after campaigns ran, in aggregate |
| **Target user** | All roles (Sales Manager scoped to HSR) |
| **Displays** | **Aggregates only.** A **"Sample / demo attribution"** disclaimer; active campaigns and spend; sold after activation; observed sale rate (with denominator); average days to sale; funnel (impressions, clicks, enquiries, attributed sales, spend to date, CTR, cost per enquiry, cost per attributed sale); breakdowns by dealership and channel; for roles with Campaigns access, a link to Campaigns for each campaign's history and outcome. There is no per-campaign list on this page |
| **Key rules** | Spend to date = stated daily cost × days active (minimum 1). A sale is attributed only through a converted enquiry on a sold vehicle, at most once per vehicle. Rates are `null` when the denominator is 0 |
| **Seed numbers** | 27 campaigns; 20 active; 4 completed; **2** sold after activation; observed rate **8.3% (2 of 24)**; average **9** days to sale; spend to date **€20,400**; 64,630 impressions; 2,038 clicks; 41 enquiries (all sample data) |
| **Why this UX** | Shows the reporting shape a real product needs, without overclaiming; one place for totals, one place (Campaigns) for each campaign |

## B6. App shell and role switching

- Desktop sidebar; mobile bottom bar with the four items (Dashboard, Stock, Campaigns, Insights, filtered by role). Four items fit the bottom bar, so the old extra **Risks** header link is gone; skip link; "Demo data" badge.
- **Demo role** select in the header (React context, `src/lib/demo-role.tsx`). Switching to a role that can't see the current page redirects to the Dashboard.

## B7. Roles and access [Assumption, Built]

| Module | Dealer Admin | Sales Manager | Marketing Manager |
| --- | :-: | :-: | :-: |
| Dashboard | ✓ | ✓ (HSR only) | ✓ |
| Stock (all three views) | ✓ (opens on All stock) | ✓ (HSR only; opens on At risk) | ✓ (opens on Ready to promote) |
| Vehicle page | ✓ | ✓ (HSR only) | ✓ |
| Campaigns | ✓ | — | ✓ |
| Insights | ✓ | ✓ (HSR only) | ✓ |

Marketing Manager access to Stock restores the original matrix in `docs/PROJECT_CONTEXT.md`, which said Marketing could view inventory.

| Action | Dealer Admin | Sales Manager | Marketing Manager |
| --- | :-: | :-: | :-: |
| Activate campaign (vehicle page, Ready to promote rows) | ✓ | — | ✓ |
| Retry / cancel campaign (vehicle page, Ready rows, Campaigns) | ✓ | — | ✓ |
| Reject / defer recommendation (vehicle page only) | ✓ | ✓ | — |
| Change vehicle status (demo) | ✓ | ✓ | — |

## B8. Recommended live-demo sequence (about 5 minutes)

> Reload the page before presenting: the mock database resets to the deterministic seed. Vehicle IDs are stable; "days in stock" values are relative to the day you load it.

| Step | Do this | Say this |
| --- | --- | --- |
| 1 | **Dashboard** (Dealer Admin) | "150 in stock, 57.5 days average. 36 need a decision now; 4 reserved ones are deliberately excluded. Costs come from the brief; for 120+ the brief gives none, so whoever activates sets a daily budget." |
| 2 | **Stock** (opens on All stock) → point at the three view tabs and their counts → sort by days, filter band 60–89, then copy the URL | "One vehicle list, three views. Filtering runs server-side over the full set; the URL carries the whole query, view included, so this is shareable." |
| 3 | Open **`veh-002` (WFD-001, Skoda Octavia, exactly 60 days, never promoted)** | "It just crossed the 60-day threshold. Here's why it's flagged, the recommended social promotion and its €50/day stated cost." |
| 4 | Tick **Simulate channel activation failure** → **Activate campaign** | "The channel fails. The failure is persisted and visible in history; Activate is now disabled with a reason, so the only path is Retry. That prevents duplicate campaigns." |
| 5 | **Retry activation** | "Now it's active: one campaign record, history shows requested → failed → requested → activated." |
| 6 | **Mark as sold** | "Sold while active: the campaign stops automatically, history is appended, and the vehicle leaves stock metrics." |
| 7 | Switch role to **Sales Manager**, open **`veh-004` (HSR-002, Tata Altroz, 90 days)** | "Sales can reject or defer but not activate. Activate is disabled with the reason, and the mock API would return 403 anyway." **Defer** with a note. |
| 8 | **Back to stock** (opens on **At risk** for the Sales Manager) | "Same list, the Sales Manager's default view, scoped to HSR Layout. The deferred vehicle is still listed as at risk with the status *Deferred*, but it's no longer in the attention queue or in Ready to promote." |
| 9 | Switch to **Marketing Manager** → **Stock** (opens on **Ready to promote**) → **Insights** → a campaign in **Campaigns** | "Marketing lands on the Ready view, which excludes reserved and declined vehicles and has Activate, Retry and Cancel on each row. Insights shows only aggregates with an explicit sample-data disclaimer: 2 sales, so no causal claims. Each campaign's own outcome sits on its Campaigns detail card." |

**Backup scenarios:**
- **Reserved:** `veh-034` (HSR-012, 95 days, reserved, pending) has activation blocked.
- **Upgrade, next band:** `veh-040` (HSR-014, 97 days) runs a Social media campaign (`cmp-006`) that started at 75 days. Stock shows *Upgrade to TikTok · €100/day*; upgrading ends `cmp-006` as **Upgraded** and starts a €100/day TikTok campaign.
- **Upgrade into 120+:** `veh-011` (WFD-004, 182 days) runs TikTok (`cmp-025`). *Upgrade to escalated* asks for a daily budget (try €160); then **Edit budget** to €200 shows the `budget_changed` history entry.
- **Seeded failure:** `veh-007` (HSR-003, 80 days, `cmp-003` failed) shows Retry, not Activate.
- **Cancelled history:** `veh-005` (WFD-002, 119 days, `cmp-002` cancelled).
- **120+ never promoted:** `veh-006` (INR-002, 120 days) shows *Escalate · Budget set at activation* with a **Review** link in the list. On its vehicle page, Activate stays disabled until you enter a daily budget (try €150); the campaign then shows *€150/day · entered budget* and counts towards spend in Insights. Only six 120+ vehicles are seeded.
- **Reserved with a running campaign:** `veh-003` (INR-001, 89 days). Reserving doesn't stop a campaign (open question, Part G).
- **Historical sold examples:** `veh-151`, `veh-152` (stopped campaigns, attributed sales).

---

# Part C — Architecture and technical deep dive

## C1. Project architecture diagram

```mermaid
flowchart TB
  subgraph app["src/app — routing only"]
    L["(app)/layout.tsx → AppShell<br/>(sidebar · header · RoleSwitcher · RouteGuard · MobileBottomNav)"]
    P["route page.tsx (Server Component)<br/>Suspense → feature page"]
  end
  subgraph features["src/features/&lt;module&gt;"]
    FC["components/<br/>feature page (client) + presentational parts"]
    FH["hooks/<br/>TanStack Query queries & mutations"]
    FS["services/<br/>typed async functions (API swap point)"]
    FU["utils/<br/>URL param parse/build"]
  end
  subgraph shared["shared"]
    CUI["components/ui (shadcn) · layout · shared"]
    RULES["lib/rules — ageing · recommendation · permissions · funnel · older-model"]
    QK["lib/query-keys — key factories + invalidation helper"]
    TYPES["types/ — domain & API contracts"]
  end
  subgraph mocks["src/mocks — simulated backend"]
    API["api/*.ts handlers"]
    DB[("db.ts in-memory DB")]
    SEED["seed/create-seed.ts (deterministic)"]
  end
  P --> FC --> FH --> FS --> API --> DB
  SEED --> DB
  FC --> CUI
  FC --> FU
  FH --> QK
  FC --> RULES
  API --> RULES
  features --> TYPES
  API --> TYPES
```

## C2. Request / data flow (Stock list)

```mermaid
sequenceDiagram
  actor U as Dealer
  participant Page as InventoryPage (client)
  participant URL as URL search params
  participant Hook as useInventoryQuery
  participant QC as TanStack Query cache
  participant Svc as inventory-service
  participant API as mock API (queryVehiclesInDb)
  U->>Page: types "creta" / picks filter
  Page->>Page: local draft (useState), debounce 250 ms
  Page->>URL: router.replace(?view=at-risk&search=creta&page=1)
  URL-->>Page: useSearchParams → parseInventorySearchParams (validated; missing view = role default)
  Page->>Hook: params (incl. view and role)
  Hook->>QC: key ["inventory","list",params]
  alt cached & fresh (staleTime 60s)
    QC-->>Page: data
  else miss / stale
    QC->>Svc: getVehicles(params)
    Svc->>API: getVehicles(params)
    API->>API: module + view access + dealership scope → enrich (explanation, canActivate) → view (isInStockView) → filters → sort → paginate
    API-->>QC: {items, total, page, pageSize, facets incl. views + viewCounts} (after ~400 ms)
    QC-->>Page: data (previous page kept as placeholder if same role)
  end
```

## C3. Campaign activation sequence (vehicle page)

```mermaid
sequenceDiagram
  actor M as Marketing Manager
  participant UI as RecommendationPanel / VehicleDetailPage
  participant R as evaluateRecommendationDecision
  participant Mut as useDecideRecommendationMutation
  participant API as decideRecommendationInDb
  participant DB as mock DB
  participant QC as Query cache
  UI->>R: role, vehicle status, days, active?, rec status, failed pending?
  R-->>UI: allowed / reason (button state + visible explanation)
  M->>UI: Activate (idempotency key, optional simulateFailure)
  UI->>Mut: mutate(input) — buttons disabled while pending
  Mut->>API: decideRecommendation(input) (~400 ms)
  API->>API: 404 vehicle? 403 scope? 404 rec? replayed key?
  API->>R: same eligibility check (authoritative)
  alt not allowed
    API-->>Mut: MockApiError 403 / 409 / 422
    Mut->>QC: invalidate all module caches (refetch truth)
  else simulateFailure
    API->>DB: push campaign(activation_failed) + history(requested, failed); rec.campaignId
    API-->>Mut: MockApiError 503
    Mut->>QC: invalidate all → UI shows Retry, Activate disabled
  else success
    API->>DB: push campaign(active) + history(requested, activated); rec → activated
    API-->>Mut: updated VehicleDetail
    Mut->>QC: setQueryData(detail) + invalidate other modules
  end
```

## C4. Role authorisation flow

```mermaid
flowchart LR
  RS["RoleSwitcher<br/>(DemoRoleProvider context)"] --> ROLE((role))
  ROLE --> NAV["Nav: getVisibleNavItems<br/>→ canAccessModule"]
  ROLE --> GUARD["RouteGuard: canAccessRoute(pathname)<br/>→ redirect /dashboard"]
  ROLE --> UIACT["Action buttons: evaluateRecommendationDecision /<br/>canRetryOrCancelCampaign → disabled + reason"]
  ROLE --> KEYS["Query keys include role<br/>(no cross-role cache bleed)"]
  ROLE --> APIREQ["Every mock API call receives role"]
  APIREQ --> MA{"canAccessModule?<br/>(list APIs)"}
  MA -- no --> E403["403"]
  MA -- yes --> SC{"isDealershipInScope?"}
  SC -- no --> E403
  SC -- yes --> ACT{"action permission +<br/>state rules"}
  ACT -- no --> E4xx["403 / 409 / 422"]
  ACT -- yes --> OK["200 + data"]
  MAP[["MODULE_ACCESS · ROLE_PERMISSIONS ·<br/>SALES_MANAGER_ASSIGNED_DEALERSHIPS<br/>(src/lib/rules/permissions.ts)"]] -.-> NAV & GUARD & MA & SC & ACT
```

## C5. Decision-by-decision explanation

Each decision below follows the same order: *problem → why this → alternatives → trade-offs → with a real backend*.

### 1. Next.js App Router, Server Components by default, client feature pages
- **Problem:** routing and layouts; the data pages are highly interactive (URL state, mutations).
- **Why:** route `page.tsx` files are Server Components that render a client feature page inside `<Suspense>`. Next 16 requires a Suspense boundary around `useSearchParams`, and `cacheComponents` is enabled. The vehicle route awaits `params` (a Promise in Next 16) inside an async component.
- **Alternatives:** Pages Router; server-side data fetching with `HydrationBoundary` prefetch.
- **Trade-offs:** no SSR of data, so first paint shows skeletons. That's acceptable for an authenticated operational tool with no SEO need.
- **With a backend [Future]:** prefetch the first page on the server with `queryClient.prefetchQuery` plus `HydrationBoundary`, and add `loading.tsx` / `error.tsx` route boundaries.

### 2. Feature-based folders with a strict dependency direction
- **Problem:** keep modules independent and easy to find.
- **Why:** `features/<module>/{components,hooks,services,utils}`; shared code in `components/`, `lib/`, `types/`; only services and the mock API touch `src/mocks`.
- **Trade-off / honesty:** the earlier violation (Promote importing vehicle-detail services) is gone: folding Promote into Stock removed the `features/promote` folder, and the Ready view's row mutations live in `features/inventory/hooks/use-stock-actions.ts` with their own service calls.

### 3. Mock API boundary (services → mock handlers → in-memory DB)
- **Problem:** no backend, yet we need real async behaviour, latency, errors, permissions and server-side querying.
- **Why:** services are the **single swap point**; handlers behave like a backend (validation, scope, filtering, mutations plus history); `mockResponse()` adds ~400 ms latency and returns a `structuredClone` so callers can't mutate the DB.
- **Alternatives:** MSW (Mock Service Worker); Next.js Route Handlers; JSON server.
- **Trade-offs:** the handlers run in the browser, so data resets on reload and nothing is shared between tabs; "server-side" is simulated.
- **With a backend [Future]:** services call `fetch` with the same typed contracts; handlers become the backend's job; MSW could keep the current handlers for tests.

### 4. TanStack Query for server state
- **Problem:** caching, loading/error states, refetching, mutation lifecycles.
- **Why:** key factories in `src/lib/query-keys.ts`; keys include **every parameter and the role**; `staleTime` 60 s, no refetch on window focus; list queries keep the previous page as placeholder **only for the same role** (role isolation).
- **Alternatives:** Redux Toolkit / RTK Query, SWR, hand-rolled `useEffect` fetching.
- **Trade-offs:** another library to learn; default query retries (3) are not tuned (Part G).
- **With a backend [Future]:** same hooks; tune `retry` (no retry on 4xx); maybe `refetchInterval` for freshness.

### 5. URL search params for list criteria; `useState` for local UI
- **Problem:** shareable, back-button-friendly views; one source of truth for queries.
- **Why:** each feature has `parse…SearchParams` (validates and defaults) and `build…SearchParams`; updates go through `router.replace(..., { scroll: false })`; changing a filter resets the page to 1; the search box keeps a local draft that's debounced into the URL.
- **Alternatives:** a global store; component state only.
- **Trade-off:** parsing and serialisation code per feature. After Risks and Promote became Stock views, only two features keep their own copy (Stock and Campaigns), down from four.

### 6. Current-state entities plus append-only history (not event sourcing)
- **Problem:** an audit trail and timelines without event-sourcing complexity.
- **Why:** reads come from `Vehicle`, `Recommendation`, `Campaign`; every mutation also appends an `InventoryHistoryRecord` or `CampaignHistoryRecord` in the same handler.
- **Alternatives:** full event sourcing (rebuild state by replaying events); no history at all.
- **Trade-offs:** history could drift from state if a code path forgets to append. In a real system both writes happen in one transaction.

### 7. A single eligibility function shared by UI and API
- **Problem:** the UI and backend disagreeing about what's allowed.
- **Why:** `evaluateRecommendationDecision` returns `{ allowed, reason, errorStatus }`. The UI uses it to disable buttons and explain why; the mock API uses it to reject requests (403/409/422).
- **With a backend [Future]:** the backend owns the rules. The frontend could fetch an `allowedActions` list per vehicle, or keep a shared rules package, but the server stays authoritative.

### 8. Role access and dealership scoping
- **Why:** `MODULE_ACCESS` (module visibility), `STOCK_VIEWS` / `getDefaultStockView` (Stock views and each role's default), `ROLE_PERMISSIONS` (actions) and `SALES_MANAGER_ASSIGNED_DEALERSHIPS` (scope) live in one file and are used by the nav, the route guard, the action buttons and the mock APIs.
- **Honesty:** the role is a client-side demo switch; there's no authentication. In production, identity and claims come from the auth provider and the backend enforces everything.

### 9. Error handling and loading states
- `MockApiError` carries an HTTP-style `status`. Feature pages render: skeleton (with `role="status"` text); `QueryErrorState` with **Try again**; empty vs no-results states; 403/404 specific messages on the vehicle page; mutation errors as `role="alert"`; "Updated HH:MM" plus Refresh on the Dashboard.
- **Never misleading:** a failed request shows an error, never "0 vehicles".

### 10. Testing strategy
- **Built:** 164 Vitest tests (21 files) on pure rules, mock API behaviour (including the Stock views, in `src/mocks/api/vehicles.test.ts`), URL parsing, query keys and invalidation.
- **Not built [Future]:** component tests (React Testing Library), end-to-end tests (Playwright), automated accessibility checks (axe).

---

# Part D — Important code walkthrough

> For each item: **file → function → what it does → flow → why → likely questions → a 20-second verbal answer.**

### D1. Ageing calculation
- **File:** `src/lib/rules/ageing.ts`, functions `AGEING_RULES`, `getDaysInStock`, `getAgeingRule`.
- **What:** `AGEING_RULES` is the only place thresholds, labels, channels and costs live. `getDaysInStock(dateAdded, now)` converts both dates to calendar days (UTC midnight of local dates) and returns whole days, never negative. `getAgeingRule(days)` walks the rules from highest to lowest `minDays`.
- **Snippet:**
  ```ts
  export function getDaysInStock(dateAdded: IsoDate, now: Date): number {
    const diff = isoDateToUtcMs(toIsoDate(now)) - isoDateToUtcMs(dateAdded);
    return Math.max(0, Math.round(diff / MS_PER_DAY));
  }
  ```
- **Why:** calendar-day semantics avoid time-of-day and daylight-saving bugs; deriving the value means it can never go stale.
- **Questions:** *Why not store days in stock?* *What about time zones?* *How are boundaries tested?*
- **Verbal:** "Days in stock is always derived from the date added, as whole calendar days, so there's nothing to keep in sync. For a sold vehicle the count stops at the sale date, which comes from the history record, not a stored field. Thresholds live in one config array, and tests pin 59/60, 89/90 and 119/120. Time zones are handled by comparing calendar dates rather than timestamps; in production I'd use the dealership's time zone."

### D2. Recommendation evaluation and explanation
- **File:** `src/lib/rules/recommendation.ts`, functions `explainVehicleFlag`, `describeCampaignLifecycle`.
- **What:** returns `{ flagged, headline, detail }` in plain language for each state: sold, under 60 days ("N days remaining"), active campaign, reserved, rejected or deferred suffixes, and 120+ never promoted ("First-time intervention overdue").
- **Why:** explainability. The dealer must understand *why* before acting (the brief says "see why it has been flagged").
- **Verbal:** "The recommendation engine is deliberately deterministic. Every flag comes with a sentence built from the same rule config, so the explanation can never disagree with the decision."

### D3. Eligibility (the heart of the workflow)
- **File:** `src/lib/rules/recommendation.ts`, function `evaluateRecommendationDecision`.
- **Order of checks:** sold → 409; under 60 days → 422; for **activate**: no permission → 403, reserved → 409, active or already activated → 409, **failed activation pending → 409 ("Retry that campaign instead")**, rejected → 409; deferred is **allowed**. For **reject/defer**: no permission → 403; already active → 409.
- **Used by:** `recommendation-panel.tsx` (UI), `vehicle-detail.ts` (`decideRecommendationInDb`, authoritative) and `vehicles.ts` (`queryVehiclesInDb` computes `canActivate` per row for the Ready to promote view).
- **Questions:** *Why put the permission check before the state checks?* (The user learns first what they can't do, regardless of state.) *Why 409 vs 422?* (409 = conflicts with current state; 422 = the business rule isn't met yet.)
- **Verbal:** "One pure function decides every action. The UI calls it to disable buttons and show the reason; the mock API calls it again so the UI can't be bypassed. It returns an HTTP-style status so the error contract stays consistent."

### D4. Reserved and sold handling
- **Files:** `src/mocks/api/vehicles.ts` (`markVehicleSoldInDb`), `src/mocks/api/vehicle-detail.ts` (`updateDemoVehicleStatusInDb`).
- **Sold:** sets the status, appends `status_changed`, and **stops every active campaign** (`status: "stopped"`, `endedAt`, a `stopped` history record). Selling an already-sold vehicle → 409; sold vehicles can't be reopened (409).
- **Reserved:** status change plus history. It **does not** stop a running campaign; it only blocks new activation and retry.
- **Verbal:** "Selling is terminal: running campaigns stop automatically and the history explains why. Reserving is reversible, so I block new spend but don't kill a running campaign. That's an assumption I'd confirm with the business."

### D5. Campaign activation
- **File:** `src/mocks/api/vehicle-detail.ts`, function `decideRecommendationInDb`.
- **Flow:** find vehicle (404) → scope (403) → find recommendation (404) → idempotency key already processed? return current state → eligibility → record the key → on activate: create a campaign with `dailyCostEur` from the current rule, append `activation_requested`, then either the **failure path** (campaign `activation_failed`, history `activation_failed`, `rec.campaignId` set, throw 503) or **success** (history `activated`, recommendation → `activated`). Reject/defer only update the recommendation.
- **Verbal:** "The handler re-validates everything the UI already checked, writes the campaign and history together, and returns the authoritative vehicle state, which the UI writes straight into its cache."

### D6. Retry and cancellation
- **Files:** `retryCampaignInDb`, `cancelCampaignInDb` in `src/mocks/api/vehicle-detail.ts`.
- **Retry:** permission (403) → campaign exists (404) → scope (403) → must be `activation_failed` (409) → vehicle not sold or reserved (409) → no other active campaign (409) → append `activation_requested` → (optional simulated failure 503) → campaign `active`, history `activated`, recommendation `activated`.
- **Cancel:** permission → scope → must be `active` (409) → `cancelled` plus `endedAt` plus history → the linked recommendation returns to `pending`, so the vehicle re-enters the attention queue.
- **Verbal:** "Retry reuses the failed campaign record instead of creating a new one, so a failure ends in exactly one outcome. Cancel puts the recommendation back to pending, because the vehicle still needs a decision."

### D7. Campaign history
- **Types:** `src/types/domain.ts`: `CampaignHistoryRecord` (`activation_requested | activated | activation_failed | cancelled | stopped`) and `InventoryHistoryRecord` (`added_to_stock | price_changed | status_changed`, a discriminated union).
- **Verbal:** "History is append-only and typed as discriminated unions, so the timeline UI can narrow on `type` safely."

### D8. Dashboard aggregation
- **File:** `src/mocks/api/dashboard.ts`, function `buildDashboardOverview(db, now, role)`.
- **Flow:** scope dealerships → in-stock vehicles with days and rule → active campaigns **only on in-stock vehicles** → attention via `requiresAttention` (with recommendation status) → band counts, dealership summaries, top-6 queue, latest-6 campaigns, totals (including `reservedBlockedCount`).
- **Tested:** band totals = in stock; dealership sums = group totals; Stock list total = Dashboard in-stock total (scope test).
- **Verbal:** "The Dashboard receives aggregates, not records, which is exactly what you want at 15,000 vehicles."

### D9. "Requires attention"
- **File:** `src/lib/rules/ageing.ts`, function `requiresAttention`.
  ```ts
  return input.status === "available" &&
    input.daysInStock >= PROMOTION_THRESHOLD_DAYS &&
    !input.hasActiveCampaign &&
    input.recommendationStatus !== "rejected" &&
    input.recommendationStatus !== "deferred";
  ```
- **Verbal:** "Ageing, attention and eligibility are three different sets. Every in-stock 60+ vehicle is ageing and shows in the At risk view. Attention means it's still awaiting a decision. Eligibility is whether *this user* can activate *now*."

### D10. Performance and attribution
- **Files:** `src/lib/rules/funnel.ts` (`calculateCampaignSpendEur`, `computeCampaignFunnel`, `aggregateFunnels`), `src/mocks/api/performance.ts` (`buildPerformanceOverview`).
- **Rules:** spend to date = `dailyCostEur × max(1, daysActive)`, or 0 when the cost is null or the campaign failed. Enquiries count only when campaign, vehicle and dealership all match. A converted enquiry attributes a sale only if the vehicle is sold, once per vehicle (a shared `Set`). "Sold after activation" = stopped campaign on a sold vehicle. Observed sale rate = sold ÷ (active + cancelled + stopped). Every rate is `null` on a zero denominator.
- **Where it shows:** Insights renders the overview (aggregates only). The per-campaign figures (`getCampaignPerformanceDetailInDb`) are returned as `CampaignDetail.performance` and shown in the Campaigns detail card's "Outcome (sample data, not causal)" block.
- **Honesty:** sample funnel numbers; 2 sales; the overview attributes in processing order, while the per-campaign outcome uses a fresh set; no control group, so no causality.
- **Verbal:** "Insights shows the *shape* of the reporting a real product needs. The numbers are sample data, the attribution is a simple last-touch enquiry rule, and the page says so. Proving lift needs a holdout or matched comparison."

### D11. Role and resource-level authorisation
- **File:** `src/lib/rules/permissions.ts`: `MODULE_ACCESS`, `canAccessModule`, `canAccessRoute`, `STOCK_VIEWS`, `getDefaultStockView`, `canUseStockView`, `ROLE_PERMISSIONS`, `getAllowedDealershipIds`, `isDealershipInScope`.
- **Enforced in:** `route-guard.tsx`, `role-switcher.tsx`, `nav-items.ts`; mock list APIs (`vehicles` checks module and view access, `campaigns` checks module access → 403); every detail and mutation handler checks dealership scope. Row actions in the Ready view render only for roles with activate or retry/cancel permission.
- **Verbal:** "Hiding a link isn't security. The same access table drives the nav, the route guard and the API. In this demo the 'API' is in the browser, so it's a demonstration of where enforcement belongs, not real security."

### D12. Query invalidation
- **File:** `src/lib/query-keys.ts`, function `invalidateAfterCampaignOrVehicleChange(queryClient, except?)`.
- **Used by:** vehicle-detail hooks (`setQueryData` on success, then invalidate everything else), Stock row actions (`use-stock-actions.ts`) and Campaigns hooks (invalidate everything on success *and* error).
- **Why on error too:** a 503 still changed authoritative state (a failed campaign was persisted), and a 409 means our cached view was stale.
- **Verbal:** "Mutations touch stock, campaigns and metrics, so I invalidate every module's cache after success or failure, but I write the vehicle response directly, since it's authoritative. That's simple and correct; at scale I'd narrow it."

### D13. URL-driven filters and pagination
- **Files:** `src/features/inventory/utils/search-params.ts` (`parseInventorySearchParams`, `buildInventorySearchParams`, `hasActiveInventoryFilters`), `src/features/inventory/components/inventory-page.tsx`.
- **Flow:** `useSearchParams` → parse (allow-lists for enums, page/limit validation, defaults) → query. The `view` param is validated too: an unknown or disallowed view falls back to the role's default (`getDefaultStockView`), and the default view is omitted from the URL. Updates go through `router.replace`. Search is debounced at 250 ms; changing a filter, view or page size resets to page 1; switching view drops filters that don't apply to it (e.g. Decision outside At risk); the API clamps out-of-range pages.
- **Redirects:** the old `/sales-health`, `/promote` and `/campaign-opportunities` URLs are 307 redirects in `next.config.ts` (`redirects()`) to `/inventory?view=at-risk` or `?view=ready`, so bookmarks keep working.
- **Verbal:** "The URL is the single source of truth for list criteria, including which view you're on; parsing is defensive, so a hand-edited URL can't break the page."

---

# Part E — Senior-level technical discussion questions

> Format: **Q** · *Testing:* what the interviewer is probing · **Answer** · *Follow-up* · *Weak answer misses*.

## React

**E1. How did you split state across the vehicle page?**
*Testing:* state ownership.
**Answer:** "Server state (the vehicle detail) lives in TanStack Query, keyed by vehicle and role. Mutation state (pending/error) lives in `useMutation`. Purely local UI state, like the decision note and the simulate-failure checkbox, is `useState` inside `RecommendationPanel`. I never copy query data into `useState`; derived values like eligibility are computed during render."
*Follow-up:* "Why is the idempotency key in a `useRef`?" → it must survive re-renders without causing them, and it's reset when the mutation settles.
*Weak answer misses:* the server-vs-client state distinction; derived state.

**E2. Show me a reusable component and how you kept it presentational.**
**Answer:** "`InventoryTable` takes items, sort state and an `onSortChange` callback. It has no queries and no URL access. The page owns fetching and URL updates. The same applies to `AttentionQueue`, which gets its `stockHref` from the page rather than deciding where to link itself, and to the Dashboard's `showCampaignsLink`, which the page computes from the role."
*Follow-up:* "Is a boolean prop like that a smell?" → acceptable at one or two flags; with more, I'd pass a render slot.
*Weak answer misses:* the container/presentational boundary.

**E3. Custom hooks: what do yours encapsulate?**
**Answer:** "`useVehicleDetailQuery` adds the role to the key; the mutation hooks share an invalidation strategy, so components only call `mutate`. Hooks hide caching policy from the UI."

**E4. Where would memoisation help or hurt here?**
*Testing:* judgement over reflex.
**Answer:** "Pages render at most 50 rows, and the work is light: badges and formatting. I didn't add `useMemo`/`memo`, because it adds complexity without a measured problem. If profiling showed the eligibility computation or a large list re-rendering, I'd memoise the row component first. React Compiler is an option later."
*Weak answer misses:* "measure first".

**E5. Rendering performance with 15,000 vehicles?**
**Answer:** "The browser never holds 15,000 rows: the API pages, filters and sorts. The client renders at most 50 rows, so virtualisation isn't needed. The Dashboard gets aggregates."

## JavaScript and TypeScript

**E6. Explain the debounce in the Stock search.**
*Testing:* closures, effects, timers.
**Answer:** "An effect watches the draft input; it schedules `setTimeout` for 250 ms and returns `clearTimeout` as cleanup, so every keystroke cancels the previous timer. The closure captures the current params; when it fires, it writes the URL with page 1."
*Follow-up:* "What's the race risk?" → stale closures over `params`; mitigated because the effect depends on `[searchInput, params]`.

**E7. Promises and the event loop in `mockResponse`.**
**Answer:** "`await delay(400)` schedules a macrotask timer; the async function resumes on a microtask after it resolves. `structuredClone` returns a deep copy so the UI can't mutate the DB. Errors thrown in handlers become rejected promises that TanStack Query turns into `error`."

**E8. How do you use union types and narrowing?**
**Answer:** "`VehicleStatus`, `CampaignStatus` and `AgeingCategory` are string-literal unions, not enums. `InventoryHistoryRecord` is a discriminated union on `type`, so the timeline narrows to `fromEur/toEur` or `from/to`. `MODULE_ACCESS` uses `as const satisfies Record<…>` to keep literal keys while checking the shape."
*Follow-up:* "Why not enums?" → unions are erased at runtime, are easier to serialise, and work well with allow-list parsing.

**E9. Error handling: how does a 409 reach the user?**
**Answer:** "The handler throws `MockApiError(message, 409)`. The mutation's `onError` invalidates caches so the UI refetches the truth, and the panel renders the message in a `role="alert"` box. The vehicle page also branches on `error.status` for 403 and 404 screens."

## Next.js

**E10. Server vs Client Components in your app?**
**Answer:** "Route pages and layouts are Server Components. Feature pages are client components because they use `useSearchParams`, TanStack Query and mutations. With `cacheComponents` on, client components using `useSearchParams` must sit under `<Suspense>`, which each route page provides."
*Follow-up:* "Why not fetch on the server?" → the data source is a browser-side mock; with a real API I'd prefetch and hydrate.

**E11. Routing and layouts?**
**Answer:** "A route group `(app)` shares `AppShell` (navigation, role switcher, route guard). `/` is a redirect page to `/dashboard`; the retired `/sales-health`, `/promote` and `/campaign-opportunities` routes are 307 redirects in `next.config.ts` into Stock views, so their page files were deleted. The dynamic `/inventory/[id]` awaits `params` as a Promise; the build marks it as partially prerendered."

**E12. Loading and error boundaries?**
**Answer (honest):** "I handle async states inside feature pages (skeleton, error with retry, empty) rather than with `loading.tsx` / `error.tsx`. That was deliberate because the data is fetched on the client. With server fetching I'd add route-level boundaries."

## Frontend architecture

**E13. Why a service layer if it's just a pass-through?**
**Answer:** "It's the seam. Components and hooks depend on typed functions like `getVehicles(params)`. Swapping the mock for `fetch` changes one file per feature, and tests can target the mock handlers directly."

**E14. How do you keep business logic out of components?**
**Answer:** "Rules live in `src/lib/rules`: pure, typed, unit-tested. Components format and render. The 120+ cost text, for example, comes from `formatDailyCost(rule.dailyCostEur)`, not a hard-coded string."

**E15. Query keys and cache invalidation strategy?**
**Answer:** "Factories per module; keys include all params and the role. After any vehicle/recommendation/campaign mutation, one helper invalidates every module. On success, the vehicle detail is written from the response rather than refetched."
*Follow-up:* "Isn't invalidating everything wasteful?" → only active queries refetch; inactive ones are marked stale. At larger scale I'd target keys per entity.

## System design

**E16. 150 vs 1,500 vs 15,000 vehicles?**
**Answer:** "The contract doesn't change: paged, server-filtered results with a bounded page size of 10/20/50. At ~2 KB per record (an illustrative estimate) the full dataset is 0.3 / 3 / 30 MB, which is why we never ship it. On a real backend: indexes on dealership, status, date added and make; full-text search for free text; cursor pagination if offsets get slow."

**E17. Two marketers click Activate on the same vehicle at once?**
*Testing:* concurrency, idempotency.
**Answer:** "In the demo, buttons disable while pending, and the handler rejects a second activation with 409 because an active campaign now exists. A failed activation also blocks a fresh one. Honestly, the idempotency key is regenerated per attempt, so the real protection is the server-side state check. **[Future]** A real backend needs a unique constraint (one active campaign per vehicle) or row lock, plus idempotency keys stored server-side with the original response for replay."

**E18. Data consistency between state and history?**
**Answer:** "Each handler updates the entity and appends history together. In the in-memory DB that's naturally atomic. **[Future]** use one database transaction, or an outbox if events go to other services."

**E19. API failures and retries?**
**Answer:** "Queries show an error with Try again; mutations show the message and refetch. Simulated activation failures persist a failed campaign that can be retried. **[Future]** turn off automatic retries for 4xx (today TanStack's default of 3 applies), use exponential backoff for 5xx, and show 'last updated' timestamps for stale data."

**E20. Authorisation?**
**Answer:** "Three layers in the demo: nav visibility, route guard, API checks for module, scope and action, all from one table. But the role is a client-side switch, so it's not security. **[Future]** use auth-provider claims, server-enforced policies and per-dealership row-level filters."

**E21. Observability and production readiness?**
**Answer [Future]:** "Error tracking (e.g. Sentry) with mutation context; structured logs for activation attempts; Web Vitals; feature flags for rule changes; audit export from the history tables."

## Testing

**E22. What do your tests cover and why there first?**
**Answer:** "164 unit tests on the riskiest logic: ageing boundaries, eligibility (permissions, reserved, sold, duplicate, failed-activation retry, reject vs defer), mock API querying, Stock views and scoping, data reconciliation, URL parsing and invalidation. Business rules break silently, so they're tested first."
*Follow-up:* "What's missing?" → component tests, end-to-end, accessibility automation.

**E23. How would you test the activation flow end to end?**
**Answer [Future]:** "Playwright: open `veh-002` → tick simulate failure → Activate → assert the alert, Activate disabled and Retry visible → Retry → assert active plus history → Mark as sold → assert stopped. Plus RTL tests for `RecommendationPanel` states with a mocked service."

**E24. Accessibility testing?**
**Answer:** "Built in: semantic tables with `scope` and `aria-sort`, labelled controls, a skip link, `aria-current` in navigation, `role="status"` / `"alert"` live regions, focus-visible rings, `aria-expanded` on the filter toggle. **[Future]** axe in CI, keyboard-only and screen-reader passes, contrast checks on the ageing colours."

---

# Part F — Product and architecture trade-offs

**Why this architecture?**
"It mirrors how I'd build the real product: features own their UI and data hooks, services are the API seam, and the rules are pure and shared. The mock API lets me demonstrate server-side querying, permissions and failures without pretending to have a backend."

**Why TanStack Query instead of Redux?**
"Nearly all of the state here is *server* state: cache, staleness, refetching, mutations. TanStack Query handles that natively. The only client state is the demo role (context), local UI state (`useState`) and list criteria (URL). A global store would duplicate the server cache and invite inconsistency."

**Why mock APIs?**
"The brief allows them and says no backend is needed. A mock *API* rather than mock *arrays in components* keeps the contracts realistic: pagination, 403/409/503, latency. Replacing it touches only the services."

**Why views inside Stock, not separate Risks and Promote pages?**
"They were the same vehicles with different filters and different owners. 'What's ageing and why' (At risk, including reserved and declined vehicles) and 'what should marketing act on now' (Ready to promote, excluding them) are now views of one Stock list. The role picks the default view: Sales opens on At risk, Marketing on Ready to promote. That answers brief section B directly, gives one list, one query, one URL parser and one pagination component instead of three copies, and removed a cross-feature import."
- **What I gave up:** the Risks and Promote summary cards (the Dashboard already shows those numbers); the per-row explanation is reduced to one line in the list (the full explanation stays on the vehicle page); and Marketing now sees Stock, which restores the original matrix in `PROJECT_CONTEXT.md` but widens what that role can browse.
- **Kept safe:** row actions appear only in the Ready view and only for roles allowed to act, and the API still re-checks every action. Old URLs redirect, so links don't break.

**Why a rule-based recommendation engine?**
"The brief gives deterministic thresholds. Rules are explainable, testable and auditable; an AI ranking would need data we don't have and would be hard to justify to a dealer. **[Future]** a model could re-rank *within* a band, but the explanation layer stays."

**Why is Older Model a separate signal?**
"It's a demo assumption (5+ years since manufacture), not part of the brief, and with this seed it flags most of the stock (104 of 150). So it's only secondary context on the vehicle page, kept apart from the brief's ageing rules so it can't distort the attention queue. If I had less time, it's the first thing I'd cut."

**Why are reserved vehicles excluded from promotion queues?**
"A reserved vehicle has a likely buyer; spending on promotion is probably wasted and could cause conflicts. It still counts in stock and ageing, and appears in the At risk view (but not in Ready to promote). Whether a *running* campaign should pause on reservation is an open business question; today it continues."

**How do you handle a vehicle sold during an active campaign?**
"Selling is terminal: the handler stops every active campaign, appends a `stopped` history record, and the vehicle leaves stock metrics. Retry and activation return 409 for sold vehicles."

**How do you prevent duplicate campaign activation?**
"Buttons disable while pending; the server-side check blocks activation if a campaign is active **or** a failed activation awaits retry; retry reuses the failed record. **[Future]** a database uniqueness constraint plus persisted idempotency keys."

**How do you measure whether marketing improved sales?**
"Today: observed outcomes on sample data (sold after activation, days to sale, funnel) with an explicit disclaimer, as aggregates in Insights and per campaign on the Campaigns detail card. Properly: a holdout or matched-control comparison by band and dealership, time-to-sale survival analysis, and attribution agreed with the business. With 2 sales, the honest answer is 'we can't tell yet'."

**What changes when the backend arrives?**
"Services call `fetch`; handlers move server-side; role comes from auth; tune retry; server prefetch and hydration; route-level loading/error boundaries; optimistic updates only where safe; the eligibility rules are owned by the backend."

**What would you build in the first two weeks?**
"Week 1: foundation, shell, API contract, Dashboard, Stock with URL state. Week 2: vehicle page and the activation workflow with failure, conflict and permission states, Campaigns, basic Insights, tests, and a responsive and accessibility pass." *(That's also the order this project followed.)*

**What would you remove if scope were reduced?**
"In order: the Older Model signal, the impressions/clicks funnel, the Insights breakdowns, then the Ready view's row actions, leaving activation on the vehicle page only. I'd keep the Stock → vehicle → decision → campaign vertical slice and the failure/conflict handling."

---

# Part G — Weaknesses to be ready to defend

| Weakness | Honest explanation |
| --- | --- |
| **The "API" runs in the browser** | It demonstrates contracts and enforcement placement, not real security or performance. Data resets on reload. |
| **No authentication; the role is a dropdown** | Deliberate for a demo. All checks are centralised so a real identity layer replaces the role source only. |
| **Idempotency is in-memory** | Activation and upgrade keep one key per attempt (in a ref) and the mock API returns the current state for a replayed key. Keys are never expired, and real protection needs a DB constraint (one active campaign per vehicle). |
| **Attribution is simplistic** | Last-touch converted enquiry; 2 sales; overview vs detail can differ for multi-campaign vehicles; no control group. Labelled "sample / demo attribution". |
| **Funnel numbers are sample data** | Impressions, clicks and enquiries are seeded, not measured. |
| **The sale-rate denominator includes active campaigns** | Running campaigns haven't had time to convert, so the rate is understated. It's labelled "observed" and shown with its denominator. |
| **Reserving doesn't stop a running campaign** | An assumption (`veh-003` shows it). Needs business confirmation. |
| **A single recommendation per vehicle** | One recommendation per vehicle. While undecided it follows the current band (`alignRecommendationWithBand`), and activation takes type and cost from that band, or from a higher tier chosen for an urgent case. A long-lived real system might keep a recommendation history per band. |
| **Query retries** | Fixed: `shouldRetryQuery` (`src/lib/query-client.ts`) skips retries for 400–499, so 403/404 show at once; transient failures retry at most twice. |
| **No route-level `loading.tsx` / `error.tsx`** | Async states are handled in feature pages because fetching is client-side. |
| **Duplication** | Pagination, URL-param parsing and debounce still exist twice (Stock and Campaigns). Folding Risks and Promote into Stock removed the other two copies and the Promote → vehicle-detail cross-feature import. |
| **One list carries three jobs** | The Stock page now branches on the view (columns, filters, row actions), and the list shows one status and one next-action line; the full explanation needs a click into the vehicle page. Covered by mock API view tests, but there are no component tests for the view-specific UI yet. |
| **Testing gaps** | Strong unit coverage; no component, end-to-end or automated accessibility tests yet. |
| **Responsive scope** | Stock and Dashboard adapt to mobile; the Campaigns and Insights tables scroll horizontally on small screens. |
| **Overbuilt areas** | The Older Model signal and the full funnel go beyond the brief. Kept secondary and labelled; first candidates to cut. |
| **Built with AI assistance** | The brief allows it; I can explain every decision, rule and file listed in Part D. |

**Line to use:** *"I'd rather show a small system that's honest about its limits than a big one that overclaims. Each of these has a clear production path."*

---

# Part H — 20-minute presentation script

> Speak, don't recite. Keep the demo moving; don't open code unless asked.

## 0:00–3:00 — Problem understanding and assumptions (3 min)

**Show:** a title slide or the Dashboard.

- "TheCarSite's dealers lose money while vehicles sit unsold. The brief asks for a 120-Day Vehicle Sales Accelerator that answers five questions: what's in stock, what's getting hard to sell, what needs attention now, what to do, and whether it worked."
- "The rules are illustrative: 60, 90 and 120-day thresholds with €50 and €100 per day for the first two. The brief gives **no cost for 120+**, so I don't invent one: whoever activates it enters a daily budget, which is stored on the campaign and audited in its history."
- Key assumptions (one line each): in stock = available or reserved; days in stock derived as calendar days; attention = awaiting a decision; reserved blocks new spend; three demo roles; three Bengaluru dealerships.

**Transition:** *"With those assumptions pinned down, here's how I shaped the product."*

## 3:00–7:00 — Product and UX decisions (4 min)

**Show:** the navigation, then briefly each module.

- "Four modules, each tied to a question: Dashboard for the overview, Stock for the listing, Campaigns for status and each campaign's outcome, Insights for aggregate outcomes."
- "**One vehicle list with role-aware views.** Stock has All stock, At risk ('what's ageing and why') and Ready to promote (marketing's queue, with Activate, Retry and Cancel on each row). Every role can open every view; the role just picks where you land."
- "I separated **ageing**, **attention** and **eligibility**: every in-stock 60+ vehicle is at risk; attention means awaiting a decision; eligibility depends on who you are and the vehicle's state."
- "Roles reflect the brief's 'different responsibilities': sales can reject or defer, marketing activates, the admin can do both. The Sales Manager only sees HSR Layout."
- "Explain before act: every flag has a plain-language reason, and every disabled button says why."

**Avoid:** listing every column; colour choices.

**Transition:** *"Let me show the key workflow end to end."*

## 7:00–12:00 — Working demonstration (5 min)

Follow **B8 steps 1–7** (step 8–9 if time allows). Narrate the *why* in a sentence each:
- Failure → "persisted, visible, retry is the only path: no duplicates."
- Sold → "terminal: campaign stops automatically, history explains it."
- Sales Manager → "disabled with a reason, and the API would refuse anyway."

**Transition:** *"Under the hood, here's how it's put together."*

## 12:00–17:00 — Frontend architecture and technical decisions (5 min)

**Show:** the architecture diagram (C1), then optionally `src/lib/rules/recommendation.ts`.

- "Next.js App Router: route pages are Server Components that render client feature pages under Suspense. Data is fetched client-side through TanStack Query: this is an authenticated tool with no SEO need."
- "Data flow: component → hook → service → mock API → in-memory DB. **Services are the swap point** for a real backend."
- "State: server state in TanStack Query with role-aware keys; list criteria in the URL; local UI state in `useState`; no global store."
- "One eligibility function powers both the buttons and the API's 403/409/422 checks, so UI and backend can't disagree."
- "History: current-state entities plus append-only history records. Not event sourcing: simpler, still auditable."
- "Scale: server-side filtering and paging, 50 rows max, aggregates for the Dashboard. 15,000 vehicles changes the backend's indexing, not the frontend contract."
- "Testing: 164 unit tests on the rules and mock API, including boundary days, the Stock views and every conflict path."

**Avoid:** walking through shadcn/Tailwind setup or every file.

**Transition:** *"Finally, what I'd do differently with more time."*

## 17:00–20:00 — Trade-offs, limitations and next steps (3 min)

- Limitations (say them first): in-browser mock API, no auth, sample attribution with 2 sales, idempotency relies on server state checks, no end-to-end tests yet.
- Next steps: real API plus auth claims; server prefetch; tuned retries; Playwright end-to-end and axe; database constraint for one active campaign per vehicle; proper lift measurement with a holdout.
- Close: *"The core is the vertical slice from an ageing vehicle to a decision to a campaign, with the messy cases handled. I kept the rest secondary and labelled. Happy to dig into any part."*

---

# Part I — 20-minute technical discussion preparation

## Likely opening questions
1. "Walk me through what happens when I click Activate."
2. "Why TanStack Query and not Redux?"
3. "How does this behave with 15,000 vehicles?"
4. "How do you handle permissions?"
5. "What would change with a real backend?"

## Deep technical follow-ups
- Query keys including the role, and why placeholder data is kept only for the same role.
- Why invalidate on error as well as success.
- How `useSearchParams` interacts with Suspense and `cacheComponents` in Next 16.
- Why the vehicle route awaits `params`.
- Calendar-day calculation and time zones.

## Architecture challenges
- "Your 'server-side' filtering runs in the browser. Isn't that misleading?" → It's labelled a mock; the *contract* is server-side and the client never filters the full set itself.
- "Isn't the service layer pointless?" → It's the seam for backend swap and testing.
- "Feature boundaries: did you break them anywhere?" → There was one (Promote importing vehicle-detail services). It disappeared when Promote became a Stock view with its own row-action hook.
- "Aren't Risks and Promote the same list?" → Yes, which is why they're now views of Stock: one query, one URL parser, one pagination component, and the role picks the default view.

## Business-rule challenges
- "Why can deferred be activated but rejected can't?"
- "Why exclude deferred from the attention queue?" → a decision is recorded; it stays visible in the At risk view, and it can still be activated from the vehicle page.
- "What's the 120+ action and cost?" → unspecified in the brief; I'd ask the business.
- "Should reserving pause a running campaign?" → open question.

## Edge-case scenarios
- Sold during campaign · reserved then unreserved · activation fails twice · cancel then re-activate · Sales Manager opens a Whitefield vehicle URL (403) · invalid URL params (including `?view=`) · an old `/promote` bookmark (redirects to the Ready view) · zero-denominator rates · a failed request vs zero stock.

## The 20 questions you must answer confidently (priority order)

| # | Question | Where |
| --- | --- | --- |
| 1 | What happens, step by step, when Activate is clicked? | C3, D5 |
| 2 | How do you prevent duplicate campaigns? | D3, D6, F |
| 3 | Ageing vs attention vs eligibility? | A5, D9 |
| 4 | Why TanStack Query rather than Redux? | C5.4, F |
| 5 | How does it scale to 15,000 vehicles? | E16 |
| 6 | Where is authorisation enforced, and is it real security? | C4, D11, E20 |
| 7 | Why URL state for filters? | C5.5, D13 |
| 8 | How do you handle a sale during an active campaign? | D4, F |
| 9 | Why no 120+ cost? | A5, F |
| 10 | Server vs Client Components here? | C5.1, E10 |
| 11 | What do your tests cover, and what's missing? | C5.10, E22 |
| 12 | Why current state plus history, not event sourcing? | C5.6 |
| 13 | How does cache invalidation work after mutations? | D12, E15 |
| 14 | How do you know marketing worked? | D10, F |
| 15 | What changes with a real backend? | F |
| 16 | Reserved-vehicle policy and its open question? | D4, G |
| 17 | Why are At risk and Ready to promote views of Stock, not separate pages? | B2, F |
| 18 | Loading, empty, error and retry handling? | C5.9 |
| 19 | Biggest weaknesses? | G |
| 20 | First two weeks, and what you'd cut? | F |

---

# Part J — Preparation checklist

**Product walkthrough**
- [ ] I can explain each module's purpose and user in one sentence (Part B).
- [ ] I can state the five questions and where each is answered.
- [ ] I can explain the 120-Day Sales Accelerator in under a minute.

**Important files reviewed**
- [ ] `src/lib/rules/ageing.ts` (rules, days, attention)
- [ ] `src/lib/rules/recommendation.ts` (eligibility, explanations, failed-activation helper)
- [ ] `src/lib/rules/permissions.ts` (MODULE_ACCESS, STOCK_VIEWS and default views, ROLE_PERMISSIONS, scope)
- [ ] `src/mocks/api/vehicle-detail.ts` (activate, retry, cancel, status)
- [ ] `src/mocks/api/vehicles.ts` (query with `view`, `isInStockView`, view counts, sold transition)
- [ ] `src/mocks/api/dashboard.ts` (aggregation)
- [ ] `src/lib/rules/funnel.ts` and `src/mocks/api/performance.ts` (spend, attribution)
- [ ] `src/lib/query-keys.ts` (keys, invalidation)
- [ ] `src/features/inventory/utils/search-params.ts` and `inventory-page.tsx` (URL state incl. view, debounce)
- [ ] `src/features/inventory/hooks/use-stock-actions.ts` (Ready view row actions)
- [ ] `src/features/campaigns/components/campaign-detail-sheet.tsx` (per-campaign Outcome block, side drawer)
- [ ] `next.config.ts` (`redirects()` for the retired routes)
- [ ] `src/features/vehicle-detail/components/recommendation-panel.tsx` and `vehicle-detail-page.tsx`

**Business rules**
- [ ] Bands, costs and the 120+ "budget set at activation" rationale.
- [ ] In stock / days / average / attention definitions.
- [ ] Reject vs defer; reserved; sold; failed-activation block.

**Architecture**
- [ ] I can draw C1 from memory.
- [ ] I can explain the data flow and the service swap point.
- [ ] I can explain state ownership in three sentences.

**Edge cases rehearsed**
- [ ] Failure → retry; sold during campaign; reserved block; Sales Manager 403; invalid URL params.

**Tests and limitations**
- [ ] `npm test` passes (164); I know what's *not* covered.
- [ ] I can list the Part G weaknesses without being defensive.

**Demo scenarios**
- [ ] Reload before presenting (fresh seed).
- [ ] B8 run-through rehearsed twice; backup vehicles noted.
- [ ] I know each role's default Stock view (Admin: All stock, Sales: At risk, Marketing: Ready to promote).
- [ ] `npm run build` and `npm run dev` work on the presentation machine; the browser zoom is readable.

**Presentation timed**
- [ ] Full run under 20:00, with a 30-second buffer.
- [ ] The demo segment fits in 5:00 (steps 1–7).

**Questions for the panel** *(suggested)*
- [ ] "How do your dealers decide on the 120+ intervention today, and who approves the spend?"
- [ ] "How is campaign effectiveness measured now? Do you have holdout data?"
- [ ] "How are roles and dealership permissions modelled in your current platform?"
- [ ] "What does the frontend team's testing and release process look like?"
- [ ] "Where do dealers use the product most: desktop in the office or mobile on the forecourt?"

---

# Appendix — Numbers and IDs to know

**Seed (deterministic; Dealer Admin view; days relative to load date)**

| Fact | Value |
| --- | --- |
| Vehicles in stock | 150 (139 available, 11 reserved) + 2 historical sold (`veh-151`, `veh-152`) |
| Per dealership | HSR Layout 58 · Whitefield 52 · Indiranagar 40 |
| Ageing bands | 0–59: 90 · 60–89: 29 · 90–119: 25 · 120+: 6 (`veh-006`, `veh-011`, `veh-028`, `veh-049`, `veh-124`, `veh-139` reserved) |
| Average days in stock | 57.5 |
| Requiring attention | 36 (HSR 16 · WFD 12 · INR 8); 4 reserved 60+ excluded |
| Recommendations / campaigns / enquiries | 62 / 27 / 41 |
| Campaign statuses | 20 active · 3 activation_failed · 2 cancelled · 2 stopped (2 active campaigns are upgrade-ready: `cmp-006`, `cmp-025`) |
| Active stated daily spend | €1,450/day |
| Insights | 2 sold after activation; observed rate 8.3% (2/24); average 9 days to sale; spend to date €20,400 |
| Sales Manager (HSR) | 58 in stock, 16 requiring attention |

**Boundary vehicles:** `veh-001` 59 d (HSR-001) · `veh-002` 60 d (WFD-001) · `veh-003` 89 d (INR-001, reserved, active) · `veh-004` 90 d (HSR-002) · `veh-005` 119 d (WFD-002, cancelled) · `veh-006` 120 d (INR-002, never promoted).

**Stock views:** `?view=all` (All stock, Dealer Admin default) · `?view=at-risk` (At risk, Sales Manager default) · `?view=ready` (Ready to promote, Marketing Manager default). Redirects: `/sales-health` → `?view=at-risk`; `/promote`, `/campaign-opportunities` → `?view=ready`.

**Tests:** 164 Vitest tests in 21 files, all passing.

**Commands:** `npm run dev` · `npm test` · `npm run lint` · `npm run typecheck` · `npm run build`.

**Tech stack:** Next.js 16.4 (App Router, Turbopack, `cacheComponents`) · React 19.3 · TypeScript strict · Tailwind CSS v4 · shadcn/ui (base-nova on Base UI) · lucide-react · TanStack Query v5 · Vitest 5.

---

## Added after the first draft (30 Nov 2026)

Decided with the user; demo assumptions recorded in `CLAUDE.md`. See `docs/HANDOVER.md` for the full walkthrough.

- **Escalated (120+)** runs Social media + TikTok together (channel label *Social media + TikTok*), with an optional free-text *extra intervention* (e.g. a price review). The budget is entered; the brief states no cost.
- **Urgent tier:** on the vehicle page you can choose a higher tier than the age band recommends, with a mandatory reason (≥ 5 characters). Lower tiers aren't offered. The recommendation still follows the band. Stock's one-click Activate uses the recommended tier at the brief rate.
- **Budgets:** €50/€100 are defaults. You can override them at activation and upgrade, and edit any active campaign's budget. Labels show the brief rate, *custom budget* or *entered budget*.
- **Upgrade early:** one step to any higher tier at any time (reason required above the band). Band-driven upgrades open automatically.
- **Retry** takes today's band (needs a budget if it moves into 120+), and is disabled with the reason when it would be refused.
- **Cancel** always asks for confirmation.
- **Demo idea:** `veh-123` (≈ 87 days) → choose TikTok with a reason and a €120 custom budget → **Upgrade early** to Social media + TikTok at €180 with "Price review" → Campaigns drawer shows both records and the timeline.
- **Marketing review handoff:** Sales Manager → *Request marketing review* (reason, sales context, urgency) on the vehicle page. Marketing sees *Review requested* at the top of Ready to promote; activating a campaign approves it, *Decline* needs a reason and leaves the recommendation pending. Seeded: two open HSR requests (one High) and one declined at Whitefield. Demo: as Sales Manager request a review on an HSR car, switch to Marketing Manager, open it from the top of Ready, activate.

