# Task Specification

## Source

Azure DevOps Task: 140 — Check CV_BUILDER limit before creating new cv in the app, changes in TIER_LIMITS and displayed stats

## Goal

1. Raise the stored-CV limits for paid plans (`maxStoredCvs`: BASIC → 30, PRO → 50).
2. Make the dashboard stats show stored CVs against the plan limit, and show CV_BUILDER usage (instead of stored CVs) in the usage card.
3. Rename the "Usage this month" heading to **"Current billing period"** on the dashboard and **"Current billing period usage"** on the settings page, and visually separate the stored-CV row in the settings usage section.
4. Prevent creating a new CV in the CV builder when the user has reached either the **CV_BUILDER quota** or the **stored-CV limit (`maxStoredCvs`)** — enforced in the frontend (dashboard button + `/cv-builder` page) and in the backend (`createManualCv`).

## Context

- **Shared types:** `packages/shared/datatypes/src/lib/datatypes.ts` — `TIER_LIMITS`, `QuotaStatus`, `UsageStatus`.
- **Backend:**
  - `apps/opticv-be/src/app/cv/cv.service.ts` — `createManualCv()` currently checks and consumes only the `CV_BUILDER` quota via `QuotaService.checkAndConsume()`. It does **not** check `maxStoredCvs`. `uploadCv()` already checks `maxStoredCvs` and throws `ForbiddenException({ code: 'CV_LIMIT_EXCEEDED', limit })`.
  - `apps/opticv-be/src/app/users/users.service.ts` — `getUsageStatus()` (`GET /api/users/me/usage`) already returns all feature quotas, including `CV_BUILDER`, plus `storedCvs: { used, limit }`.
- **Frontend (`apps/opticv-web/src/app`):**
  - `core/stores/plan-usage.store.ts` — `PlanUsageStore` (computed values over `UserSettingsApiService.usageStatus` / `userProfile` `httpResource`s): `optimizationQuota`, `storedCvs`, `isAtCvLimit`, `canUpgrade`, `resetLabel`, `reload()`.
  - `features/dashboard/dashboard.html|ts` — "Create CV" button (`routerLink="/cv-builder"`), the "CV's stored" stats card (currently `cvStore.cvList().length`), and the "Usage this month" section with two `app-usage-meter`s (optimizations, CVs stored).
  - `features/settings/settings.html` — "Usage this month" usage section.
  - `features/cv-builder/cv-builder.ts|html` — used by both `/cv-builder` (create) and `/cv-builder/:id` (edit). Create mode is when there is no `id` route param.
  - `features/upload-cv/upload-cv.html` — existing "limit reached" UI (usage meter + info box + "Go to dashboard" / "View plans" buttons). This is the pattern to reuse.
  - `core/interceptors/quota-error-interceptor.ts` — already opens the quota upgrade dialog for `QUOTA_EXCEEDED`, `FEATURE_NOT_AVAILABLE` and `CV_LIMIT_EXCEEDED`.
  - `features/pricing/pricing.ts` — reads `TIER_LIMITS` directly, so the new values show up automatically.

## Clarifications (answered)

| # | Question | Answer |
|---|----------|--------|
| 1 | Replacement for "Usage this month" | **"Current billing period"** (dashboard); **"Current billing period usage"** (settings, decided during implementation) |
| 2 | Should `maxStoredCvs` also block creating a CV in the builder? | **Yes, frontend + backend** |
| 3 | What `/cv-builder` shows when the limit is reached | **Reuse the upload-cv "limit reached" pattern**; the form is not shown |
| 4 | Explanation on the disabled "Create CV" button | **Tooltip + accessible text** |

## Scope

### In scope

