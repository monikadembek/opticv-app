# Code Review — Task 142: cv-builder-optimization-phase-2 (AI micro-actions)

**Reviewed range:** `e61753a^..401f1ea` (all Task 142 commits on branch `142-cv-builder-optimization-phase-2-ai-micro-actions`; 67 files, specs/docs included).
**Inputs:** `02-spec.md`, `04-implementation-plan.md`, `.claude/context/*`, `docs/angular-best-practices.md`.

**Tests run during review:**

- `nx test opticv-be -- cv-assist throttler quota`: 10 suites, 75 tests, **all passed**.
- `nx test opticv-web` for `cv-builder/**`, `plan-usage.store`, `cv-assist-api.service`, `dashboard`, `settings`: 25 files, 415 tests, **all passed**.
- `nx test opticv-web` for `pricing.spec.ts`: **1 failed** (`renders quotas taken from TIER_LIMITS`). See Critical 1. *Resolved: after the test was updated, 23/23 passed.*

---

### Summary

- **Overall result: PASS WITH ISSUES**
- The backend module covers what the spec asks for: validation before quota, consume and refund, usage logging on any completion, output normalization, and the assist throttler buckets with the ttl fix to ms. The frontend popover, the undo flow and the usage meters are complete and well tested.
- Two issues must be fixed before merge:
  - The `CV_ASSIST` tier limits differ from the spec, which leaves a failing unit test, so the `run-many -t test` acceptance criterion is not met.
  - The accessible names of the ✨ triggers don't contain their visible labels (WCAG 2.5.3), which the project's accessibility rules don't allow.
- **Critical issues: 2 (both resolved)**

---

### Conventions Violations

#### Critical (must fix before merge)

1. **[RESOLVED] `CV_ASSIST` tier limits don't match the spec or plan, and a test fails.**
   - *Resolution: the user confirmed 5 / 50 / 100 was a deliberate choice. `02-spec.md`, `04-implementation-plan.md` and `pricing.spec.ts` were updated to match, and the pricing spec now passes.*
   - Where: `packages/shared/datatypes/src/lib/datatypes.ts:102`, `:114` and `:126` set `CV_ASSIST` to FREE **5**, BASIC **50**, PRO **100**.
   - Spec (Scope → Shared datatypes, Assumptions) and plan Step 1 both require **15 / 150 / 400**.
   - `apps/opticv-web/src/app/features/pricing/pricing.spec.ts:125-127` asserts the spec values. It fails: `expected '…5 AI writing assists per month…' to contain '15 AI writing assists per month'`.
   - This breaks the acceptance criterion "`npm exec nx run-many -t lint typecheck test build` passes".
   - If the lower limits are intentional, the spec, plan and test must be updated to match. Otherwise fix the constants.

2. **[RESOLVED] The trigger's accessible name doesn't contain its visible label (WCAG 2.5.3 Label in Name, Level A; rules require AXE and WCAG AA compliance).**
   - Bullet: `experience-section.ts:96` always returns `"Improve bullet point N of …"`, but the visible label is `"Add impact"` for no-metric bullets (`experience-section.ts:86`). The `aria-label` replaces the visible text, so speech-input users who say "click Add impact" can't reach the button.
   - Summary: `cv-builder.html:217` uses `ariaLabel="Write or improve professional summary"`, but the visible label is `"Write summary"` or `"Improve summary"` (`cv-builder.ts:254`). Neither appears as a phrase inside the accessible name.
   - Skills (`cv-builder.html:283`, "Suggest skills based on your experience") is fine.
   - The accessible name should start with or contain the visible label, for example `"Add impact to bullet point 2 of Senior Developer"`.
   - *Resolution:*
     - `assistAriaLabel` now returns `"Add impact to bullet point N of …"` or `"Improve bullet point N of …"`, depending on the visible label.
     - The summary trigger uses a new `summaryAssistAriaLabel` computed (`"Write summary with AI suggestions"` or `"Improve summary with AI suggestions"`).
     - Tests were added in `experience-section.spec.ts` and `cv-builder.assist.spec.ts`.
     - The `cv-builder/**` specs pass (269/269).

#### Non-Critical (should fix)

