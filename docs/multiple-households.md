# Multiple households and recipe sharing

The implementation keeps the Prisma Group model and uses “household” in the UI. The steps at the end describe the original rollout plan. The current schema uses the following compatibility choices.

- User.groupId stores the default. GroupMembership is the membership record. The API returns defaultGroupId and the active groupId separately. Clerk metadata mirrors only the default for compatibility and never authorizes a request.
- A shared meal points to a local Recipe with isSnapshot set. Its sourceRecipeId is provenance only. There is no cascading foreign key from the original to the receiving household. snapshotLines preserves the original cooking list, including one-off ingredients. Local RecipeFoodItem rows hold only catalog-backed lines, so purchases continue using the existing foreign keys.
- CustomListItem.mealId links one-off items to the meal. The server groups equivalent lines and stores the combined quantityPerServing. Saving the meal and all linked items in one serializable transaction, with a request ID for retries, avoids duplicate entries.
- Deploy the migration and new application together. Pause older writers while migrating. Older versions do not supply Meal.groupId. Restart development servers after generating the client so cached Prisma instances pick up the new schema.


## What someone using the app would see

Louis belongs to Personal and Family. Personal has a default badge. Switching to Family in the header changes the recipe library, meal planner, shopping list, ingredients, time zone and household settings together. It leaves the default alone.

When Louis creates soup while viewing Family, the **Saved in** dropdown starts on Personal. Louis can select Family as the owner or keep Personal and select Family under **Share with**. Leave this unchecked initially to avoid accidental disclosure. Save opens the original in Personal if private, or the shared view in Family if shared. Explain the destination before saving. From an existing recipe, **Share** opens a checklist of other eligible households. Changes take one save, with no invite codes or manual duplication. Show the source on shared recipes without exposing the source household's member list or private name to recipients.

Family can read the latest recipe and plan it for dinner. Only Family sees that dinner, its serving count, purchases and reminders. If Louis later changes the recipe, the next planned dinner uses the new version. Dinner already on the calendar keeps its original quantities. Removing Family from the checklist prevents new use and keeps existing dinners intact.

## Ownership rules to confirm

- Each account with memberships has one default household. New recipes default to that household and can be saved in the current one. Duplicates belong to the default. Changing the default affects future creations only. Existing recipes stay with their owning household, including after the author leaves. Moving existing recipes is a separate, explicit operation outside this rollout.
- A personal household is an ordinary one-member group. Offer “Create personal household” with one click and an explicit choice to make it default. Keep existing accounts in their current household. Explain that all members of the default household see new recipes.
- Preserve collaborative editing inside the owning household. Only the recipe creator can grant access, and they must belong to both households.
- Recipients can read and plan. They cannot edit, re-share, duplicate, archive or restore the original. Any owning member can revoke a grant, and recipients can remove it for their household. Revoke a grant when its grantor leaves either side. Archive hides the recipe from new planning and revokes grants. Restoring requires sharing again.
- Keep likes and comments local. Start with owner-side interactions only on originals. Exclude these relations and counts from recipient responses. If recipient discussion is needed later, scope it by recipient household and recipe.
- Before leaving the default, choose another in the same transaction. Leaving the final membership returns to onboarding. Warn about loss of access and prevent accidentally abandoning the last member's household until an explicit retention or deletion flow exists.

## Original design and authorization

