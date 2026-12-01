# Implementation Done — Task 142: cv-builder-optimization-phase-2 (AI micro-actions)

## Inputs

- Specification: `02-spec.md`
- Specification review: `03-spec-review.md`, result **PASS WITH ISSUES** (precondition met)
- Implementation plan: `04-implementation-plan.md`
- Code review: `05-code-review.md`. Both critical issues are marked resolved there.
- Source range: `e61753a^..HEAD`. These are the task commits `e61753a`, `7be05e9`, `5487e6d`, `458a00d`, `a052370`, `b57ab54`, `a529b81`, `401f1ea` and `2e8deef`.
  - `git diff HEAD~1 HEAD` lists only the last commit, a code-review fix-up. The whole task range was read so that this report covers every file the task changed.

## Summary

Phase 2 of the CV builder optimization (on-demand AI micro-actions) was delivered across the shared types, backend and frontend.

- **Shared datatypes.**
  - `CV_ASSIST` limited feature, with `TIER_LIMITS` of FREE 5 / BASIC 50 / PRO 100 (the deliberate values recorded in the updated spec and plan).
  - `CV_ASSIST_ACTIONS`, `CV_ASSIST_LIMITS`, and the request and response types for the three actions, plus the action → request and action → response maps.
- **Database.**
  - `CV_ASSIST` added to `LimitedFeature`; `ASSIST_BULLET`, `ASSIST_SUMMARY` and `ASSIST_SKILLS` added to `PromptType`.
  - A hand-written migration, `20261129120000_cv_assist`.
  - Three seeded prompts (`gpt-5-mini`, strict JSON schema, prompt-injection guard) in `prisma/seeds/assist-prompts.seed.ts`.
- **Backend `cv-assist` module.**
  - `POST /api/cv-assist/:action` (`bullet | summary | skills`), behind `SupabaseGuard` and the new `AssistThrottlerGuard`.
  - The service validates the body, then:
    1. consumes a `CV_ASSIST` credit
    2. renders the active prompt
    3. calls OpenAI
    4. logs usage whenever a completion is returned
    5. parses and normalizes the output

    On any failure after the credit is consumed, it refunds the credit and returns a 502.
- **Quota.** `QuotaService.refund` and a public `QuotaService.resolveTierAndPeriod`.
- **Throttling.**
  - New buckets `assist-ip` and `assist-user`, with env vars and Joi validation.
  - `buildThrottlers` converts every bucket's `ttl` from seconds to ms.
  - `Retry-After` headers added for the assist buckets.
- **Frontend data.** `CvAssistApiService`; `PlanUsageStore.cvAssistQuota` and `isAtCvAssistLimit`; `CV_ASSIST` labels in all three `FEATURE_LABELS` maps; the dashboard "AI assists used" meter; a pricing line.
- **Frontend UI.**
  - A reusable `SuggestionPopover` (✨ trigger, PrimeNG `Popover`) with variants mode and skills-chip mode.
  - ✨ actions on experience bullets, the summary and skills, each with an inline one-level Undo.
  - Pure request-builder and precondition utilities in `utils/cv-assist/`.
- **Tests.** Jest specs for the backend; Vitest specs for the API service, store, popover, utilities, experience section, builder integration, dashboard, settings and pricing.

## Specification Coverage

