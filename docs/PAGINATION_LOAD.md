# Threadline pagination and local load test

## Scope

The benchmark runs a production Next.js build on loopback against a disposable PostgreSQL instance. The harness creates synthetic offices and signed-in sessions, then tears down the server and database. It does not connect to the configured office database. No production traffic, external email, live payment requests or hosting changes are involved.

- The fixture contained 2,403 orders (2,400 in the year workload), 1,200 inquiries and 1,980 dispatches. The year workload spans six garment styles, five buyers, five production stages, 11,060 progress logs, partial dispatches and completed orders. Merchandising includes 24 schedules, 144 milestones, 24 samples, 24 quotations and 24 BOMs. Merchandising volumes are much smaller than the order workload.
- Six authenticated sessions represent an owner, marketing head, team leader, manager, senior merchandiser and merchandiser. The client rotates across these sessions. Concurrency is the number of in-flight requests, not the number of distinct people.
- Twelve warmup requests precede three closed-loop bursts of 72 requests. Each burst exercises every route with each session. Latency includes consuming the response body. Sizes are decoded HTML, including the embedded Next.js data, before network compression. Each percentile is the nearest-rank observation. At 72 samples p99 is the maximum.
- Checks reject unexpected HTTP status, error pages and a known foreign-office order marker. After timing, two adjacent ten-record pages of orders and inquiries must contain 20 distinct identifiers. A PO from the last generated batch must be searchable directly.
- Local bursts cannot establish cloud capacity, real browser rendering latency, sustained write throughput, worker backlog, autoscaling or recovery under infrastructure failure. Repeat on the deployment target with representative concurrency and write mix before setting service-level objectives.

## Results

| Build | Concurrent | Failures / 72 | p50 ms | p95 ms | p99 ms | Mean KiB | Requests/s |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Before | 4 | 0 | 1630 | 5649 | 12262 | 2064 | 1.87 |
| Before | 12 | 0 | 5795 | 24376 | 48427 | 2064 | 1.47 |
| Before | 24 | 0 | 11290 | 26420 | 39561 | 2064 | 1.81 |
| First paged build | 4 | 0 | 287 | 5064 | 7371 | 115 | 4.87 |
| First paged build | 12 | 0 | 995 | 1678 | 1783 | 115 | 10.86 |
| First paged build | 24 | 0 | 1595 | 1782 | 1852 | 115 | 14.53 |
| Final | 4 | 0 | 559 | 1025 | 1090 | 111 | 6.75 |
| Final | 12 | 0 | 1027 | 1328 | 1456 | 111 | 10.89 |
| Final | 24 | 0 | 1986 | 2382 | 2423 | 111 | 11.31 |

The final build reduced mean decoded HTML by 94.6% versus baseline. At 24 simultaneous requests p95 improved by 91.0%, with throughput rising from 1.81 to 11.31 requests/s. Throughput changed little between 12 and 24 on the final run while latency rose. The first and second paged runs also varied. Treat this as a local comparison, not a guarantee. Other workstation activity including release checks during the final test may affect timing.

### Mean decoded response size

| Dashboard route | Before KiB | Final KiB |
| --- | ---: | ---: |
| Orders | 1149 | 95 |
| Active orders | 1149 | 95 |
| Orders page 6 | 1149 | 97 |
| Hoodie search | 1149 | 87 |
| Inquiries | 432 | 83 |
| Inquiries page 8 | 432 | 83 |
| Time and action | 6223 | 133 |
| Samples | 6223 | 104 |
| Progress | 2049 | 77 |
| Office dashboard | 1348 | 342 |
| Operations | 549 | 65 |
| All shipments | 2912 | 69 |

## Coverage and limits

- Orders and garment progress use a scoped index to select page IDs before loading details. Search uses bound values. Restricted sessions resolve allowed IDs from the same office and assignment rules. That ID list still grows with accessible order count.
- Inquiries, shipment plans, production assignments, supplier orders, team orders, inventory, costing, notification history and merchandising use server filters and page windows. Merchandising loads the selected tab. Dropdowns for orders, inquiries and costings in the suite load on demand.
- The dashboard sends ten completed orders and fetches quick-search results on demand. Archive metrics and filtering still use the scoped summary dataset on the server. Stage history is requested only for active orders.
- Buyer sharing validates the supplier against the order, computes summary rows, loads details for the requested page and batches view updates. Buyer summaries, shared work grants, team setup counts and some staff and supplier selection lists still scale with the full permitted set. Related rows within individual records can also be large. This is not a constant-memory guarantee.
- Existing paged invoice, document ownership and workspace lists retain their own page sizes.

## Verification

The production build generated 44 pages. Regression tests covered 61 cases. Authenticated HTTP checks on the final build exercised all 12 test identities, including the buyer and production employee, and 27 extra screens for the owner. Synthetic tests covered inquiry, management approval, conversion, purchasing, samples, production, quality hold, dispatch, isolation, invitation roles and backup restore. Chromium checked 12 accounts on the first paged build. The final changes to supplier pagination, progress field selection and clearing a sample deep link on search received build and server checks, not another full visual review.

## Reproduction

Use a fresh copy of the application under `.next/verify-XXXXXX` with project sources, public assets, build configuration and access to the project's installed packages. Exclude real environment files. Build inside that directory using Next.js production build with an isolated placeholder database URL. From the repository root on a workstation with the local PostgreSQL tools run the following commands separately. Replace the verification folder name with the build's actual folder name.

```text
node scripts/verify-release.mjs
node scripts/test-postgres.mjs --http verify-XXXXXX
node scripts/test-postgres.mjs --visual verify-XXXXXX
node scripts/test-postgres.mjs --load verify-XXXXXX
```

Use an idle machine for the timed run. The browser review requires a local Chromium browser. The load harness deliberately accepts no external URL.
