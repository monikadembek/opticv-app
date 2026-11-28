# Implementation Plan — Task 140: cv-builder-limits-check

## Inputs

- Spec: `02-spec.md`
- Review: `03-spec-review.md` — **PASS WITH ISSUES**, no critical issues. The plan settles the review's non-critical points through implementation decisions (see "Decisions resolving review findings"). The spec itself is unchanged.

## Decisions resolving review findings

| Review finding | Decision in this plan |
|---|---|
| NC#1 stale data on entry, NC#2 snapshot vs reactive | The builder makes a **one-time entry decision**. In create mode it calls `reload()`, waits until the usage resource status is `resolved` (or `error`), then stores the result in a local signal. After that, usage reloads never swap the form out. |
| NC#3 loading vs failed state | `PlanUsageStore` exposes `usageStatusState` (the `httpResource` `status()`), so the component can tell `loading`/`reloading`/`idle` apart from `resolved` and `error`. |
| NC#4 hedged reload after create (§8) | **No** extra reload in the builder. `Dashboard.ngOnInit` already calls `planUsageStore.reload()`, and save navigates to `/dashboard`. |
| NC#5 hedged PostHog union (§3) | `'usage_meter_cvs'` is removed from `Dashboard.onUpgradeClicked`'s union and `'usage_meter_cv_builder'` is added. |
| NC#6 loading indicator | Reuse the builder's existing `.loading-state` markup (`pi pi-spin pi-spinner`) and add `role="status"`. |
| Unclear §6 a11y approach | Use `aria-describedby` pointing to an `sr-only` span. The button keeps its accessible name "Create a CV from scratch". |
| Unclear §2 fallback format | Fallback shows just the number (`{{ cvStore.cvList().length }}`), as it does today. |
| Block reason used in several places | Add `cvBuilderBlockReason` computed (`'CV_BUILDER' \| 'STORED_CVS' \| null`) to the store, so the tooltip, meter and message logic all use one source. `isCvBuilderBlocked` is derived from it. |

---

## Step 1 — Shared types

**File:** `packages/shared/datatypes/src/lib/datatypes.ts`

- [ ] `TIER_LIMITS.BASIC.maxStoredCvs`: `5` → `30`.
- [ ] `TIER_LIMITS.PRO.maxStoredCvs`: `10` → `50`.
- [ ] No other changes (`features.CV_BUILDER` values stay the same).

---

## Step 2 — Backend: stored-CV check in `createManualCv`

**File:** `apps/opticv-be/src/app/cv/cv.service.ts`

- [ ] In `createManualCv(body, userId)`, after `resolveTierAndPeriod(userId)` and **before** `quotaService.checkAndConsume(...)`:
  - [ ] Read `maxStoredCvs` from `TIER_LIMITS[tier].maxStoredCvs` (`tier` = effective tier returned by `resolveTierAndPeriod`).
  - [ ] Count active CVs with `this.prisma.cvDocument.count({ where: { userId, isActive: true } })`.
  - [ ] If `activeCount >= maxStoredCvs`, throw `new ForbiddenException({ code: 'CV_LIMIT_EXCEEDED', limit: maxStoredCvs })`. This is the same shape as `uploadCv`. `ForbiddenException` and `TIER_LIMITS` are already imported.
- [ ] `uploadCv` stays as it is (out of scope).

**File:** `apps/opticv-be/src/app/cv/cv.service.spec.ts` (`createManualCv` describe block)

- [ ] New test: `cvDocument.count` resolves to the FREE cap (`1`), so the method rejects with `ForbiddenException` carrying `{ code: 'CV_LIMIT_EXCEEDED', limit: 1 }`, `checkAndConsume` is **not** called, and `cvDocument.create` is **not** called.
- [ ] New test: an effective-tier cap is used (e.g. a BASIC `ACTIVE` subscription mock with `count` = 29), so the method proceeds and `checkAndConsume` is called with `'BASIC'`.
- [ ] Existing tests keep passing (default `count` mock resolves `0`).

---

## Step 3 — Frontend store: `PlanUsageStore`

**File:** `apps/opticv-web/src/app/core/stores/plan-usage.store.ts`

Add inside the existing `withComputed`:

- [ ] `usageStatusState` — `computed(() => api.usageStatus.status())` (type `ResourceStatus` from `@angular/core`).
- [ ] `cvBuilderQuota` — `computed<QuotaStatus | null>` finding `feature === 'CV_BUILDER'` in `api.usageStatus.value()?.quotas`, otherwise `null`. Same pattern as `optimizationQuota`.
- [ ] `isAtCvBuilderLimit` — `computed(() => { const q = cvBuilderQuota(); return q !== null && q.used >= q.limit; })`.
- [ ] `cvBuilderBlockReason` — `computed<'CV_BUILDER' | 'STORED_CVS' | null>`: `'CV_BUILDER'` if `isAtCvBuilderLimit()`, otherwise `'STORED_CVS'` if the existing `isAtCvLimit` is true, otherwise `null`. Pull `isAtCvLimit` into a local `const` first so both the returned object and this computed can use it.
- [ ] `isCvBuilderBlocked` — `computed(() => cvBuilderBlockReason() !== null)`.