1. **Nested `role="dialog"`.** PrimeNG `p-popover` already renders a `role="dialog"` container, and `suggestion-popover.html:37` gives it `ariaLabel="AI suggestions"`. The inner `<div #panel role="dialog" aria-label="AI suggestions">` (`suggestion-popover.html:38-43`) adds a second dialog with the same name, which screen readers announce twice. Remove the inner role and label, and point `aria-controls` at the PrimeNG container or keep the id without the role.
2. **Unhandled clipboard rejection.** `suggestion-popover.ts:148`: `navigator.clipboard?.writeText(text).then(...)` has no rejection handler. A permission denial or a non-secure context produces an unhandled promise rejection, and the user gets no feedback.
3. **Focus can't return to a disabled trigger.** `suggestion-popover.ts:212`: `onHide` focuses the trigger, but the trigger is `[disabled]` while `loading()` (`suggestion-popover.html:22`). If the user closes the popover during loading (outside click or Esc), the focus call fails silently and focus is lost to `body`. Spec: "returns focus to the trigger on close".
4. **Inconsistent switch styles.** `cv-assist.service.ts:187` uses `default:` for the `skills` branch of `parseOutput`, while `buildVars` (`:157`) uses an explicit `case 'skills'`. With an explicit case, the compiler's exhaustiveness check covers it if a new action is added.
5. **Inconsistent trimming in the DTO.** `cv-assist-request.dto.ts:78-88`: `startDate` and `endDate` have no `@Transform(trimIfString)`, unlike every other string field in the DTO.

---

### Specification Coverage

| Requirement | Status | Note |
| --- | --- | --- |
| `CV_ASSIST` in `LimitedFeature` (datatypes and Prisma) | Covered | |
| `TIER_LIMITS` FREE 5 / BASIC 50 / PRO 100 | Covered | Spec updated to the deliberate lower limits (Critical 1, resolved) |
| Assist request and response types | Covered | Plus `CV_ASSIST_LIMITS`, `CvAssist*Map` |
| Prisma enums and hand-written migration | Covered | `20261129120000_cv_assist` |
| 3 seeded prompts: `gpt-5-mini`, strict schema, injection guard, keep input language, placeholders | Covered | `prisma/seeds/assist-prompts.seed.ts` |
| `PROMPT_TYPE_TO_FEATURE` mapping | Covered | Frontend `PROMPT_FEATURE` intentionally unchanged (plan decision) |
| `POST /api/cv-assist/:action`, auth guard, invalid action → 400 | Covered | `ParseEnumPipe` + `SupabaseGuard` |
| `AssistThrottlerGuard` (assist buckets only) | Covered | |
| Service flow: tier → consume → prompt → render → complete → validate → log → return | Covered | Body validated before consume |
| Server-side output validation and normalization (trim, empty, duplicates, input-identical, cap; 0 → failure) | Covered | `cv-assist-output.ts` |
| Refund on any failure after consume → 502 | Covered | `BadGatewayException` |
| Refund failure logged at error level with userId, original error still returned | Covered | |
| Log usage whenever a completion was returned | Covered | Logged before parsing |
| `QuotaService.refund` (≥0, no-op when the row is missing) | Covered | `updateMany` with `count > 0` |
| Assist buckets, env vars, Joi validation | Covered | |
| ttl converted to ms for all buckets; `Retry-After` still in seconds | Covered | `buildThrottlers`, filter headers extended |
| `CvAssistApiService` | Covered | |
| `PlanUsageStore.cvAssistQuota` / `isAtCvAssistLimit` | Covered | |
| Reload usage after a successful call | Covered | In `SuggestionPopover.request()` |
| `FEATURE_LABELS` (all maps), dashboard meter, settings, pricing | Covered | |
| `SuggestionPopover`: loading, error, variants, Use / Copy / Dismiss, placeholder marker, Try again, chip mode, Add all, empty-skills message | Covered | |
| Bullet ✨: "Add impact" / "Improve", disabled under 3 words, sends only the bullet, role and siblings | Covered | |
| Summary ✨: Write / Improve label, preconditions, compact capped context, angle labels | Covered | |
| Skills ✨: preconditions, chips appended without case-insensitive duplicates | Covered | |
| Inline one-level Undo per field, cleared on manual edit, skills session undo | Covered | |
| Dirty state after Use or Undo | Covered | Through the `mergedCv` snapshot comparison; tested in edit mode |
| One in-flight request per field; other fields stay usable | Covered | |
| At-limit disabled with tooltip; quota 403 closes popover | Covered | |
| 429 inline message; 5xx "credit was not used" + Try again | Covered | |
| Item or bullet removed while open → close and discard | Covered | `resetAssist()` |
| A11y: aria-labels naming the target, focus first action, return focus, `aria-live`, real Undo `<button>`, WCAG AA | Partial | Critical 2 resolved; Non-critical 1 and 3 remain |
| Backend Jest tests (service, controller, refund, guard, throttler config) | Covered | All pass |
| Frontend Vitest tests (API service, popover, builder and experience integration, nudge label, disabled states, store) | Covered | All pass |
| `run-many -t lint typecheck test build` passes | Partial | The pricing spec failure is resolved. The full `run-many` was not re-run during review. |