| # | Requirement (spec section) | Status | Note |
|---|---|---|---|
| 1 | Shared: `CV_ASSIST` in `LimitedFeature` and `TIER_LIMITS` (FREE 5 / BASIC 50 / PRO 100) | Implemented | Spec updated to these values in `2e8deef` |
| 2 | Shared: request and response types for the 3 actions | Implemented | Also `CV_ASSIST_LIMITS` and the request/response maps |
| 3 | DB: `CV_ASSIST` in the `LimitedFeature` enum | Implemented | |
| 4 | DB: `ASSIST_BULLET` / `ASSIST_SUMMARY` / `ASSIST_SKILLS` in `PromptType`, plus a migration | Implemented | Hand-written `migration.sql` |
| 5 | Seed: one active prompt per type, strict JSON schema, `gpt-5-mini`, injection guard, keep input language, `[X%]` / `[N]` placeholders | Implemented | `version: '1.0.0'` |
| 6 | Exhaustive map `PROMPT_TYPE_TO_FEATURE` (backend) updated | Implemented | `ASSIST_*` → `CV_ASSIST` |
| 7 | Exhaustive map `PROMPT_FEATURE` in `cv-optimization.ts` updated | Not implemented | Plan decision: the frontend `PromptType` comes from datatypes and is unchanged, so no update is needed |
| 8 | Controller `POST /api/cv-assist/:action`, authenticated, `AssistThrottlerGuard` | Implemented | `ParseEnumPipe` returns 400 for an invalid action |
| 9 | Service flow: tier/period → `checkAndConsume` → prompt → render → completion → validate → log → return | Implemented | The body is validated before the credit is consumed |
| 10 | Server-side output validation (types, required fields, lengths) | Implemented | `cv-assist-output.ts` |
| 11 | Normalization: trim, drop empty / duplicate (case-insensitive) / input-identical, cap 3; 0 variants → failure | Implemented | |
| 12 | Skills: up to 12, filtered against current skills; an empty list is a success | Implemented | |
| 13 | Refund on any failure after consume, then rethrow as 502 with a generic message | Implemented | `BadGatewayException('Could not generate suggestions')` |
| 14 | Refund failure logged at error level with userId; the original error is still returned | Implemented | |
| 15 | Usage logged for successful completions and for completions that fail after OpenAI responded | Implemented | |
| 16 | `QuotaService.refund` decrements by 1, never below 0, no-op without a row | Implemented | |
| 17 | Throttler buckets `assist-ip` (200/h) and `assist-user` (60/h); config keys; `THROTTLER_ASSIST_*` env vars with Joi | Implemented | |
| 18 | `AssistThrottlerGuard` handles only the `assist-*` buckets; the global `ApiThrottlerGuard` still applies | Implemented | |
| 19 | Throttler `ttl` converted from seconds to ms for all six buckets | Implemented | `throttler-config.ts` |
| 20 | `Retry-After` still computed in seconds | Implemented | Assist headers added to `throttler-exception.filter.ts` |
| 21 | `CvAssistApiService` (`providedIn: 'root'`) | Implemented | A single generic `assist(action, body)` method |
| 22 | `PlanUsageStore.cvAssistQuota` and `isAtCvAssistLimit` | Implemented | |
| 23 | Usage status reloaded after each successful call | Implemented | In `SuggestionPopover.request()` |
| 24 | `CV_ASSIST` labels in `shared/constants.ts` and `cv-optimization.ts` | Implemented | Also in `settings.ts` `featureLabels` |
| 25 | `CV_ASSIST` meter on the dashboard usage card | Implemented | "AI assists used" |
| 26 | Settings usage list and pricing page show the new feature | Implemented | Settings via the label map; pricing via a new line in `quotasFor()` |
| 27 | `SuggestionPopover` on PrimeNG `Popover`: loading, error and variants list | Implemented | |
| 28 | Variant actions Use / Copy (with "Copied") / Dismiss; closes when the list is empty | Implemented | |
| 29 | "Fill in the placeholder" marker for `hasPlaceholder` | Implemented | |
| 30 | "Try again" re-runs the request | Implemented | |
| 31 | Bullet ✨: "Improve" / "Add impact" (no-metric nudge) | Implemented | |
| 32 | Bullet ✨ disabled under 3 words, with the tooltip "Write a few words first" | Implemented | |
| 33 | Bullet request sends the bullet, role title, company and siblings only | Implemented | |
| 34 | Bullet Use replaces the bullet through the update path; Undo shown | Implemented | `applyBulletSuggestion` |
| 35 | Summary ✨: "Write summary" / "Improve summary"; disabled with a tooltip without an experience title or skills | Implemented | |
| 36 | Summary request: current summary plus compact context (≤5 roles, ≤3 bullets each, skills) | Implemented | |
| 37 | Summary variants labelled with their angle; Use replaces the summary; Undo shown | Implemented | |
| 38 | Skills ✨: disabled with a tooltip without a non-empty bullet | Implemented | |
| 39 | Skills chips: a click appends and removes the chip; "Add all"; no case-insensitive duplicates | Implemented | `appendSkills` |
| 40 | Skills empty result: "No new skills to suggest — your list looks complete" | Implemented | |
| 41 | Inline one-level Undo per field; disappears on manual edit, another suggestion, or Undo | Implemented | |
| 42 | Skills Undo restores the value from before the first chip of the popover session | Implemented | |
| 43 | Apply and Undo mark the form dirty, the same as a manual edit | Implemented | Through the `mergedCv` snapshot comparison |
| 44 | One in-flight request per field, with a spinner and a disabled button; other fields stay usable | Implemented | |
| 45 | At the `CV_ASSIST` limit: all ✨ buttons disabled with the limit tooltip | Implemented | |
| 46 | Backend `QUOTA_EXCEEDED`: the existing dialog is shown and the popover closes | Implemented | |
| 47 | 429: popover shows "Too many requests, try again later" | Implemented | |
| 48 | 5xx or network error: "Couldn't generate suggestions. Your credit was not used." with "Try again" | Implemented | |
| 49 | Works in create and edit mode; no `cvId` is sent | Implemented | |
| 50 | Edge: bullet edited during a request — Use replaces the current value; Undo restores the value from before Use | Implemented | |
| 51 | Edge: item or bullet removed while open — popover closes and the response is discarded | Implemented | `resetAssist()` → `SuggestionPopover.reset()` |
| 52 | Edge: frontend trims context to the DTO caps | Implemented | `build-assist-requests.ts` uses `CV_ASSIST_LIMITS` |
| 53 | DTO limits reject oversized payloads with 400 | Implemented | `dto/cv-assist-request.dto.ts` |
| 54 | A11y: ✨ `aria-label` names the target | Implemented | The accessible name starts with the visible label (`2e8deef`) |
| 55 | A11y: focus moves to the first action when results load; returns to the trigger on close | Implemented | |
| 56 | A11y: loading announced with `aria-live="polite"`; Undo is a real `<button>` | Implemented | |
| 57 | Backend Jest tests (service, controller, refund, guard, throttler ttl in ms) | Implemented | Also `cv-assist-output`, `prompt.service` and the exception-filter specs |
| 58 | Frontend Vitest tests (API service, popover, builder and experience integration, nudge label, disabled states, store) | Implemented | Builder tests are in `cv-builder.assist.spec.ts` |