**File:** `apps/opticv-web/src/app/core/stores/plan-usage.store.spec.ts`

- [ ] Extend the `UserSettingsApiService` mock's `usageStatus` with `status: signal<ResourceStatus>('idle')` (alongside `value`).
- [ ] Tests: `cvBuilderQuota` returns the CV_BUILDER entry or `null` when it is missing or usage is `null`.
- [ ] Tests: `isAtCvBuilderLimit` false below the limit, true at it and above it.
- [ ] Tests: `cvBuilderBlockReason` gives `null` / `'STORED_CVS'` / `'CV_BUILDER'`, and `'CV_BUILDER'` when both limits are reached.
- [ ] Tests: `isCvBuilderBlocked` matches the reason.
- [ ] Test: `usageStatusState` reflects the mocked `status` signal.

---

## Step 4 — Dashboard

**File:** `apps/opticv-web/src/app/features/dashboard/dashboard.html`

- [ ] **Create CV button** (header):
  - [ ] Wrap `<p-button>` in a `<span>` with `pTooltip` bound to `createCvBlockedMessage()`, `tooltipPosition="bottom"`, `[tabindex]="planUsageStore.isCvBuilderBlocked() ? 0 : -1"` (or no tabindex when not blocked), and `[attr.aria-describedby]` pointing to the sr-only span id only while blocked.
  - [ ] Add `[disabled]="planUsageStore.isCvBuilderBlocked()"` to `<p-button>`. Keep the existing `routerLink`, `ariaLabel`, `icon` and `size`.
  - [ ] Add `<span id="create-cv-blocked-reason" class="sr-only">{{ createCvBlockedMessage() }}</span>`, rendered only while blocked (`@if`).
- [ ] **"CV's stored" stats card value:** `@if (planUsageStore.storedCvs(); as cvs) { {{ cvs.used }} / {{ cvs.limit }} } @else { {{ cvStore.cvList().length }} }`. The label stays the same.
- [ ] **Usage section:**
  - [ ] Render condition: `planUsageStore.optimizationQuota() || planUsageStore.cvBuilderQuota()`.
  - [ ] Heading text: `Current billing period`.
  - [ ] Replace the "CVs stored" `app-usage-meter` with: `@if (planUsageStore.cvBuilderQuota(); as quota)` → `app-usage-meter` with `label="CVs built"`, `[used]`, `[limit]`, `[resetsAt]="quota.resetsAt"`, `[resetLabel]="planUsageStore.resetLabel()"`, `[canUpgrade]="planUsageStore.canUpgrade()"`, `(upgradeClicked)="onUpgradeClicked('usage_meter_cv_builder')"`.

**File:** `apps/opticv-web/src/app/features/dashboard/dashboard.ts`

- [ ] Import `TooltipModule` from `primeng/tooltip` and add it to `imports`.
- [ ] Add `readonly createCvBlockedMessage = computed<string | null>(...)` based on `planUsageStore.cvBuilderBlockReason()`:
  - `'CV_BUILDER'` → `"You've reached your CV builder limit for this billing period."`
  - `'STORED_CVS'` → `"You've reached your limit of stored CVs. Delete a CV to create a new one."`
  - `null` → `null`
- [ ] Add `computed` to the `@angular/core` import.
- [ ] Change the `onUpgradeClicked` parameter type to `'usage_meter_optimizations' | 'usage_meter_cv_builder'`.

**File:** `apps/opticv-web/src/app/features/dashboard/dashboard.spec.ts`

- [ ] Update the heading assertion (line ~596) to `Current billing period`.
- [ ] Replace the `'1 of 5 CVs stored'` assertions (lines ~599, ~611) with CV_BUILDER meter assertions (`CVs built`), using a mocked CV_BUILDER quota in the usage fixture.
- [ ] Update the `onUpgradeClicked('usage_meter_cvs')` test (line ~628) to use `'usage_meter_cv_builder'`.
- [ ] New: the stats card shows `used / limit` when usage is loaded, and falls back to the list length when usage is `null`.
- [ ] New: "Create CV" is enabled when no limit is reached, and disabled when the CV_BUILDER quota is reached or when the stored-CV limit is reached.
- [ ] New: the sr-only reason text matches the block reason, and is absent when not blocked.
- [ ] Make sure the existing "Create CV button linking to /cv-builder" test (line ~167) still passes. Update its selector if the wrapper changes the query path.

