# FoodOrganizer review and improvement plan

Reviewed September 5, 2026, against checkout `cdde537`.

The product has a useful core: shared recipes become planned meals, which become a shared shopping list. The existing tRPC types, Zod validation, Prisma migrations, reusable forms, category grouping, and purchase undo provide a good foundation. The largest opportunities are to make that core safe and dependable, then make it easier to use on a phone.

## Scope and verification

- Reviewed the application routes, all seven API routers, schema, validation, shared forms, editor, subscriptions, reminders, deployment configuration, and documentation.
- Inspected the public landing page in a browser at wide and narrow layouts. Authenticated pages redirected to sign-in; findings about their layout and interactions come from source inspection, not completed user sessions.
- `npm run typecheck`: passed.
- Direct ESLint CLI check: 82 files, zero errors, one warning. `npm run lint` failed before linting because loading Next configuration requires missing environment variables. The CLI also reports that `next lint` is deprecated.
- No automated test files, test script, or GitHub Actions workflows were found in the checked-in project. Hosting-level checks may exist outside the repository.
- The dependency lockfile contains Next.js 15.5.3 and React/React DOM 19.1.1. Checked official security advisories. `npm audit --omit=dev --json` could not reach the registry audit endpoint, so this is not a complete dependency audit.
- No production mutations, exploitation attempts, migrations, or deployment changes were performed. A production build and authenticated end-to-end checks were not completed because this checkout lacks the required service configuration. The deployed commit and dependency versions were not verified.

## Ranked opportunities

Ranking considers potential harm, frequency in the main workflow, number of users affected, and confidence in the evidence. Effort describes the likely size of each workstream, not a quotation. UI proposals should be validated with users; source findings are distinguished from observed live behavior below.

| Rank | Area | Impact | Effort | Main outcome |
| --- | --- | --- | --- | --- |
| 1 | Dependency security | Critical | Small–medium | Remove known critical framework exposure |
| 2 | Group isolation and authorization | Critical | Medium | Prevent access to another household's data |
| 3 | Data integrity and destructive actions | Very high | Medium–large | Preserve recipes and purchase history |
| 4 | Shopping-list synchronization and resilience | Very high | Medium–large | Make the shared list trustworthy |
| 5 | Save feedback and error recovery | High | Medium | Prevent false success and duplicate submissions |
| 6 | Mobile usability and accessibility | High | Medium | Make core tasks readable and operable |
| 7 | Regression tests and delivery checks | High | Medium, then ongoing | Keep fixed behavior from breaking again |
| 8 | Meal planning and time handling | High | Medium | Plan the right meals for the right local dates |
| 9 | Recipe, ingredient, and list functionality | Medium–high | Medium–large | Complete everyday management workflows |
| 10 | Onboarding and group membership | Medium–high | Medium | Get a household to its first useful list |
| 11 | Reminder reliability and preferences | Medium | Medium | Send useful reminders predictably |
| 12 | Performance and scalability | Medium | Medium | Reduce redundant work and latency |
| 13 | Deployment and maintainability | Medium | Medium | Make development and releases reproducible |
| 14 | Visual identity and presentation | Lower | Small–medium | Improve clarity and polish |

### 1. Patch dependencies immediately

