# Implementation Done — Task 140-cv-builder-limits-check

Source range: commits `f39fd7a`, `88bcea5`, `48a1a12`, `67a17ef`, `b57c639`, `d0b8d59`, `52602e9` (`c4a0993..52602e9`), 19 files.
Inputs: `02-spec.md`, `03-spec-review.md` (PASS WITH ISSUES), `04-implementation-plan.md`, `05-code-review.md`.

## Summary

**Plan limits**

- `TIER_LIMITS.maxStoredCvs` was raised to 30 (BASIC) and 50 (PRO).
- Backend `createManualCv` now rejects with `403 { code: 'CV_LIMIT_EXCEEDED', limit }` when the user's active CV count reaches the effective tier's `maxStoredCvs`. The check runs before any CV_BUILDER quota is used.

**Plan usage store**

- `PlanUsageStore` exposes `usageStatusState`, `cvBuilderQuota`, `isAtCvBuilderLimit`, `cvBuilderBlockReason` and `isCvBuilderBlocked`.

**Dashboard**

- The stored-CVs card shows `used / limit`.
- The usage card is headed "Current billing period" and shows a "CVs built" meter in place of the "CVs stored" meter.
- "Create CV" is disabled when a limit is reached. A wrapper element shows a reason tooltip, also on keyboard focus, and exposes the same reason to screen readers.

**Settings**

- The usage heading reads "Current billing period usage". The stored-CV row is restyled as a separate total.

**CV builder, create mode**

- On entry it reloads usage and shows a checking state until the result arrives.
- It then shows either the form or a limit-reached panel. The panel renders from a snapshot taken when that decision is made.
- If usage fails to load, it falls back to showing the form.

**Save errors and tests**

- Saving no longer shows the generic error toast for `CV_LIMIT_EXCEEDED`.
- Backend and frontend unit tests were added or updated.

## Specification Coverage