- `TIER_LIMITS` change: `BASIC.maxStoredCvs = 30`, `PRO.maxStoredCvs = 50` (FREE unchanged at 1; `features.CV_BUILDER` values unchanged).
- Dashboard first stats card: show `used / limit` for stored CVs.
- Dashboard usage card: replace the "CVs stored" meter with a CV_BUILDER usage meter.
- Heading rename on the dashboard and settings pages.
- Settings usage section: restyle the stored-CV row so it reads as a separate total, not as a per-period quota.
- New computed values in `PlanUsageStore` for CV_BUILDER quota and "can create CV in builder".
- Dashboard "Create CV" button: disabled with a tooltip when a limit is reached.
- `/cv-builder` (create mode): limit check on entry; show the limit-reached panel instead of the form.
- Backend `createManualCv`: add a `maxStoredCvs` check (`CV_LIMIT_EXCEEDED`) before the CV_BUILDER quota is used.
- `cv-builder.ts` save error handling: suppress the generic error toast for `CV_LIMIT_EXCEEDED` (the interceptor already shows the upgrade dialog).
- Updating and adding unit tests (backend + frontend).

### Out of scope

- Changes to `features.CV_BUILDER` quota numbers or other feature quotas.
- Edit mode `/cv-builder/:id` — editing an existing CV does not use quota or add a stored CV, so it stays allowed.
- Changing how billing periods are calculated for FREE users (`periodStart = new Date()` when there is no subscription).
- Changing the upload-cv flow, pricing page layout or quota upgrade dialog. The pricing page only picks up the new numbers.
- Other entry points that create CVs (upload, optimization).
- Route guards for the limit check. The check happens inside the component, as answered in clarification 3.

## Behavior

### 1. TIER_LIMITS

- `TIER_LIMITS.BASIC.maxStoredCvs`: 5 → **30**.
- `TIER_LIMITS.PRO.maxStoredCvs`: 10 → **50**.
- This affects every consumer (backend `uploadCv`, `getUsageStatus`, new `createManualCv` check, frontend pricing page).

### 2. Dashboard — "CV's stored" stats card

- The value changes from `cvStore.cvList().length` to `{{ storedCvs.used }} / {{ storedCvs.limit }}` taken from `PlanUsageStore.storedCvs()` (server count of active CVs + effective tier limit).
- While usage status is not loaded yet (`storedCvs()` is `null`), fall back to showing only the count `cvStore.cvList().length`, so the card is never empty.
- The label "CV's stored" stays the same.

### 3. Dashboard — usage card

- Heading text changes from "Usage this month" to **"Current billing period"**.
- The optimizations meter stays as it is.
- The "CVs stored" meter is **replaced** by a CV_BUILDER meter:
  - `label="CVs built"`, `used`/`limit` from the CV_BUILDER `QuotaStatus`, `resetsAt` = quota `resetsAt`, `resetLabel` = `planUsageStore.resetLabel()`, `canUpgrade` = `planUsageStore.canUpgrade()`.
  - The upgrade click fires PostHog `upgrade_cta_clicked` with `place: 'usage_meter_cv_builder'`. The `onUpgradeClicked` place union is updated to match: `'usage_meter_cvs'` is removed if no longer used on the dashboard, and `'usage_meter_cv_builder'` is added.
- The section's render condition becomes `optimizationQuota() || cvBuilderQuota()`.

### 4. Settings — usage section

- Heading text changes from "Usage this month" to **"Current billing period usage"**.
- The stored-CV row is restyled to separate it from the per-billing-period quotas above it (stored CVs are a running total and do not reset):
  - Label text changes from "Stored CV documents" to **"Total number of stored CV documents"**.
  - The row is set off by a top margin and a top border (`mt-2`, `border-t-1 border-gray-200`), with `pt-4` spacing above the label and the value.
  - The label uses the same style as the section heading (`text-sm font-semibold uppercase tracking-wide text-gray-500`).
  - The value stays `{{ usage.storedCvs.used }} / {{ usage.storedCvs.limit }}`.
- Nothing else changes. The quota list already includes CV_BUILDER.

### 5. PlanUsageStore additions

- `cvBuilderQuota: QuotaStatus | null` — the quota whose `feature === 'CV_BUILDER'`, otherwise `null`.
- `isAtCvBuilderLimit: boolean` — `cvBuilderQuota() !== null && cvBuilderQuota().used >= cvBuilderQuota().limit`.
- `isCvBuilderBlocked: boolean` — `isAtCvBuilderLimit() || isAtCvLimit()`. This is the single flag the UI uses.
- `isUsageLoaded: boolean` (or equivalent, based on the `usageStatus` resource having a value). The builder uses it to decide when it can choose between the form and the limit-reached panel.