| Record | Proposed change |
| --- | --- |
| User | Replace groupId with nullable defaultGroupId. Require a matching membership whenever set. |
| GroupMembership | Composite primary key (userId, groupId), index (groupId, userId), joinedAt and remindersEnabled. |
| Recipe | Keep groupId as owner. Add nullable createdById for meal snapshots and deleted accounts. |
| RecipeShare | Unique (recipeId, recipientGroupId), index (recipientGroupId, recipeId), grantedById and createdAt. No self-grants. |
| Meal | Add groupId and index (groupId, datetime). Retain source recipe ID for provenance. A foreign recipe ID never authorizes reading its source. |
| Meal snapshot and lines | Keep the cooking content, ingredient names, units, per-serving quantities and notes for each planned shared meal. Each line either references a local FoodItem or is marked manual with no catalog reference. |
| CustomListItem | Add an optional unique snapshotLineId for a manual item linked to a meal. Ordinary manual items keep this field empty. |
| BoughtFoodItem | Support a catalog-backed snapshot line as an alternative to the original recipe line. Enforce exactly one source and verify the line belongs to that meal and household. Manual lines use CustomListItem.boughtAt exclusively. |
| ReminderDelivery | Deduplicate by (userId, groupId, localDate). |

Clerk identifies the user. The database already checks membership in src/server/api/trpc.ts and src/server/membership.ts. Replace the single User.groupId lookup with a shared resolver. Keep account operations (list memberships, create, join, set default) authenticated and independent of the current selection. Preserve transactional, single-use invite consumption. Serialize membership/default changes on the user row and reject duplicate joins without consuming an invite. Retire the single Clerk groupId mirror after old clients are retired.

Use household routes such as /h/[groupId]/recipes. Scope the layout, server prefetch, tRPC batch and subscription URLs, and React Query provider to the same selection. Validate the requested group against the signed-in user for every request. Use the default for unscoped entry and legacy links when appropriate. For an explicit inaccessible household show a switcher or access error. Never silently reroute a write. Two tabs can work in different households. Cancel stale queries, detach subscriptions and guard unsaved forms on switch. Recheck membership before delivering subscription events and invalidate connected clients after revocation.

Keep ctx.groupId as the validated active household. Define separate service methods for owned edits, visible recipe reads and planning. A visible read requires ownership by the active group or an active share to it. Return only cooking fields and display ingredients for shared reads. Apply the same predicate to list, search and detail. Keep every other tenant filter intact. Check grants, both memberships and the recipe owner within a transaction for sharing. Coordinate plan creation and revocation on the same grant row so a revoked share cannot create another meal.

## Creation, planning and images

1. Resolve the default when opening a new draft. Use the selected household’s ingredient catalog, including quick-create, and its upload ownership for covers and instruction photos. Bind the expected owner to the draft and check it again on save. If the draft still targets the default and the default changed, ask the user to reopen or reconcile the draft. Existing edits always target the original owner. Create the recipe and selected grants atomically.
2. Keep normal owner meals on the existing path. For a shared meal, copy only the cooking fields needed to prepare it. Resolve ingredients in the planning household using the review below. Do not expose source inventory or purchase history.
3. In mealRouter, listRouter, shopping and reminders, scope by Meal.groupId first. Read shared meals from their snapshots even after revocation. Route purchase, undo, serving changes and reminder text through the appropriate local lines. Preserve existing purchase protections. Prevent source deletion cascading into another household's meals by replacing the current Recipe-to-Meal cascade with restrictive deletion and using archive. Define source deletion and retention before enabling physical household deletion.
4. Bind upload token generation to a validated draft or edit owner. The signed callback keeps that owner even if the user switches. Track snapshot references to cover and instruction blobs so image cleanup checks all retained uses without revealing recipient data. Existing public blob URLs remain accessible to people who know them. Communicate this and snapshot retention in the share dialog.
5. Publish shopping invalidations only to the planning household. Invalidate affected recipe lists and details on edits, archive and share changes. Send identifiers or invalidation events only. Re-fetch under current authorization. Iterate memberships for reminders, use each group's time zone and include the household name. Opt new secondary memberships out of reminders until enabled.

## Reviewing ingredients when planning a shared recipe

After choosing the date and servings, check the planning household's ingredient catalog. Automatically reuse a single exact match on normalized name, ingredient details and unit. Ignore recipe-specific preparation notes when matching. Never guess between duplicates or convert units silently. If everything matches, finish planning without an extra screen.

Otherwise show one review with the household name, meal, servings and a summary such as **6 ingredients matched · 2 need a choice**. Keep matched rows collapsed. Show the scaled amount and two choices on each missing row. Example selections for four servings in Family follow.

