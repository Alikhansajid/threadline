# Threadline performance and deployment

## Deployment boundary

The repository contains a Node.js web application, a BullMQ consumer and a scheduled PostgreSQL backup command. They run in separate processes. A normal web deployment alone does not start the worker or schedule backups. This change requires no Prisma schema migration.

The web application uses a native Argon2id binding, PostgreSQL sockets and a Node Redis client. For a first deployment, use a compatible Node host with shared PostgreSQL and Redis, an independent worker, and HTTPS in front. Cloudflare can sit in front of the Node origin. Treat a Cloudflare Workers build as a separate port requiring compatibility tests. For AWS Amplify, test the Next.js adapter and native dependencies in preview and provide a separate long-lived worker and scheduled task. A provider has not been selected.

## Production setup

- Build once for the target OS and architecture with the locked packages and generated Prisma client. Use a supported Node version matching the target. Roll out that same build to all web replicas. Give replicas a common AUTH_SECRET and canonical HTTPS AUTH_URL. Keep NEXT_SERVER_ACTIONS_ENCRYPTION_KEY consistent at build time across replicas. Do not expose these values to client components.
- Start each web replica with npm start. Keep PG_POOL_MAX times the number of web and worker processes below the PostgreSQL connection budget, reserving connections for administration. Default maximum per pool is ten. Connection timeout is 5 seconds and SQL statement timeout is 20 seconds. Test large reports before increasing limits.
- Use the existing shared R2 bucket. Production uploads return an error during an outage rather than writing documents to a single web instance. Preserve and migrate any legacy local uploads separately before distributing traffic. Auth, office membership, order permissions, pricing and balances remain authoritative in the existing services and PostgreSQL.
- Set REDIS_URL for the shared cache and limits. Set QUEUE_REDIS_URL for web and worker, preferably on a durable Redis instance with no eviction. Use private networking, TLS and separate credentials. Set THREADLINE_NAMESPACE uniquely per environment and consistently on web and worker. Keep it alphanumeric. Use THREADLINE_DISTRIBUTED=1 after both stores and the worker are available. In distributed mode protected requests are refused when rate limit storage fails. Without that mode there is a bounded per-process fallback for single-instance development.
- Run npm run worker with the same database, queue namespace, QUEUE_REDIS_URL, RESEND_API_KEY, configured sender and NEXT_PUBLIC_APP_URL. Use a supervisor that restarts the process on exit. Separate progress and order update jobs recheck current buyer access. The worker retries delivery up to five attempts with exponential backoff. Monitor queue depth, age and failed jobs. Failed jobs are bounded to 1,000 and one day. Without a queue the development path awaits delivery inline. An enqueue outage after an order commit is logged and can lose the notification. There is no transactional outbox.
- Enable distributed mode only after checking Redis reachability from each web instance, successful sign-in, upload, worker processing, and an end-to-end delivery to a test mailbox. Production cookies are secure and require HTTPS. The legacy bcrypt verifier upgrades eligible passwords on successful login using a conditional database update. A release that understands Argon2id is required for rollback after the first upgraded account. No bulk password rewrite runs.

## Edge, telemetry and storage

- For a managed CDN, configure the provider's HTTPS, load balancing, origin timeouts, per-source traffic limits and compression. For a private Node cluster, deploy/traefik.yml is a Traefik v3 dynamic file example for two app hosts behind a trusted TLS terminator. Define a private entry point, enable the file provider, and set real origin addresses. Configure forwarded headers only from the trusted edge. Set BROTLI_EDGE=1 during the Next build if the proxy takes over response compression. Check a GET for a large CSS file with Accept-Encoding set to br and verify Content-Encoding br, then verify identity requests and health-check failover. Keep authenticated HTML and API responses out of shared CDN caches.
- Set OTEL_EXPORTER_OTLP_ENDPOINT or OTEL_EXPORTER_OTLP_TRACES_ENDPOINT to enable Node tracing. Use a private authenticated collector. Configure collector redaction for request URLs, query strings, headers and provider metadata before external export. New operational events use structured JSON. Legacy logs still exist. Monitor redis.circuit_open, buyer.notification_failed, worker.delivery_failed, upload.storage_failed and backup.failed. No live monitoring destination is configured by the repository.
- Use npm run backup in a separate scheduled task with PostgreSQL tools matching the server. Use BACKUP_DATABASE_URL for a direct PostgreSQL connection, PGSSLROOTCERT for remote verification, BACKUP_BUCKET, BACKUP_REGION, optional HTTPS BACKUP_ENDPOINT, and the AWS SDK credential chain. Use a dedicated encrypted private bucket with versioning, retention and lifecycle policies. Keep backup permissions separate from the application. The backup command creates a custom archive, checks the table of contents, uploads under a unique key, verifies object length, then removes its local temporary file. Single-object archives must be below 5 GiB. Use managed snapshots or multipart storage for larger databases. The database archive does not include R2 objects.
- deploy/threadline-backup.service and deploy/threadline-backup.timer are examples for a Linux scheduler. Adjust paths, environment file and service user before enabling the timer on one scheduler. Alternatively schedule the backup command once daily in a managed job. Test restoration into a disposable database and inspect data and migration history before launch. Monitor the last successful backup timestamp independently of the job logs.