---

### Plan Deviations

1. ~~`TIER_LIMITS.CV_ASSIST` is 5 / 50 / 100 instead of plan Step 1's 15 / 150 / 400.~~ Resolved: plan Step 1 was updated to the deliberate 5 / 50 / 100.
2. **Step 9:** the trigger is a native `<button class="assist-trigger">` instead of a PrimeNG `p-button`, with custom CSS in `suggestion-popover.css`.
3. **Step 9:** the plan offered `@angular/cdk/clipboard` when available, or `navigator.clipboard` behind `isPlatformBrowser`. The code uses the `navigator.clipboard` fallback.
4. **Step 5.6:** `AssistThrottlerGuard` is not listed in `CvAssistModule.providers`. It works because Nest resolves `@UseGuards` classes against the global `ThrottlerModule` providers, and the tests pass.
5. **Step 12:** the builder assist tests are in a new file, `cv-builder.assist.spec.ts`, instead of an extension of `cv-builder.spec.ts`. `cv-builder.spec.ts` only gains a mock provider.
6. **Step 11:** the skills undo session starts on the first chip add rather than when the popover opens with results. The behavior is the same.
7. `cv-assist.constants.ts` adds `CV_ASSIST_FAILURE_MESSAGE`, which the plan doesn't list. `SuggestionPopover` adds an `isOpen` signal and an `sr-only` status message; neither is in the plan. These are additive.

---

### Null Safety Issues

1. **A missing item can leave the popover stuck in loading.** `experience-section.ts:115`: `buildBulletRequest(this.items()[index], bulletIndex)` assumes the item exists. If `requestFn` runs for an index that no longer exists, `item.bullets` throws synchronously inside `SuggestionPopover.request()` (`suggestion-popover.ts:129`). This happens after the state is set to `loading`, so the popover stays in `loading` with a disabled trigger. The usual remove path calls `reset()` first, so this is unlikely, but neither the call site nor `request()` guards against it.
2. **A missing `cv.experience` or `cv.skills` would throw.** `build-assist-requests.ts:45`, `:60`, `:71` and `:74`, and `assist-preconditions.ts`, use `cv.experience` and `cv.skills` without `??`. They are safe today because `mergedCv` always builds them as arrays; the builder normalizes malformed stored data. They would throw if called with raw, unnormalized `CvStructuredData`.

---

### Code Smells

1. **Duplicated CSS.** The `.undo-link` rules are identical in `cv-builder.css` and `experience-section.css`. This follows the plan, but the two copies will drift.
2. **Magic strings.** The user-facing strings for the ✨ triggers are inline in templates and methods: `"Write a few words first"`, `"Add an experience entry or skills first"`, `"Add bullet points to your experience first"`, `'Add impact'`, `'Improve'`. The limit message is already a constant (`ASSIST_LIMIT_MESSAGE`), so these could follow the same pattern.
3. **Duplicated quota computeds.** `isAtCvAssistLimit` in `plan-usage.store.ts` repeats the `quota !== null && quota.used >= quota.limit` logic already used for `isAtCvBuilderLimit`.
4. **`hasPlaceholder` is not checked against the text.** It is taken from the model without checking, in `cv-assist-output.ts:90-94`. The server could derive it from the text, since it already validates the output, so the UI marker would always match what the text actually contains.
5. **Hard-coded fallback model.** `FALLBACK_MODEL = 'gpt-5-mini'` in `cv-assist.service.ts:29` duplicates the seeded `modelPreference`. The spec says the model comes from the prompt row.

---

### Recommendation

- **Fix critical issues before merge.** Fix the `CV_ASSIST` tier limits, or update the spec, plan and test if the change was intended. Fix the trigger accessible names for the bullet "Add impact" and summary buttons. The non-critical items can follow in the same PR or a follow-up.