| Ingredient | Amount | Add to Family ingredients | Shopping list only |
| --- | ---: | :---: | :---: |
| Rice vinegar | 30 ml | Selected | |
| Star anise | 2 pieces | | Selected |

- **Add to Family ingredients** creates a reusable catalog entry with the recipe's name, details and unit. Use the normal shopping calculation with local categories, package multiples and shopping exclusions. Future plans can match the new entry automatically.
- **Shopping list only** creates a one-off entry under **Manually added** with the scaled quantity, unit and meal name. It creates no FoodItem and appears only once. The next time the recipe is planned, ask again if the ingredient is still missing.
- For ambiguous matches, also offer a picker for compatible existing local ingredients. Group repeated identical ingredients into one decision while preserving each cooking line. Require a choice for each unresolved ingredient before enabling **Plan meal**. Cancel leaves the catalog, calendar and shopping list untouched.

### Saving and subsequent changes

Preview is read-only. On confirmation, validate membership, grant, recipe version and local matches again. Calculate quantities on the server. If the recipe or matches changed, refresh the review and retain unaffected choices. Serialize competing catalog additions within the household, recheck matches and make confirmation idempotent. Save the meal, snapshot, new ingredients and linked manual items in one transaction. Notify the planning household after commit.

Exclude manual snapshot lines from the calculated shopping list. Filter outstanding linked manual items by the meal's date range while leaving ordinary manual items independent of dates. Rescheduling moves linked items with their meal. Serving changes recalculate unbought quantities from the snapshot. Preserve purchased amounts and recalculate on undo. Include linked purchases in the existing guard against deleting or replacing a meal until purchases are undone. On deletion or replacement, remove only that meal's unbought linked items. Keep reusable ingredients. Scope every linked item lookup to the planning household and its meal.

Test automatic matches, mixed choices, incompatible units, repeated ingredients, cancellation, concurrent confirmations, stale previews and revoked access. Verify a second plan reuses the saved ingredient and prompts again for the one-off item. Check date filtering, serving changes, purchase and undo, meal removal and isolation from unrelated manual items.

## Original rollout and acceptance gates

1. **Expand and backfill.** Add membership, default and meal owner fields. Backfill from User.groupId and Meal.recipe.groupId, copy reminder preferences and preserve delivery history. Verify matching counts, no invalid defaults or orphan meals and unchanged shopping totals. Keep legacy fields synchronized for single-household users during deployment. Repeat reconciliation before enabling multiple memberships.
2. **Introduce explicit context.** Update middleware, layouts, account and group pages, server and browser tRPC clients, uploads, Redis and cron. Test old links, stale tabs, concurrent joins, forged household IDs, onboarding and revoked sessions. Enable the switcher only once every path uses the new resolver. Rollback after multiple memberships exist must retain the membership-aware reader.
3. **Separate creation from selection.** Add default settings, personal household shortcut and editor destination. Verify the default and current choices use the selected catalog and uploads, and duplicates still go to Personal. Test a default change during editing.
4. **Add sharing and local planning behind a flag.** Implement grants, ingredient mapping, snapshots, purchase handling and image retention together. Test with a user in both groups, one member in each group and an unrelated third group. Verify read-only access, no private metadata, unchanged owner shopping totals, edit after purchase, revoke during planning, archive, leave, reminder isolation and cleanup. Exercise the full flow against MySQL and Redis and in two authenticated browser tabs.
5. **Contract.** Once legacy clients and jobs are gone, remove User.groupId, old claim synchronization and obsolete constraints. Update onboarding copy, German translations, repository guidance and integration fixtures. Monitor access failures and duplicate reminders. Disable new grants and new shared planning independently if needed while retaining existing meal reads.

The first useful release is steps 1–3. Step 4 delivers sharing. Do not expose shares to the existing planner before it can distinguish recipe ownership from meal ownership.