| # | Requirement | Status | Note |
| --- | --- | --- | --- |
| 1 | `TIER_LIMITS.BASIC.maxStoredCvs = 30`, `PRO.maxStoredCvs = 50`; FREE and `CV_BUILDER` quotas unchanged | Implemented | `datatypes.ts`; `pricing.spec.ts`, `users.service.spec.ts` and the `uploadCv` BASIC-cap test in `cv.service.spec.ts` (5 → 30) updated |
| 2 | Dashboard stats card shows `storedCvs.used / storedCvs.limit`, falling back to `cvStore.cvList().length` when usage is `null`; label unchanged | Implemented | `dashboard.html` |
| 3 | Dashboard usage heading "Current billing period" | Implemented | |
| 3 | "CVs stored" meter replaced by a "CVs built" meter (used/limit/resetsAt/resetLabel/canUpgrade) | Implemented | |
| 3 | PostHog place `usage_meter_cv_builder`; `usage_meter_cvs` removed from the `onUpgradeClicked` union | Implemented | `dashboard.ts` |
| 3 | Usage section render condition `optimizationQuota() \|\| cvBuilderQuota()` | Implemented | |
| 4 | Settings usage heading "Current billing period usage" | Implemented | `settings.html` |
| 4 | Settings stored-CV row restyled: label "Total number of stored CV documents" in section-heading style, `mt-2`, `border-t-1 border-gray-200`, `pt-4` | Implemented | `settings.html` |
| 5 | Store: `cvBuilderQuota`, `isAtCvBuilderLimit`, `isCvBuilderBlocked`, loaded-state indicator | Implemented | Loaded state exposed as `usageStatusState`; `cvBuilderBlockReason` added (plan) |
| 6 | "Create CV" `[disabled]="planUsageStore.isCvBuilderBlocked()"` | Implemented | |
| 6 | Tooltip on a wrapper that is focusable only while disabled; reason-specific text, with the CV_BUILDER text shown when both limits are reached | Implemented | `createCvBlockedMessage` computed |
| 6 | Reason text exposed to assistive technology | Implemented | `aria-describedby` pointing to an `sr-only` span |
| 6 | Button enabled while usage is loading or has failed | Implemented | `cvBuilderBlockReason` is `null` without usage data |
| 7 | Create mode only: `planUsageStore.reload()` on init | Implemented | `cv-builder.ts` constructor |
| 7 | Loading state with no editable inputs | Implemented | "Checking your plan limits…" with `role="status"` |
| 7 | Blocked state: limit-reached panel in place of the form, toolbar and preview | Implemented | |
| 7 | Allowed state: normal builder | Implemented | |
| 7 | Usage failed to load: form shown (fail open) | Implemented | |
| 7 | Panel meter: "CVs built" (quota) or "CVs stored" (stored CVs, no reset date) | Implemented | |
| 7 | Info box texts (CV_BUILDER with an optional reset date and upgrade line; stored CVs with an optional "or upgrade your plan") | Implemented | `role="status"` |
| 7 | Buttons "Go to dashboard" and "View plans" (only when the user can upgrade); PostHog `page: 'cv_builder'`, `place: 'cv_builder_limit_prompt'` | Implemented | `onUpgradeClicked()` |
| 7 | `unsavedChangesGuard` does not prompt in the loading or blocked state | Implemented | `markAsSaved()` runs before the check |
| 7 | Edit mode `/cv-builder/:id` unchanged, with no limit check | Implemented | |
| 8 | `CV_LIMIT_EXCEEDED` added to the codes that suppress the "Save failed" toast | Implemented | |
| 8 | Reload after a successful create | Not implemented | Not added, per plan decision NC#4: `Dashboard.ngOnInit` reloads usage after save navigates to `/dashboard` |
| 9 | Backend `createManualCv`: active CV count checked against the effective tier's `maxStoredCvs`, `ForbiddenException({ code: 'CV_LIMIT_EXCEEDED', limit })`, before `checkAndConsume` | Implemented | `cv.service.ts` |
| — | Tests: `cv.service.spec.ts`, `plan-usage.store.spec.ts`, `dashboard.spec.ts`, `cv-builder.spec.ts` / `cv-builder.entry-limit.spec.ts`, `settings.spec.ts`, `pricing.spec.ts` | Implemented | In the review follow-ups: `dashboard.spec.ts` 49/49 passed, the cv-builder specs 80/80 passed, and frontend lint and typecheck passed. The full `run-many` test and build run was not completed: the disk was full (`os error 112`) |

## Files

### Created (3)

- `apps/opticv-web/src/app/features/cv-builder/cv-builder.entry-limit.spec.ts`
- `.claude/specs/tasks/140-cv-builder-limits-check/05-code-review.md`
- `.claude/specs/tasks/140-cv-builder-limits-check/06-implementation-done.md`

### Modified (17)

**Shared**

- `packages/shared/datatypes/src/lib/datatypes.ts`

**Backend**

- `apps/opticv-be/src/app/cv/cv.service.ts`
- `apps/opticv-be/src/app/cv/cv.service.spec.ts`
- `apps/opticv-be/src/app/users/users.service.spec.ts`

**Frontend**

- `apps/opticv-web/src/app/core/stores/plan-usage.store.ts`
- `apps/opticv-web/src/app/core/stores/plan-usage.store.spec.ts`
- `apps/opticv-web/src/app/features/dashboard/dashboard.ts`
- `apps/opticv-web/src/app/features/dashboard/dashboard.html`
- `apps/opticv-web/src/app/features/dashboard/dashboard.spec.ts`
- `apps/opticv-web/src/app/features/settings/settings.html`
- `apps/opticv-web/src/app/features/settings/settings.spec.ts`
- `apps/opticv-web/src/app/features/cv-builder/cv-builder.ts`
- `apps/opticv-web/src/app/features/cv-builder/cv-builder.html`
- `apps/opticv-web/src/app/features/cv-builder/cv-builder.spec.ts`
- `apps/opticv-web/src/app/features/pricing/pricing.spec.ts`

