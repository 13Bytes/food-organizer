# Implementation status

Updated 2026-09-07. The implementation follows the ranked workstreams in [PROJECT_REVIEW.md](PROJECT_REVIEW.md). Code is in the working tree; no production deployment, production migration, real SMS, or live Blob deletion was performed.

## Delivered work

| Rank | Workstream | Implemented behavior |
| --- | --- | --- |
| 1 | Dependency security | Next 15.5.25, React 19.1.9, Prisma 6.19.3, patched lockfile, scoped transitive overrides, dependency audits and Dependabot. |
| 2 | Household isolation | Database membership is authoritative for protected procedures. Queries, mutation targets, connected records, uploads, and subscription events enforce household membership. Onboarding uses a separate authenticated procedure. |
| 3 | Data integrity | Category deletion clears category references; referenced ingredients cannot cascade-delete recipes. Recipe edits preserve ingredient IDs and purchase history. Purchase quantity snapshots, unique constraints, deterministic legacy duplicate cleanup, and serializable write retries protect concurrent operations. |
| 4 | Shopping synchronization | Query-backed initial state and reconnect/focus/30-second refresh; household invalidation events; one atomic aggregate purchase mutation; idempotent check/undo; custom-item updates preserve category and identity. Failed updates expose retry. |
| 5 | Save feedback | Core forms await saves, disable pending controls, retain failed input, display validation/request errors, and close after success. Recipe editing warns before leaving with unsaved changes. |
| 6 | Mobile/accessibility | Named controls, linked labels/errors, semantic checkboxes, keyboard-capable selectors, native dialogs, navigation and skip link, persistent filters, responsive ingredient forms, shopping rows, recipe cards and calendar entries. |
| 7 | Tests and CI | Unit, API authorization, real MySQL integration, signed upload callback, reminder, and React interaction tests. CI runs lint, TypeScript, tests, dependency audit and production build using isolated configuration. |
| 8 | Planning and time | Household IANA timezone setting, validated local-time/instant conversion and DST tests, half-open date ranges, integer servings, previous/next/today calendar navigation and visible shopping range. |
| 9 | Everyday management | Search includes ingredient details/descriptions; custom-item editing/deletion; category rename/delete; recipe duplicate/archive/restore, serving scaler, direct meal planning, cover-image field and lightweight cooking view. |
| 10 | Onboarding | Solo-household path, useful member home/checklist, invitation copy/link/revoke, session refresh and explicit recovery after metadata-sync failure. Identity changes clear cached household data. |
| 11 | Reminders | Awaited provider responses, timeouts, persistent daily delivery claims, duplicate prevention, conservative handling of uncertain delivery, empty-message suppression, notification preference and clearable phone number. |
| 12 | Performance | Set-based shopping reads independent of meal count, batched purchases, summary recipe queries, ingredient cards without detail-query fan-out, group event channels and server-rendered cooking instructions. Redis connects lazily. |
| 13 | Deployment and maintainability | MySQL/Redis Compose configuration, Node 24 LTS, standalone output, fail-fast separate migration stage, secret-free build context, small shopping/reminder/transaction services, validated instruction blocks, editor destruction and upload ownership/cleanup. Setup and storage behavior documented. |
| 14 | Presentation | Concrete recipe-to-meal-to-shopping explanation, member dashboard, consistent core headings/actions, theme-aware colors, removal of production debug information. |

These entries describe implemented scope, not certification that every release acceptance condition in the original review has been exercised. Larger demand-dependent ideas such as recipe import, pantry tracking, offline writes and nutrition remain outside this implementation.

## Verification

- Final Docker `npm run check` passed on Node 24/Linux: lint, TypeScript and **105 tests across 13 files, with zero skips**, including 10 real MySQL tests and six real Redis tests. The earlier native Node 24.20.0 run passed all 99 tests then present.
- Final `npm run build` passed on Node 24.20.0 and Next 15.5.25, including the sanitized editor client bundle, 14 pages and standalone output. It used isolated/dummy service configuration; it did not authenticate to live providers.
- Both new migrations were applied after legacy migrations and seeded duplicate records on a fresh, isolated MySQL 8.4.11 database. Real API tests cover tenant isolation, purchase preservation and concurrent writes, category behavior and image ownership.
- A real `mysqldump` and restore into another isolated database preserved synthetic household text, relationships, purchases, image ownership and reminder history.
- Full and production dependency audits reported zero vulnerabilities at verification time.
- Browser checks used actual components and styles in the isolated `tests/preview` harness. Shopping failure/retry, serving scaling, meal form controls and the six main preview screens were inspected. Narrow layouts were reviewed at 320/390 pixels and calendar at 768 pixels; discovered calendar and recipe-card layout issues were corrected. This is a fixture walkthrough, not authenticated end-to-end testing or a complete screen-reader audit.
- Image tests use mocked storage operations and the installed SDK's real signed-callback verification. Reminder tests do not send SMS.
- Docker follow-up: the actual production image built and Compose started with fresh test volumes. MySQL and Redis became healthy, all eight migrations completed, and the standalone app started. HTTP checks returned landing page 200, protected-page redirect 307, unauthorized cron 401, malformed upload 400, and an authorized empty-database cron response with no sends. An invalid migration password produced exit 1 and left the app unstarted; restoring configuration restarted it successfully. An absent cron secret produced entrypoint exit 2. Tests used a dedicated Compose project and dummy credentials.
- Real Redis checks verify lazy connections, household channel isolation, payload filtering, abort cleanup, shared listener behavior and automatic resubscription after disconnecting only the test subscriber. CI now provides Redis and runs these tests. This does not replace an authenticated two-browser walkthrough.

## Release gates and limitations

1. Run a configured preview with a dedicated Clerk development account, MySQL, Redis and Blob store. Verify sign-in/onboarding, membership transitions, recipe save/render, a signed upload callback, calendar changes, and two simultaneous shopping clients including disconnect/reconnect. These external-service flows were not exercised with live credentials here.
2. Docker startup and migration failure gating are now verified. Repeat the documented disposable Docker checks when changing container or migration configuration; perform deployment-specific TLS, hostname and service-credential checks in the configured preview.
3. Enable the CI job as a required branch check and enable repository dependency alerts. Workflow files cannot enforce repository settings by themselves.
4. Before production migration, pause writes, take a production backup and restore it into a separate database. Review both SQL migrations, apply them once, generate Prisma, and release the compatible app. MySQL DDL is not transactional; a failed Vercel build does not roll back its migration step. Legacy purchase quantities are backfilled from the quantities currently available, not reconstructed historical facts.
5. Existing households default to Europe/Berlin to preserve the app's previous assumptions. Confirm the household timezone in settings. SMS records distinguish provider acceptance from delivery; uncertain sends need reconciliation rather than blind resending.
6. Public image links remain public. Only new uploads with verified ownership callbacks appear in cleanup. Deletion cannot be atomic across Blob and MySQL or observe unsaved editor content; the 24-hour grace period, reference checks and explicit confirmation reduce that risk. See [image storage](docs/image-storage.md).
7. Production latency, payload budgets, actual user task-completion rates, complete assistive-technology coverage and alert routing need measurement in a configured environment. The structural performance fixes are implemented; no production benchmark improvements are claimed.

## Local review

Run `npm run preview:ui` for the isolated component preview, or follow [README.md](README.md) to configure the application. Without `TEST_DATABASE_URL`, database integration tests explicitly skip; they never use the application database as a fallback.