---

## Step 5 — Settings

**File:** `apps/opticv-web/src/app/features/settings/settings.html`

- [ ] Change the usage section heading text from `Usage this month` to `Current billing period usage`.
- [ ] Restyle the stored-CV row (spec §4): label `Total number of stored CV documents` in the section-heading style, `mt-2` on the `<li>`, `border-t-1 border-gray-200` on the row, `pt-4` on the label and the value. No other changes.

**File:** `apps/opticv-web/src/app/features/settings/settings.spec.ts`

- [ ] Add or update an assertion that the usage section heading reads `Current billing period usage` (and `Usage this month` is absent) when usage status has a value.

---

## Step 6 — CV builder: entry-time limit check (create mode only)

**File:** `apps/opticv-web/src/app/features/cv-builder/cv-builder.ts`

- [ ] Inject `PlanUsageStore` as `readonly planUsageStore`.
- [ ] Add `UsageMeter` (`../../shared/usage-meter/usage-meter`) to `imports`. `RouterLink` and `ButtonModule` are already imported.
- [ ] Add local state `readonly entryLimitCheck = signal<'checking' | 'allowed' | 'blocked'>('allowed')` and `readonly blockReason = signal<'CV_BUILDER' | 'STORED_CVS' | null>(null)`.
- [ ] In the constructor branch where there is **no** `id` (create mode, next to `markAsSaved()`):
  - [ ] Set `entryLimitCheck` to `'checking'`.
  - [ ] Call `this.planUsageStore.reload()`.
- [ ] Add an `effect` in the constructor that runs only while `entryLimitCheck() === 'checking'`:
  - [ ] Read `planUsageStore.usageStatusState()`.
  - [ ] `'resolved'`: read `planUsageStore.cvBuilderBlockReason()` once, set `blockReason`, and set `entryLimitCheck` to `'blocked'` (reason non-null) or `'allowed'` (null).
  - [ ] `'error'`: set `entryLimitCheck` to `'allowed'` (fail open).
  - [ ] Any other status (`idle`, `loading`, `reloading`, `local`): do nothing (stay `'checking'`).
  - [ ] After the first decision the effect returns early, so later reloads don't change the UI.
- [ ] Edit mode (`id` present): `entryLimitCheck` stays `'allowed'`, and there is no reload or check.
- [ ] Add `onUpgradeClicked(): void` that captures PostHog `upgrade_cta_clicked` with `{ page: 'cv_builder', place: 'cv_builder_limit_prompt' }`. Import `posthog` the same way `dashboard.ts` does. The "View plans" button and the usage meter's `upgradeClicked` output both call it.
- [ ] In `save()` error handling, add `CV_LIMIT_EXCEEDED` to the codes that suppress the generic "Save failed" toast (alongside `QUOTA_EXCEEDED`, `FEATURE_NOT_AVAILABLE`).
- [ ] No change to `canDeactivate`. `markAsSaved()` already runs in create mode, so `hasUnsavedChanges()` stays `false` in the checking and blocked states.

**File:** `apps/opticv-web/src/app/features/cv-builder/cv-builder.html`

- [ ] Extend the top-level `@if` chain. Branch order:
  1. `loadError()`: existing, unchanged.
  2. `loading()`: existing "Loading CV…", unchanged.
  3. **New** `entryLimitCheck() === 'checking'`: reuse the `.loading-state` markup with `role="status"`, spinner `aria-hidden="true"`, text "Checking your plan limits…".
  4. **New** `entryLimitCheck() === 'blocked'`: the limit-reached panel (below).
  5. `@else`: the existing builder layout, footer and export dialog, unchanged.
- [ ] Limit-reached panel: same structure and Tailwind classes as the `upload-cv.html` `isAtCvLimit` block, inside a container with an `h1` "Create CV" so the page keeps a heading.
  - [ ] `@if (blockReason() === 'CV_BUILDER')` with `@if (planUsageStore.cvBuilderQuota(); as quota)`:
    - `app-usage-meter` with `label="CVs built"`, `used`, `limit`, `resetsAt`, `resetLabel`, `canUpgrade` and `(upgradeClicked)="onUpgradeClicked()"`.
    - Info box (`role="status"`, `pi pi-info-circle` with `aria-hidden`): "You've reached your limit of **{limit}** CVs built in the current billing period." Then, `@if (quota.resetsAt)`, " Your limit resets on {resetsAt | date: 'mediumDate'}." Then, `@if (planUsageStore.canUpgrade())`, " Upgrade your plan to build more."
  - [ ] `@else` (stored-CV limit) with `@if (planUsageStore.storedCvs(); as cvs)`:
    - `app-usage-meter` with `label="CVs stored"`, `used`, `limit`, `canUpgrade` and `(upgradeClicked)="onUpgradeClicked()"`.
    - Info box: "You've reached your limit of **{limit}** stored CVs. Delete a CV from your dashboard", plus `@if (canUpgrade)` " or upgrade your plan", plus " to create a new one."
  - [ ] Buttons: "Go to dashboard" (`[outlined]="true"`, `size="small"`, `routerLink="/dashboard"`). `@if (planUsageStore.canUpgrade())` "View plans" (`size="small"`, `routerLink="/pricing"`, `(onClick)="onUpgradeClicked()"`).