**Evidence:** [package-lock.json](D:/Code/food-organizer/package-lock.json:6276) locks Next.js 15.5.3. This App Router version is in the affected range of the critical RSC remote-code-execution advisory. This is a finding about the checked-in dependency tree, not proof of exploitation or the production version. See the [official Next.js advisory](https://nextjs.org/blog/CVE-2025-66478).

**Plan:** Check the deployed version first; upgrade the 15.5 line to the current patched release, updating the lockfile and compatible React/tooling dependencies. The [August 2026 release](https://nextjs.org/blog/august-2026-security-release) identifies 15.5.24 as its patched maintenance release. Recheck advisories when implementing rather than stopping at the original December fix. Enable dependency alerts and recurring patch review. If production ran an affected version while exposed, follow the vendor's post-patch secret-rotation guidance and review deployment logs.

**Done when:** The deployed build uses verified patched dependencies, dependency scanning runs in delivery checks, and sign-in, recipe rendering, image upload, and subscriptions pass smoke checks.

### 2. Enforce group isolation at the API boundary

**Evidence:** [categoryRouter.ts](D:/Code/food-organizer/src/server/api/routers/categoryRouter.ts:44) deletes by category ID without a group filter. [groupRouter.ts](D:/Code/food-organizer/src/server/api/routers/groupRouter.ts:54) reads any supplied group ID, and its update branch also accepts an arbitrary group ID. Recipe ingredient connections, likes, comments, purchase records, and category assignments have paths that accept related IDs without checking their group or relationship consistency.

[protectedProcedure](D:/Code/food-organizer/src/server/api/trpc.ts:119) guarantees sign-in but allows an undefined group ID. TypeScript non-null assertions do not validate runtime values. The current Prisma configuration omits undefined filters, which makes this a dangerous authorization contract; middleware redirects are not a substitute for procedure-level authorization. See [Prisma's documented undefined behavior](https://docs.prisma.io/docs/orm/prisma-client/special-fields-and-types/null-and-undefined).

**Plan:** Separate authenticated onboarding procedures from procedures requiring verified current membership. Require a nonempty, server-validated group ID for tenant data. Scope both target rows and connected rows. For purchase operations, verify that the meal and recipe ingredient belong to the same recipe and group. Explicitly define whether any member may administer the group; add roles only if that policy requires them. Check membership changes and cache clearing on leave/join.

**Done when:** Two-group API tests reject cross-group reads, updates, deletes, and relationship connections; a signed-in user without a group cannot access tenant data; stale membership cannot preserve unauthorized access.

### 3. Preserve data across edits and deletes

**Evidence:** [updateRecipe](D:/Code/food-organizer/src/server/api/routers/recipeRouter.ts:81) deletes every recipe ingredient before recreating it, even when only the recipe title changes. [BoughtFoodItem.recipeItem](D:/Code/food-organizer/prisma/schema.prisma:64) cascades deletion, so these edits erase associated purchase records. Category deletion cascades to food items and custom list items; food-item deletion cascades into recipe ingredients and purchases. These consequences are much broader than removing a label or catalog entry.

The schema also lacks compound uniqueness for likes and purchase records. Concurrent submissions can create duplicates even if an application-level precheck succeeds.

**Plan:** Preserve ingredient row IDs and update only changed rows. Define how ingredient quantity changes affect already purchased amounts; introduce quantity snapshots if history must remain accurate. Change category removal to unassign/reassign its contents. Archive referenced ingredients or block deletion with an explanation of usage. Clean existing duplicate rows before adding appropriate unique constraints, including one like per user/recipe and one purchase marker per meal/recipe ingredient under the current boolean model.

**Done when:** Editing a recipe title preserves purchases; removing a category preserves its contents; deleting a referenced ingredient cannot silently alter recipes; duplicate requests remain idempotent.

### 4. Make shopping-list state reliable

**Evidence:** [upsertCustomListItem](D:/Code/food-organizer/src/server/api/routers/listRouter.ts:92) updates an existing item and then unconditionally creates another one. Its create branch omits the selected category. [Meal updates and deletes](D:/Code/food-organizer/src/server/api/routers/mealRouter.ts:29) do not publish list changes, although meal creation does. Recipe and ingredient changes also lack consistent list publication.

The shopping screen stores subscription results in React state; invalidating query caches does not itself refresh those subscriptions. Reads recompute and publish whole lists. Database writes happen before awaited Redis publication, so a Redis failure can report a failed mutation after the write has committed. Subscription abort signals are destructured but not passed to the subscription implementation; cleanup needs verification.

**Plan:** Fix the custom-item branch and persist its category. Centralize the list-affecting mutation policy. Separate database commits from retriable change publication, with an outbox if delivery guarantees require it. Add an atomic, idempotent batch purchase operation. Provide an initial query, reconnection refetch, visible stale/offline status, pending checkboxes, and rollback on failure. Keep a cached readable list; queue offline writes only after conflict and retry behavior are defined. Verify subscription teardown.

**Done when:** Two sessions converge after create/edit/delete/check/undo without a reload; selected categories persist; a Redis outage cannot cause a duplicate successful write on retry; reconnecting restores current state.

### 5. Fix misleading success and missing recovery

**Evidence:** [MealForm](D:/Code/food-organizer/src/app/_components/mealForm.tsx:36) closes in `onSettled`, which also runs after failure. Multiple form handlers call nonawaited `mutate`, while [SubscribeButton](D:/Code/food-organizer/src/server/forms/forms.tsx:21) uses the form's `isSubmitting` state. That state does not reliably span the network request. Recipes and calendar screens treat missing data as loading without a separate error branch. Shopping mutations largely lack visible failures. Comment deletion is offered for every comment even though the server permits only the author to delete it.

**Plan:** Await mutation promises, close only on success, preserve entered values on failure, disable repeated submissions, and show actionable field/form errors. Add shared loading/error/empty components and route error/not-found handling. Distinguish an unused shopping list from a completed list and from a failed connection. Offer deletion controls only when authorized and provide undo or confirmation according to the actual data consequences.

**Done when:** Failed saves retain the form and explain retry; repeated clicks create one record; failed reads show retry instead of an endless spinner; controls match server permissions.

### 6. Improve mobile usability and accessibility

**Evidence:** Source contains clickable calendar/ingredient `div` elements and category `span` elements without keyboard behavior. [Shopping checkboxes](D:/Code/food-organizer/src/app/_components/shoppingListItemCard.tsx:17) lack accessible names. The narrow live landing-page accessibility tree exposes an unnamed menu button. Icon-only add/close/delete actions need meaningful names. Dark-mode concerns are recorded in README; hardcoded gray text, reduced opacity, and color backgrounds need measured contrast checks. The live hero uses white text over a pale gradient, which is visually weak; no full contrast audit was performed.

Recipe editing uses a horizontally scrolling table, the group onboarding layout keeps create/join choices side by side, and shopping rows expose all per-meal details while truncating names. These are source-based mobile friction hypotheses.

**Plan:** Use semantic buttons and labels, visible focus states, named dialogs, correctly associated errors, and active-navigation semantics. Make touch targets generous and check layouts at 320/390/768-pixel widths, zoom, and both themes. Use stacked ingredient editor rows on phones, collapsed shopping breakdowns, readable quantities, and text-labeled primary actions. Consider persistent Plan/Shop/Recipes navigation if user testing supports it. Follow [W3C's control naming and role guidance](https://www.w3.org/WAI/WCAG22/Understanding/name-role-value) and [WCAG 2.2](https://www.w3.org/TR/WCAG22/).

**Done when:** A keyboard and screen-reader user can plan a meal and check/undo an item; the mobile core flows avoid horizontal page scrolling; text and controls meet the chosen WCAG AA targets in both themes.

### 7. Add behavioral tests and delivery checks

**Evidence:** Static typechecking and linting pass when invoked directly, yet the authorization, duplicate-write, and cascade issues remain. No checked-in automated test suite was found.

**Plan:** Start with API integration tests against an isolated MySQL database containing two groups. Cover authorization, cascades, idempotency, quantities, and dates. Add a small browser suite for onboarding → recipe → meal → shopping → undo, plus failed saves and two-client synchronization. Put lint, typecheck, tests, dependency checks, and a configured build in CI. Use synthetic test users and isolated services rather than production credentials.

**Done when:** Each critical fix has a regression test and a failing required check prevents merging. Avoid a broad coverage-percentage target before the important behaviors are covered.

### 8. Make planning and time handling consistent

**Evidence:** [Calendar](D:/Code/food-organizer/src/app/calendar/page.tsx:37) displays a fixed 21-day timeline without range navigation. Server list/date boundaries use server-local dates, while browser display uses browser-local dates. [DateTimeField](D:/Code/food-organizer/src/app/_components/forms/datetimeField.tsx:7) is typed as a string and emits an offset-free local datetime string into a form otherwise initialized with `Date` values. Server-side date coercion can interpret edited values differently when client and server time zones differ; this needs a runtime cross-time-zone test. Meal servings permit fractions in validation despite being an integer in Prisma, and the slider offers zero although validation rejects it.

**Plan:** Define a household time zone and explicit conversion at the form/API boundary. Use half-open local-day ranges converted to instants for querying. Align numeric validation with storage. Add Today/Previous/Next week controls, clear meal times, duplicate/move meal actions, and a visible shopping date range. Default planning and shopping to a practical week while preserving configurable longer ranges.

**Done when:** Editing a meal preserves its intended household time across browser/server zones and DST boundaries; servings reject fractional/zero values consistently; the displayed shopping range explains which meals contribute.

### 9. Complete everyday management and discovery

**Evidence:** [Ingredient search](D:/Code/food-organizer/src/app/ingredients/page.tsx:32) uses `??` between boolean match results; the first boolean is never nullish, so descriptions/details are not searched. Custom list editing/deletion is not connected to the shopping UI. Category editing has no endpoint/UI, and deletion has no management UI. Recipe details show fixed servings and lack a direct Plan this recipe action; recipes have no delete/archive workflow. The recipe model and detail screen support a cover image, but the recipe form and input schema do not expose setting one.

**Plan:** Fix search and add clear no-results/reset-filter states. Implement custom-item edit/delete and safe category management after ranks 2–3. Add a serving scaler, Plan this recipe, duplicate/archive recipe actions, and a read-only cooking view. Connect recipe images if users value them. Validate demand before adding recipe import, pantry tracking, nutrition, or other large features.

**Done when:** Users can correct or remove an item they created, find ingredients by details, scale displayed quantities without changing the stored recipe, and plan from a recipe in a short flow.

### 10. Reduce onboarding friction and membership inconsistencies

**Evidence:** New users must understand groups and copy a UUID invite code before reaching the product. Invite codes have no copy/link/revoke controls. A signed-in home page remains a marketing page. [Group onboarding](D:/Code/food-organizer/src/server/api/routers/groupRouter.ts:14) changes Clerk metadata inside a database transaction even though the external API cannot roll back with MySQL. Join/leave flows rely on user reloads and selected cache invalidations rather than an explicit membership/session transition contract.

**Plan:** Explain that a group is a shared household and allow a clear Just me path that creates one. Add invitation links with expiry and revocation, a first-recipe/first-meal checklist, and a useful Today/This week landing view for members. Make membership persistence authoritative, reconcile Clerk metadata after commit, refresh session claims explicitly, and clear old group query/subscription state on a transition.

**Done when:** A new user understands the next step and reaches a useful shopping list; expired invitations explain recovery; join/leave cannot leave the database, session, and UI disagreeing about membership.

### 11. Make reminders dependable and user-controlled

**Evidence:** [sendSMS](D:/Code/food-organizer/src/server/sms.ts:20) neither awaits/returns `fetch` nor checks response status, so the cron's `Promise.all` does not wait for network delivery. Missing credentials can still result in a success response. [Reminder generation](D:/Code/food-organizer/src/app/api/cron/route.ts:71) queues a header-only message for users with no qualifying meals. Date boundaries retain minutes/seconds in `setHours(0)`. There is no delivery deduplication or explicit notification preference. Phone validation makes clearing an existing number awkward: empty text fails validation and omitted `undefined` does not clear the database field.

**Plan:** Await provider responses, validate success, use timeouts and retriable/idempotent delivery records, skip empty reminders, and use household-local dates. Add a notification toggle and clearable nullable phone number. Report skipped/failed deliveries honestly and add focused alerts for failures. Do not send real messages during tests.

**Done when:** Provider failure cannot be reported as delivery success; rerunning a cron window does not duplicate reminders; users with no meals receive nothing; disabling reminders works without removing account information.

### 12. Reduce unnecessary server and browser work

**Evidence:** [List calculation](D:/Code/food-organizer/src/server/api/routers/listRouter.ts:171) queries purchases once per meal and publishes full snapshots during reads. Checking an aggregated item sends one mutation and repeated recalculations per contribution. Every subscription listens on a global channel before filtering its group. Recipe lists fetch full records including instructions, although cards need only summaries. Ingredient cards instantiate detail queries after the collection has already been fetched. The recipe viewer loads the editor and editing plugins in read-only mode.

**Plan:** Batch purchase reads and mutations, select summary fields, separate group event channels, and measure query count/payload size before indexing. Add targeted composite indexes based on query plans; do not assume foreign keys have no indexes. Render validated recipe blocks without loading the editor in the viewing path. Add pagination/server-side filtering when collection size warrants it. Preserve initial server-prefetched data where it improves visible load time.

**Done when:** Shopping computation no longer grows by one query per meal; aggregate check is one request; list cards do not fetch instruction bodies; measured latency and payload budgets improve on a representative dataset.

### 13. Repair deployment assumptions and simplify code ownership

**Evidence:** [Docker Compose](D:/Code/food-organizer/docker-compose.yml:17) supplies SQLite while Prisma uses MySQL. [Dockerfile](D:/Code/food-organizer/Dockerfile:59) copies `.next/standalone`, but [Next configuration](D:/Code/food-organizer/next.config.js:12) comments out standalone output. Docker uses Node 23, which is [end of life](https://nodejs.org/en/about/previous-releases). The entrypoint does not stop explicitly after a failed migration. Repository instructions name an image token differently from the actual `BLOB_READ_WRITE_TOKEN` configuration.

Business logic is coupled across routers; browser helpers include an obsolete server event emitter; form components live under `src/server`; modal and mutation patterns are duplicated. Editor JSON accepts arbitrary strings, has an unguarded parse path, and lacks instance destruction on unmount. Blob uploads are public and lack tracked ownership/cleanup; confirm that public images match the product's privacy expectations.

**Plan:** Make MySQL the documented development/deployment path or explicitly maintain another supported path. Use a supported Node LTS, fix standalone output, fail startup on migration errors, and verify a clean container build with disposable services. Make lint independent of app secrets. Extract small shopping/membership/reminder services, share form/mutation/modal behavior, align naming, validate versioned instruction blocks, and clean up editor instances and unused uploads. Document backup/restore and test a restore before risky data migrations.

**Done when:** A clean checkout can follow the documented setup, checks run without production secrets, the container starts against the intended database, failed migrations stop startup, and service boundaries make the critical behaviors straightforward to test.

### 14. Improve presentation after the core flows work

**Evidence:** The live landing page presents generic feature cards rather than showing the recipe → meal → shopping workflow. It exposes a Debugging-Infos control; the signed-in source serializes user/database details there. The UI mixes FoodOrganizer/FoodManager naming, hyphenation, generic Submit labels, icon libraries, and inconsistent page headings/spacing.

**Plan:** Remove production debug UI, standardize names and action wording, use a small set of theme-aware typography/spacing patterns, and show a concrete product example. Give members a task-focused home page. Keep the current component stack and improve it incrementally.

**Done when:** Main screens have consistent headings and clear primary actions, the product explains its value through a concrete workflow, and debugging details are confined to development tools.

## Delivery sequence

Estimates assume one developer familiar with the stack and access to isolated test services. They are planning ranges, not commitments; the complete optional feature backlog is outside them. Add regression tests with every high-risk fix rather than waiting for a separate testing phase.

| Phase | Approximate effort | Deliverables | Exit gate |
| --- | --- | --- | --- |
| 0 — Patch and establish a safe baseline | 1–2 days | Verify deployment version; patch dependencies; configure isolated test services; separate lint from runtime configuration | Patched preview passes auth/render/upload/subscription smoke checks |
| 1 — Protect household data | 3–5 days | Membership-required procedures; scope every target and relation; safe category deletion; preserve recipe ingredient IDs; clean duplicates and add constraints | Two-group authorization tests and purchase-history regression tests pass; migration backup/restore rehearsed |
| 2 — Make the core workflow dependable | 4–7 days | Custom-item fixes; consistent list events; batch/idempotent purchases; failed-save recovery; initial/reconnect reads; date/number boundary fixes | Recipe → meal → list → check → undo works across two clients and under failed requests |
| 3 — Improve daily usability | 5–8 days | Accessible controls; mobile forms/list rows; range navigation; ingredient search; serving scaler; Plan this recipe; custom-item management; onboarding guidance | Authenticated mobile and keyboard walkthroughs pass; users can complete core tasks without assistance |
| 4 — Harden operation and reduce cost | 3–5 days | Reminder delivery/preferences; clean container/setup; focused monitoring; batched queries; lighter recipe viewing | Clean setup and restore work; reminder retries do not duplicate; representative performance checks meet agreed budgets |

After these phases, select larger features using observed demand: recipe import, reusable meal plans, richer pantry quantities, offline write queues, or recipe discovery. Their priority should come from user task frequency and failure data rather than implementation novelty.

## Measurement and release checks

Capture a baseline before setting performance or conversion targets; this review did not measure current production usage or latency. Avoid collecting recipe contents, phone numbers, or other personal data in analytics.

- Security/data: zero cross-group successes in the authorization matrix; no purchase loss after unrelated edits; no duplicate records under concurrent retries.
- Reliability: failed saves remain recoverable; no permanent spinner after a settled failure; two clients converge after reconnection.
- Usability: track completion and time for creating a first meal, finding a recipe, and checking/undoing an item; observe a few existing users on phones.
- Accessibility: manual keyboard/screen-reader checks plus automated checks of core screens, light/dark themes, narrow widths, and zoom.
- Operations: reminder success/failure/skipped counts, duplicate deliveries, server errors, stale subscription duration, and successful backup restores.
- Performance: p95 list computation time, database query counts, payload bytes, and initial recipe-view JavaScript on a realistic seeded dataset.

The first release should focus on ranks 1–5, accompanied by the essential tests from rank 7. These changes protect the existing value of the app and provide a stable base for the larger usability and feature work.