**Acceptance verification recorded during this task:**

- Code review run: backend `cv-assist|throttler|quota` specs passed, 75/75.
- Code review run: frontend `cv-builder/**`, `plan-usage.store`, `cv-assist-api.service`, `dashboard` and `settings` specs passed.
- After the fixes in `2e8deef`: `pricing.spec.ts` passed (23/23); the `cv-builder/**` specs passed (269/269); `nx format:check` passed.
- Commit `7be05e9` records that the migration and seed were run.
- Not recorded here: a full `run-many -t lint typecheck test build` run, the manual end-to-end check with a real OpenAI key, and the axe pass.

## Files

### Created

- `apps/opticv-be/prisma/migrations/20261129120000_cv_assist/migration.sql`
- `apps/opticv-be/prisma/seeds/assist-prompts.seed.ts`
- `apps/opticv-be/src/app/cv-assist/cv-assist.module.ts`
- `apps/opticv-be/src/app/cv-assist/cv-assist.controller.ts`
- `apps/opticv-be/src/app/cv-assist/cv-assist.controller.spec.ts`
- `apps/opticv-be/src/app/cv-assist/cv-assist.service.ts`
- `apps/opticv-be/src/app/cv-assist/cv-assist.service.spec.ts`
- `apps/opticv-be/src/app/cv-assist/cv-assist.constants.ts`
- `apps/opticv-be/src/app/cv-assist/cv-assist-output.ts`
- `apps/opticv-be/src/app/cv-assist/cv-assist-output.spec.ts`
- `apps/opticv-be/src/app/cv-assist/dto/cv-assist-request.dto.ts`
- `apps/opticv-be/src/app/throttler/assist-throttler.guard.ts`
- `apps/opticv-be/src/app/throttler/assist-throttler.guard.spec.ts`
- `apps/opticv-be/src/app/throttler/throttler-config.ts`
- `apps/opticv-be/src/app/throttler/throttler-config.spec.ts`
- `apps/opticv-be/src/app/throttler/throttler-exception.filter.spec.ts`
- `apps/opticv-web/src/app/core/services/cv-assist-api.service.ts`
- `apps/opticv-web/src/app/core/services/cv-assist-api.service.spec.ts`
- `apps/opticv-web/src/app/features/cv-builder/components/suggestion-popover/suggestion-popover.ts`
- `apps/opticv-web/src/app/features/cv-builder/components/suggestion-popover/suggestion-popover.html`
- `apps/opticv-web/src/app/features/cv-builder/components/suggestion-popover/suggestion-popover.css`
- `apps/opticv-web/src/app/features/cv-builder/components/suggestion-popover/suggestion-popover.types.ts`
- `apps/opticv-web/src/app/features/cv-builder/components/suggestion-popover/suggestion-popover.spec.ts`
- `apps/opticv-web/src/app/features/cv-builder/cv-builder.assist.spec.ts`
- `apps/opticv-web/src/app/features/cv-builder/utils/cv-assist/build-assist-requests.ts`, `.spec.ts`
- `apps/opticv-web/src/app/features/cv-builder/utils/cv-assist/assist-preconditions.ts`, `.spec.ts`
- `apps/opticv-web/src/app/features/cv-builder/utils/cv-assist/append-skills.ts`, `.spec.ts`
- `apps/opticv-web/src/app/features/cv-builder/utils/cv-assist/index.ts`