- [ ] Import `DatePipe` in the component if it is not already imported (needed for the reset date).
- [ ] `<p-confirmDialog key="unsaved-changes">` stays outside the `@if` chain, unchanged.

**File:** `apps/opticv-web/src/app/features/cv-builder/cv-builder.spec.ts`

- [ ] Extend the `UserSettingsApiService` mocks (lines ~138, ~549, ~664, ~704, ~760) with `usageStatus: { value, status }` signals and `reloadUsageStatus: vi.fn()`. Existing suites default to status `'resolved'` with a usage fixture below limits, so current behavior is unchanged.
- [ ] New tests (create mode, no `id`):
  - [ ] Calls `reloadUsageStatus` on init.
  - [ ] Shows "Checking your plan limits…" and no form inputs while status is `'loading'`/`'reloading'`.
  - [ ] Status `'resolved'` + below limits → form is rendered.
  - [ ] Status `'resolved'` + CV_BUILDER quota reached → panel with "CVs built", limit text, reset date, "Go to dashboard", and "View plans" when the user can upgrade. No form inputs.
  - [ ] Status `'resolved'` + stored-CV limit reached → panel with "CVs stored" and the "Delete a CV" message.
  - [ ] PRO tier (`canUpgrade` false) → no "View plans" and no upgrade wording.
  - [ ] Status `'error'` → form is rendered (fail open).
  - [ ] The decision does not change once made: after an `'allowed'` decision, setting usage to over-limit plus `'resolved'` keeps the form shown.
  - [ ] "View plans" click captures PostHog `upgrade_cta_clicked` with `page: 'cv_builder'`, `place: 'cv_builder_limit_prompt'`.
- [ ] New tests (edit mode, `id` present): `reloadUsageStatus` is not called, and the form renders even when usage is over-limit.
- [ ] New test: `save()` error with `code: 'CV_LIMIT_EXCEEDED'` shows no "Save failed" toast.

---

## Step 7 — Pricing tests

**File:** `apps/opticv-web/src/app/features/pricing/pricing.spec.ts`

- [ ] Update hardcoded expectations: `'5 CV uploads stored'` → `'30 CV uploads stored'` (line ~120), `'10 CV uploads stored'` → `'50 CV uploads stored'` (line ~122).
- [ ] No change to `pricing.ts`.

---

## Step 8 — Verification

- [ ] `npm exec nx build datatypes` (dependants pick up the new `TIER_LIMITS`).
- [ ] `npm exec nx test opticv-be -- cv.service.spec`
- [ ] `npm exec nx test opticv-web`
- [ ] `npm exec nx run-many -t lint typecheck`
- [ ] `npm exec nx run-many -t build`
- [ ] `npm exec nx format:check` (run `format:write` if needed).
- [ ] Manual check (dev):
  - [ ] Dashboard stats card shows `x / limit`, and the usage card shows "Current billing period" and "CVs built".
  - [ ] At the limit, "Create CV" is disabled, and the tooltip shows on hover and on keyboard focus.
  - [ ] Going straight to `/cv-builder` at the limit shows the panel. Below the limit it shows the form.
  - [ ] `/cv-builder/:id` is unaffected.

---

## Files

### Modified

- `packages/shared/datatypes/src/lib/datatypes.ts`
- `apps/opticv-be/src/app/cv/cv.service.ts`
- `apps/opticv-be/src/app/cv/cv.service.spec.ts`
- `apps/opticv-web/src/app/core/stores/plan-usage.store.ts`
- `apps/opticv-web/src/app/core/stores/plan-usage.store.spec.ts`
- `apps/opticv-web/src/app/features/dashboard/dashboard.html`
- `apps/opticv-web/src/app/features/dashboard/dashboard.ts`
- `apps/opticv-web/src/app/features/dashboard/dashboard.spec.ts`
- `apps/opticv-web/src/app/features/settings/settings.html`
- `apps/opticv-web/src/app/features/settings/settings.spec.ts`
- `apps/opticv-web/src/app/features/cv-builder/cv-builder.ts`
- `apps/opticv-web/src/app/features/cv-builder/cv-builder.html`
- `apps/opticv-web/src/app/features/cv-builder/cv-builder.spec.ts`
- `apps/opticv-web/src/app/features/pricing/pricing.spec.ts`

### Created

- None.
