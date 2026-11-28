# Code Review — Task 140: cv-builder-limits-check

Reviewed commits: `f39fd7a`..`67a17ef` (diff `c4a0993..HEAD`, 15 files).
Tests, lint and build were **not** run as part of this review. This is a static review only.

### Summary

- Overall result: **PASS WITH ISSUES**
- The implementation covers every functional requirement in the spec and follows the plan closely. Backend enforcement runs before quota is used, the store gets one block-reason source, the builder makes a one-time entry decision that fails open, and the dashboard button has an accessible tooltip. One project rule is broken: `cv-builder.spec.ts` is now 1122 lines, over the 1000-line limit. The settings page also goes beyond the spec: the heading text differs and the stored-CV row was restyled.

### Conventions Violations

#### Critical (must fix before merge)

1. **[RESOLVED — follow-up]** **File length limit exceeded:** `apps/opticv-web/src/app/features/cv-builder/cv-builder.spec.ts` had 1122 lines. `rules.md` says "Do not create files longer than 1000 lines. If a file exceeds this limit, split it into smaller modules." This task added about 188 lines and pushed the file over the limit.
   - **Fix applied:** the self-contained `describe('entry limit check', …)` block (13 tests) moved to a new `cv-builder.entry-limit.spec.ts` (277 lines). That file has its own small TestBed setup and a local `makeUsage` fixture.
   - **Cleanup in `cv-builder.spec.ts` (now 981 lines):**
     - Removed the `posthog` import and the `configureUsage` parameter of `setup()`, which nothing used any more.
     - Replaced the `makeUsage()` factory with a `mockUsage` constant.
   - **Why not a shared helper:** `tsconfig.app.json` includes every non-`*.spec.ts` file under `src/`, and those files don't have vitest types. A `*.test.ts` helper would be collected as a test suite.
   - **Verified:**
     - Both cv-builder spec files pass (78 tests).
     - Frontend lint and typecheck pass with 0 errors and no new warnings.
     - Both files are Prettier-formatted.

#### Non-Critical (should fix)

1. **[RESOLVED — follow-up]** `apps/opticv-web/src/app/features/dashboard/dashboard.html:4-12`: the tooltip never appeared on keyboard focus, and the focusable wrapper `<span tabindex="0">` had no role and no accessible name.
   - **Confirmed against PrimeNG 21.1.6** (`node_modules/primeng/fesm2022/primeng-tooltip.mjs`). `tooltipEvent` defaults to `'hover'` (line 71), and that mode only adds mouseenter, mouseleave, click and touch listeners (lines 243-254). Focusing the wrapper did nothing. `tooltipEvent="both"` would not fix it either. Focus listeners attach to `querySelector('.p-component')` (lines 259-263), which is the inner `<button>`, and that button is disabled and cannot take focus. This broke plan Step 8 ("tooltip shows on hover and on keyboard focus") and spec §6.
   - **Fix applied:**
     - `dashboard.ts` gets the `Tooltip` directive with `viewChild(Tooltip)`. It exposes `showCreateCvTooltip()` and `hideCreateCvTooltip()`, which call the public `activate()` and `deactivate()`.
     - The wrapper binds `(focus)` and `(blur)` to those methods.
     - While blocked, the wrapper gets `role="group"` and `aria-label="Create CV (unavailable)"`, so the tab stop has a name. The `aria-describedby` reason is unchanged.
   - **Tests:** `dashboard.spec.ts` now checks `role` and `aria-label` on the wrapper. A new test checks that focus calls `activate()` and blur calls `deactivate()`.
   - **Verified:** all 49 dashboard tests pass. Frontend lint and typecheck pass (0 errors). The changed files are Prettier-formatted.
   - A manual screen-reader check (NVDA or VoiceOver) is still recommended.
2. `apps/opticv-web/src/app/features/dashboard/dashboard.html:14-21`: `routerLink` is on the `<p-button>` host element, not on the inner `<button>`. A disabled inner button blocks clicks on itself. Any host area outside the inner button could still trigger `RouterLink` navigation. Please confirm this manually. The impact is low because the builder entry check and the backend still enforce the limit.
3. **[RESOLVED — follow-up]** `apps/opticv-web/src/app/features/cv-builder/cv-builder.html:23-83`: the panel picked its branch from the `blockReason()` snapshot, but its meter and text read live store values. A later reload could leave the panel with its heading and buttons but no meter or message.
   - **Fix applied in `cv-builder.ts`:**
     - The entry decision now records a discriminated-union snapshot, `limitBlock` (`{ reason: 'CV_BUILDER'; quota } | { reason: 'STORED_CVS'; storedCvs }`), built by `captureLimitBlock()`.
     - `blockReason` is now a `computed` derived from that snapshot.
     - The `CvBuilderBlockReason` import is no longer needed and was removed.
   - **Fix applied in `cv-builder.html`:** the panel renders entirely from `limitBlock()` and no longer reads `cvBuilderQuota()` or `storedCvs()`. `resetLabel()` and `canUpgrade()` still come live from the store, because they depend on the user's profile, not on usage.
   - **Tests:** two new tests in `cv-builder.entry-limit.spec.ts` check that the panel keeps its figures after usage is cleared or changed once the decision is made.
   - **Verified:** both cv-builder spec files pass (80 tests). Lint and typecheck pass. The Angular compile, including template type-checking, completed without errors.