### Modified

- `packages/shared/datatypes/src/lib/datatypes.ts`
- `apps/opticv-be/prisma/schema.prisma`
- `apps/opticv-be/prisma/seed.ts`
- `apps/opticv-be/config/configuration.ts`
- `apps/opticv-be/config/validation.ts`
- `apps/opticv-be/src/app/app.module.ts`
- `apps/opticv-be/src/app/ai/services/prompt.service.ts`, `prompt.service.spec.ts`
- `apps/opticv-be/src/app/quota/quota.service.ts`, `quota.service.spec.ts`
- `apps/opticv-be/src/app/optimization/optimization.service.ts`
- `apps/opticv-be/src/app/throttler/throttler-exception.filter.ts`
- `apps/opticv-web/src/app/core/stores/plan-usage.store.ts`, `plan-usage.store.spec.ts`
- `apps/opticv-web/src/app/shared/constants.ts`
- `apps/opticv-web/src/app/features/settings/settings.ts`, `settings.spec.ts`
- `apps/opticv-web/src/app/features/cv-optimization/cv-optimization.ts`
- `apps/opticv-web/src/app/features/pricing/pricing.ts`, `pricing.spec.ts`
- `apps/opticv-web/src/app/features/dashboard/dashboard.ts`, `dashboard.html`, `dashboard.spec.ts`
- `apps/opticv-web/src/app/features/cv-builder/cv-builder.ts`, `cv-builder.html`, `cv-builder.css`, `cv-builder.spec.ts`
- `apps/opticv-web/src/app/features/cv-builder/components/experience-section/experience-section.ts`, `.html`, `.css`, `.spec.ts`
- `docs/tasks-list.md`
- `.claude/specs/tasks/142-cv-builder-optimization-phase-2/02-spec.md`, `04-implementation-plan.md` (tier limits updated to 5 / 50 / 100)