## Scope and tradeoffs

- Only the submitted inquiry count is cached for 12 seconds, keyed by the authenticated user and effective inquiry predicate after membership checks. It may briefly lag following a change. Cache lookup failures fall back to the database. Three Redis failures open a 15-second circuit per process.
- Rate limits cover credential sign-in, registration, password change, recovery requests and uploads. They complement existing role checks and are not an edge-wide traffic policy. Existing Prisma filters and parameterized queries are retained.
- Workspace API pagination uses limit (default 20, maximum 50) and an opaque membership ID in after. The switcher requests more pages on demand. Invoices fetch ten records plus a lookahead. Reports and some dashboard and merchandising lists still load full authorized datasets.
- Upload retry keys cover object identity when the same user, key, file metadata, folder and bytes are replayed. They do not deduplicate separate business documents. Email delivery keys are scoped to a notification job and recipient or a payment receipt. Other business actions retain their existing transaction and duplicate checks.
- Profile pictures are resized to at most 512 pixels and encoded in WebP before upload. Existing photos, originals and attachment documents are untouched. The homepage uses one existing garment frame, no simulated counters or intro sequence. Further performance measurements should use production traffic.
- Optimistic updates cover reversible inventory adjustments. Confirmations, payments, approvals and shipment releases wait for server confirmation.

## Repeatable checks

Run npm run verify:release for the offline suite. Use npm run test:runtime -- PORT with a dedicated disposable Redis listener on IPv4 loopback. It creates test records in a random namespace. Do not point it at a real cache. The test PostgreSQL script creates and removes an isolated local cluster. Its HTTP and visual modes take a temporary production build directory name under .next. The storage test uses a local object-store fixture and restores the actual archive. It does not contact a live bucket.

## Local verification for this change

| Check | Result |
|---|---|
| Next production build | Passed, 44 pages generated |
| Regression suite | 59 passed, including delivery retries, uploaded object identity and invoice paging |
| Release checks | Passed TypeScript, schema validation, migration ledger checks and lint across 238 files. The final added test also passed file-level lint. |
| Chromium | 12 synthetic accounts with desktop, tablet and mobile checks. The landing page was checked at 1440, 820 and 390 px. Browser sign-in used the normal credentials form. |
| Temporary PostgreSQL | Legacy bcrypt login upgraded synthetic users. HTTP workspace paging, authorization, isolated offices, RFQ, commercial approval, conversion, purchasing, sample revision, production, packing, quality hold and partial dispatch passed. |
| Scheduled backup command | Generated a real pg_dump, wrote the payload to a local object-storage fixture, verified the size and restored to a separate database. |
| Redis 8 | Shared rate counter enforced three accepted attempts out of eight in the test. Cache hit and office separation passed. BullMQ dispatched an update to a test worker. No real email was sent. |
| Local proxy | Traefik 3.8.3 routed to two loopback origins serving built homepage HTML. Brotli compressed 37,544 bytes to 7,202, decompression matched the source, and the identity response matched. Four requests reached the surviving origin after the first stopped. Health interval reduced to one second for this test. |
| Tracing | A synthetic span reached an OTLP endpoint on loopback. |
| Media | The application logo changed from a 288,139-byte JPEG to a 1,778-byte WebP. The homepage renders two images totalling 89,878 source bytes. A generated 1536 by 768 PNG converted to a 512 by 256 WebP in Chrome. |

The browser check uses a synthetic year with 120 orders. The final direct PO lookup took about 0.8 seconds on this computer, including the deliberate debounce. These checks do not establish production throughput, a real-user layout shift score or a production uptime guarantee. The upload test verified object identity with an isolated storage adapter. A real CDN, DNS, R2 credentials, SMTP or Resend account and offsite backup service have not been configured or tested here.