### 6. Dashboard — "Create CV" button

- `[disabled]="planUsageStore.isCvBuilderBlocked()"`.
- When disabled, a wrapper element (a disabled button receives no pointer or focus events) shows a PrimeNG `pTooltip`. The wrapper is focusable (`tabindex="0"`) only while the button is disabled. Tooltip text depends on the reason:
  - CV_BUILDER quota reached: *"You've reached your CV builder limit for this billing period."*
  - Stored-CV limit reached (and quota not reached): *"You've reached your limit of stored CVs. Delete a CV to create a new one."*
  - If both are reached, the CV_BUILDER message is shown.
- The same text is exposed to assistive technology (e.g. via `aria-describedby` pointing to a visually hidden element, or the wrapper's `aria-label`) so it passes AXE.
- While usage status is loading or has failed, the button stays **enabled**. The builder page and backend still enforce the limit.

### 7. `/cv-builder` (create mode) — entry check

- Only applies when there is no `:id` route param.
- On init, call `planUsageStore.reload()` so the check uses fresh data.
- Render states:
  1. **Usage loading** (no value yet): show a loading indicator in place of the form (no editable inputs).
  2. **Blocked** (`isCvBuilderBlocked()`): show the limit-reached panel instead of the form, toolbar actions and preview. The user cannot enter any data.
  3. **Allowed**: show the normal builder form, as today.
  4. **Usage failed to load**: fall back to showing the form (the backend still enforces the limit on save).
- Limit-reached panel (same structure and classes as `upload-cv.html`):
  - `app-usage-meter` for the limit that was hit:
    - CV_BUILDER reached → `label="CVs built"` with quota `used`/`limit`/`resetsAt`/`resetLabel`.
    - Otherwise stored-CV limit → `label="CVs stored"` with `storedCvs.used`/`limit` (no reset date).
  - Info box with `role="status"`:
    - CV_BUILDER reached: *"You've reached your limit of **{limit}** CVs built in the current billing period."* followed by *"Your limit resets on {date}."* when `resetsAt` is set, plus *"Upgrade your plan to build more."* when `canUpgrade()`.
    - Stored-CV limit: *"You've reached your limit of **{limit}** stored CVs. Delete a CV from your dashboard"* + *" or upgrade your plan"* when `canUpgrade()` + *" to create a new one."*
  - Buttons: "Go to dashboard" (outlined, `routerLink="/dashboard"`). "View plans" (`routerLink="/pricing"`) only when `canUpgrade()`. Clicking it fires `upgrade_cta_clicked` with `page: 'cv_builder'`, `place: 'cv_builder_limit_prompt'`.
- The `unsavedChangesGuard` must not prompt when leaving the blocked or loading state. There is no user data, and `markAsSaved()` already runs in create mode, so `hasUnsavedChanges()` stays `false`.
- Edit mode (`/cv-builder/:id`) behaves exactly as today, with no limit check.

### 8. CV builder save — error handling

- In `save()` error handling, add `CV_LIMIT_EXCEEDED` to the codes that suppress the generic "Save failed" toast. The global `quota-error-interceptor` already shows the upgrade dialog for it.
- After a successful create, call `planUsageStore.reload()` so the dashboard shows the updated counts. Skip this if the dashboard's `ngOnInit` reload already covers it; confirm during implementation.

### 9. Backend — `createManualCv`

- Before `quotaService.checkAndConsume(... 'CV_BUILDER' ...)`, count the user's active CVs (`cvDocument.count({ where: { userId, isActive: true } })`) and compare against `TIER_LIMITS[tier].maxStoredCvs`, using the **effective tier** already resolved by `resolveTierAndPeriod`.
- If `activeCount >= maxStoredCvs`, throw `ForbiddenException({ code: 'CV_LIMIT_EXCEEDED', limit: maxStoredCvs })`, the same shape as `uploadCv`.
- The check runs **before** quota consumption, so a rejected request does not use up CV_BUILDER quota.

## Edge Cases

- **FREE user** (no subscription): `resetsAt` is `null`. The meter and info box hide the reset date. FREE: CV_BUILDER = 1, maxStoredCvs = 1.
- **PRO user at limit:** `canUpgrade()` is `false`. No "View plans" button or upgrade wording. The tooltip and info text still explain the limit.
- **Both limits reached:** CV_BUILDER messaging is shown (deleting a CV would not help).
- **Stored limit reached, CV_BUILDER quota available:** blocked. The message suggests deleting a CV.
- **User deletes a CV on the dashboard:** `planUsageStore.reload()` already runs after delete, so the "Create CV" button re-enables automatically if only the stored-CV limit was the blocker.
- **Stale client state / race** (limit reached in another tab): the backend rejects with `CV_LIMIT_EXCEEDED` or `QUOTA_EXCEEDED`. The interceptor shows the upgrade dialog and no generic toast appears.
- **Cancelled subscription at period end:** `resetLabel()` returns "Access ends". It is passed through to the meters.
- **Downgrade with more stored CVs than the new limit** (e.g. 40 CVs on FREE): stats card shows `40 / 1`, builder is blocked. Existing CVs are not touched.
- **Direct navigation to `/cv-builder`** (bypassing the disabled button): handled by the entry check (section 7).
- **SSR:** the usage resource only loads with a session in the browser. On the server render, the builder shows the loading state. No limit decision is made server-side.

## Data / API

- **Endpoints:** no new endpoints. `GET /api/users/me/usage` already returns the CV_BUILDER quota and `storedCvs`.
- **`POST` manual CV create** (existing `createManualCv` endpoint): new possible error response `403 { code: 'CV_LIMIT_EXCEEDED', limit: number }`.
- **Models / shared types:** `TIER_LIMITS` value change only. No type changes.
- **DB:** no schema or migration changes.

## Assumptions

- "Current number of CVs stored" means the server-side count of active CVs (`UsageStatus.storedCvs.used`), consistent with the limit check.
- The CV_BUILDER meter label is "CVs built" (the task doesn't give wording).
- The heading rename applies only to the "Usage this month" headings on the dashboard and settings pages, not to other copy (e.g. pricing). The settings heading adds "usage" ("Current billing period usage"), because that section sits among other settings sections and the extra word identifies it.
- New PostHog places: `usage_meter_cv_builder` (dashboard), `cv_builder_limit_prompt` (builder page, `page: 'cv_builder'`).
- If usage status fails to load, the frontend fails open (button enabled, form shown) and relies on backend enforcement.

## Acceptance (DEV)

- `TIER_LIMITS.BASIC.maxStoredCvs === 30` and `TIER_LIMITS.PRO.maxStoredCvs === 50`. Any tests or fixtures that hardcode 5/10 for these are updated.
- Dashboard shows `used / limit` in the stored-CVs card, a "CVs built" meter in the usage card, and the heading "Current billing period".
- Settings usage heading reads "Current billing period usage". The stored-CV row is labelled "Total number of stored CV documents" and is visually separated from the quota list.
- "Create CV" is disabled with an accessible tooltip when the CV_BUILDER quota or stored-CV limit is reached. Otherwise it is enabled.
- `/cv-builder` shows the limit-reached panel (no form) when blocked, the form when allowed, and a loading state while usage loads. `/cv-builder/:id` is unaffected.
- Backend `createManualCv` rejects with `CV_LIMIT_EXCEEDED` when at the stored-CV limit, without using CV_BUILDER quota.
- Tests added/updated:
  - `cv.service.spec.ts`: stored-limit rejection in `createManualCv`; `checkAndConsume` not called when rejected.
  - `plan-usage.store` spec: `cvBuilderQuota`, `isAtCvBuilderLimit`, `isCvBuilderBlocked`.
  - `dashboard.spec.ts`: heading text, stats card format, CV_BUILDER meter, button disabled/enabled states.
  - `cv-builder.spec.ts`: blocked/allowed/loading states in create mode; edit mode unaffected; no toast on `CV_LIMIT_EXCEEDED`.
  - `settings` spec: heading text ("Current billing period usage", and "Usage this month" is absent).
  - `pricing.spec.ts`: still passes with the new values.
- `npm exec nx run-many -t lint typecheck test build` passes. No breaking changes to the API contract other than the new error case.