## Components

| Component | Status |
|---|---|
| `SuggestionPopover` (`features/cv-builder/components/suggestion-popover/`) | Exist |
| `ExperienceSection` (extended with bullet ✨ and Undo) | Exist |
| `CvBuilder` (extended with summary and skills ✨ and Undo) | Exist |
| `Dashboard` (extended with the `CV_ASSIST` usage meter) | Exist |
| `Pricing` (extended with the `CV_ASSIST` quota line) | Exist |
| `Settings` (extended with the `CV_ASSIST` label) | Exist |
| Backend `CvAssistController` / `CvAssistService` / `CvAssistModule` | Exist |
| Backend `AssistThrottlerGuard` | Exist |

## Stores

| Store | Status |
|---|---|
| `PlanUsageStore`: `cvAssistQuota`, `isAtCvAssistLimit` | Exist |

## Deviations

1. **Tier limits.** `TIER_LIMITS.CV_ASSIST` is FREE 5 / BASIC 50 / PRO 100. The spec and plan were updated to these values; the original documents said 15 / 150 / 400.
2. **Trigger element (Step 9).** The ✨ trigger is a native `<button class="assist-trigger">` with component CSS, not a PrimeNG `p-button`.
3. **Clipboard (Step 9).** Copy uses `navigator.clipboard`, guarded by `isPlatformBrowser`, not `@angular/cdk/clipboard`.
4. **Guard provider (Step 5.6).** `AssistThrottlerGuard` is not listed in `CvAssistModule.providers`; it is applied only through `@UseGuards`.
5. **Builder tests (Step 12).** The builder assist tests are in a new file, `cv-builder.assist.spec.ts`, not added to `cv-builder.spec.ts`. `cv-builder.spec.ts` only gains a `CvAssistApiService` mock provider.
6. **Skills undo session (Step 11).** The session starts on the first chip add, not when the popover opens with results. Its end condition, the popover's `closed` output, is as planned.
7. **Accessible names (Step 10 / 11).**
   - The bullet trigger's `aria-label` reads `"Add impact to bullet point N of …"` when the visible label is "Add impact".
   - The summary trigger's `aria-label` is `"Write summary with AI suggestions"` or `"Improve summary with AI suggestions"`; the plan had the fixed text "Write or improve professional summary".
8. **`assistAriaLabel` signature.** It takes `(item, i, bi)`; the plan had `(i, bi)`.
9. **Throttler-config defaults.** `throttler-config.ts` holds the buckets as a `BUCKETS` array mapped by `buildThrottlers`, not as an inline list.

## Additional Implementation

Additional implementation not covered by the original documents:

- `CV_ASSIST_FAILURE_MESSAGE` constant in `cv-assist.constants.ts`.
- `flattenErrors` helper in `cv-assist.service.ts`, which flattens nested class-validator errors into the 400 message list.
- An explicit check that the request body is a non-array object, before DTO validation.
- `FALLBACK_MODEL = 'gpt-5-mini'` in `cv-assist.service.ts`, used when `modelPreference` is null.
- `TierAndPeriod` exported type in `quota.service.ts`.
- In `SuggestionPopover`:
  - an `isOpen` signal and `aria-expanded` / `aria-controls` / `aria-busy` on the trigger
  - an `sr-only` status message ("N suggestions ready", "Copied to clipboard")
  - a focusable wrapper with `role="group"` and an `sr-only` reason for the disabled-state tooltip
  - an exported `ASSIST_LIMIT_MESSAGE` constant
- `summaryAssistAriaLabel` computed in `CvBuilder`.
- `endSkillsSession()`, `onSummaryInput()` and `onSkillsInput()` handler methods in `CvBuilder`.
- `.bullet-hint-details` CSS class in `experience-section.css`. The bullet hint `id` moved from the hint row to this inner span.
- A new entry for Task 143 in `docs/tasks-list.md`.