### Specification Coverage

| Requirement | Status | Note |
| --- | --- | --- |
| §1 `TIER_LIMITS` BASIC 30 / PRO 50 | Covered | `datatypes.ts:113,124`; pricing and users specs updated |
| §2 Stats card `used / limit` with fallback to list length | Covered | `dashboard.html:38-46` |
| §3 Dashboard heading "Current billing period" | Covered | `dashboard.html:95` |
| §3 CV_BUILDER meter replaces CVs stored meter, PostHog place, render condition | Covered | `dashboard.html:86,107-116`; union updated in `dashboard.ts:243` |
| §4 Settings heading "Current billing period usage" + stored-CV row restyle | Covered | `settings.html:180,206-217`. The spec and plan were updated in a follow-up to match the implementation |
| §5 Store: `cvBuilderQuota`, `isAtCvBuilderLimit`, `isCvBuilderBlocked`, loaded state | Covered | `plan-usage.store.ts`; loaded state exposed as `usageStatusState` (per plan) |
| §6 Create CV disabled, reason tooltip, accessible text, enabled while loading or on error | Covered | `dashboard.html:4-24`, `dashboard.ts:73-82`. While loading, `cvBuilderBlockReason` is `null`, so the button stays enabled |
| §7 Builder create mode: reload on entry, loading / blocked / allowed / error states | Covered | `cv-builder.ts:196-216`, `cv-builder.html:16-83` |
| §7 Limit-reached panel content (meters, messages, buttons, PostHog) | Covered | Matches spec wording and the upload-cv structure |
| §7 Unsaved-changes guard does not prompt | Covered | `markAsSaved()` still runs before the check |
| §7 Edit mode unaffected | Covered | `entryLimitCheck` stays `'allowed'`; there is a test for this |
| §8 No toast on `CV_LIMIT_EXCEEDED` | Covered | `cv-builder.ts:416-420` |
| §8 Reload after create | Covered | Skipped on purpose; plan decision NC#4 (dashboard `ngOnInit` reloads) |
| §9 Backend stored-CV check before quota consumption, effective tier | Covered | `cv.service.ts:285-294` |
| Tests (be, store, dashboard, builder, settings, pricing) | Covered | All test areas listed in the acceptance criteria are present |

### Plan Deviations

1. **[RESOLVED — spec and plan updated]** **Settings heading text:** the plan (Step 5) and spec (§4) both require `Current billing period`. The implementation uses `Current billing period usage` (`settings.html:180`), and `settings.spec.ts:242` asserts the new text.
2. **[RESOLVED — spec and plan updated]** **Settings stored-CV row restyled (outside plan scope):** `settings.html:206-217`. The label changed from "Stored CV documents" to "Total number of stored CV documents". The row also gained `mt-2`, a top border (`border-t-1 border-gray-200`), heading-like label styling and `pt-4`. The plan says "No other changes." This appears to be an intentional product choice (commit `67a17ef`). If so, update the spec to match; if not, revert it.
3. **Dashboard tooltip binding:** the plan says `[tabindex]` and an `@if`-rendered sr-only span tied to `isCvBuilderBlocked()`. The implementation drives the tabindex, `aria-describedby` and sr-only span from `createCvBlockedMessage()`, and adds `[tooltipDisabled]`. The behaviour is the same because both values come from `cvBuilderBlockReason`.
4. **Exported type:** `CvBuilderBlockReason` is exported from `plan-usage.store.ts` and used by the builder's `blockReason` signal. The plan wrote the inline union instead. This is a cleaner equivalent.

### Null Safety Issues

1. `apps/opticv-web/src/app/features/cv-builder/cv-builder.html:24-25,47`: if `blockReason()` is set but the matching live store value is `null`, the nested `@if` renders nothing. The panel then has no meter and no explanation. This is not a crash; see Non-Critical #3.
2. Otherwise none. The new store computeds guard with `?.` and `?? null`, and the template uses `@if (…; as x)` aliases.

### Code Smells

1. **Duplicated markup:** the info-box `<div role="status" class="flex items-start gap-3 rounded-md border … p-4 text-sm">` and its icon appear twice in `cv-builder.html` (lines 34-44 and 54-63), and they mirror the block in `upload-cv.html`. This is acceptable because the spec asks to reuse the pattern, but it is a candidate for extraction later.
2. **Snapshot mixed with live data:** `cv-builder.html` picks the branch from a snapshot (`blockReason`) but renders from live store signals. See Non-Critical #3.
3. **Hard-coded user-facing strings:** the tooltip messages in `dashboard.ts:75-79`. This is consistent with the rest of the codebase (no i18n layer), so it is noted only.

### Recommendation

- **Update (follow-up):** the critical issue and Non-Critical #1 were fixed in code. Spec §4 and plan Step 5 now record the settings heading "Current billing period usage" and the restyled stored-CV row. Non-Critical #3 was fixed in a later follow-up. Non-Critical #2 (manually check that the disabled button's `routerLink` host can't navigate) is still open, but it does not block a merge. **Merge as-is.**
- **Fix critical issues before merge.** Split `cv-builder.spec.ts` below 1000 lines. Then either align the settings heading with the spec or update the spec to record the "Current billing period usage" wording and the restyled stored-CV row.