**Task documents**

- `.claude/specs/tasks/140-cv-builder-limits-check/02-spec.md`
- `.claude/specs/tasks/140-cv-builder-limits-check/04-implementation-plan.md`

## Components

| Component (from plan) | Status | Location |
| --- | --- | --- |
| `Dashboard` (modified; `createCvBlockedMessage`, `TooltipModule`, `onUpgradeClicked` union) | Exist | `features/dashboard/` |
| `Settings` (template only) | Exist | `features/settings/` |
| `CvBuilder` (modified; `planUsageStore`, `entryLimitCheck`, `blockReason`, `onUpgradeClicked`, `UsageMeter`, `DatePipe`) | Exist | `features/cv-builder/` |
| `UsageMeter` (reused, unchanged) | Exist | `shared/usage-meter/` |
| Backend `CvService.createManualCv` (stored-CV check) | Exist | `apps/opticv-be/src/app/cv/` |

## Stores

| Store (from plan) | Status | Note |
| --- | --- | --- |
| `PlanUsageStore` — `usageStatusState` | Exist | |
| `PlanUsageStore` — `cvBuilderQuota` | Exist | |
| `PlanUsageStore` — `isAtCvBuilderLimit` | Exist | |
| `PlanUsageStore` — `cvBuilderBlockReason` | Exist | Typed with the exported `CvBuilderBlockReason` |
| `PlanUsageStore` — `isCvBuilderBlocked` | Exist | |
| `PlanUsageStore` — `isAtCvLimit` | Exist | Moved into a local `const`, as the plan says |

## Deviations

1. **`CvBuilderBlockReason` type.** It is exported from `plan-usage.store.ts`. The plan wrote the union inline.
2. **Dashboard wrapper attributes.** The wrapper's `tabindex`, `aria-describedby` and the `@if` around the `sr-only` span are driven by `createCvBlockedMessage()`, not `isCvBuilderBlocked()`. The wrapper also binds `[tooltipDisabled]`.
3. **Dashboard keyboard tooltip.** The wrapper has `(focus)` / `(blur)` handlers (`showCreateCvTooltip()` / `hideCreateCvTooltip()`) that call `Tooltip.activate()` / `deactivate()` through `viewChild(Tooltip)`. While blocked, it also has `role="group"` and `aria-label="Create CV (unavailable)"`. Added in the code review follow-up (`b57c639`).
4. **CV builder block state.**
   - `blockReason` is a `computed` derived from a new `limitBlock` signal. The plan specified a writable `blockReason` signal.
   - `limitBlock` is a discriminated-union snapshot (`{ reason: 'CV_BUILDER'; quota }` | `{ reason: 'STORED_CVS'; storedCvs }`) built by `captureLimitBlock()`.
   - The limit-reached panel reads `limitBlock()` instead of `planUsageStore.cvBuilderQuota()` / `storedCvs()`.
   - Added in the code review follow-up (`52602e9`).
5. **CV builder tests.** The create-mode entry limit tests are in a separate `cv-builder.entry-limit.spec.ts`. In `cv-builder.spec.ts`, the `makeUsage()` factory was replaced by a `mockUsage` constant, and the `configureUsage` parameter of `setup()` was removed.
6. **Settings changes.** The settings heading and the stored-CV row restyle were implemented first. Spec §4 and plan Step 5 were then updated to match (`d0b8d59`).

## Additional Implementation

> Additional implementation not covered by the original documents.

1. **Extra tests.**
   - `dashboard.spec.ts`: a test that the tooltip shows on wrapper focus and hides on blur.
   - `cv-builder.entry-limit.spec.ts`: two tests that the limit panel keeps its figures after usage is cleared or changed.
