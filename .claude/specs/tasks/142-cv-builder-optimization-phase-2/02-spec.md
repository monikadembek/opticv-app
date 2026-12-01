# Task Specification

## Source

Azure DevOps Task: 142 — Add elements of optimization to the CV Builder feature, phase 2: AI micro-actions

Reference plan: `docs/cv-builder-optimization-plan.md` (section "Phase 2: AI micro-actions per field").
Phase 1 (client-side CV health checks, task 141) is already implemented and merged.

## Goal

Add small, on-demand AI actions to the CV Builder that work without a job description:

1. **Improve bullet**: the ✨ button on an experience bullet returns 3 rewrites.
2. **Write / improve summary**: the ✨ button on the summary returns 3 variants built from the experience and skills.
3. **Suggest skills**: the ✨ button on skills returns missing skills, inferred from the bullets, as chips the user can add.

This needs:

- a new synchronous backend module `cv-assist`
- new prompt types and seeded prompts
- server-side validation of the LLM output
- a new `CV_ASSIST` quota, refunded when a call fails
- a dedicated throttler bucket
- a fix to the throttler `ttl` unit bug across all buckets
- a frontend API service, a reusable suggestion popover, and an inline one-level undo

## Context

### Frontend

- **Builder:** `apps/opticv-web/src/app/features/cv-builder/`.
  - `cv-builder.ts/html` holds the builder state as component signals: `summary`, `skillsText` (comma-separated), `experience`, and so on. These merge into `mergedCv`.
  - Phase 1 added `healthReport` (from `utils/cv-health`), inline hints, and the `cv-health-panel` tab.
- **Experience bullets** are edited in `components/experience-section/experience-section.{ts,html}` through `updateBullet(index, bulletIndex, value)`. Each bullet row already has a hint row and badges from Phase 1, such as "no metric".
- **Quota state:**
  - `core/stores/plan-usage.store.ts` derives quotas from `UserSettingsApiService.usageStatus`.
  - Quota errors (`QUOTA_EXCEEDED` / `FEATURE_NOT_AVAILABLE`) are already handled globally by `core/interceptors/quota-error-interceptor.ts`.
  - Rate-limit errors are handled by `rate-limit-interceptor.ts`.
- **Feature labels:**
  - `shared/constants.ts` → `FEATURE_LABELS: Record<LimitedFeature, string>` (used by settings).
  - A second `FEATURE_LABELS` map lives in `features/cv-optimization/cv-optimization.ts`.

### Backend

- **AI services:** `apps/opticv-be/src/app/ai/`.
  - `OpenAiService.generateCompletion(system, user, model, outputSchema)` returns `{ content, promptTokens, completionTokens }`.
  - `PromptService.getActivePrompt(promptType)` loads the active `PromptVersion`.
  - `UsageLogService.log(...)` records usage.
  - `CostCalculatorService` computes the cost.
- **UsageLog table:** `UsageLog` (`usage_logs`) has **no** foreign key to `OptimizationResult` or the job application. It only needs `userId`, `promptType`, `modelId`, the token counts and `costUsd`, so no change to that table is needed.
- **Quota:** `QuotaService.checkAndConsume(userId, feature, tier, periodStart, periodEnd, cancelAtPeriodEnd)` consumes 1 credit, or throws a `ForbiddenException` with a `QuotaErrorPayload`. There is no refund method today.
- **Tier lookup:** the tier and period are resolved the same way `OptimizationService.resolveTierAndPeriod` does it (see `optimization.service.ts`).
- **Throttling:**
  - Global `ThrottlerModule` with the buckets `api-ip`, `api-user`, `ai-ip` and `ai-user` (`app.module.ts`).
  - Bucket values come from `config/configuration.ts`, validated in `config/validation.ts`.
  - Bucket-specific guards: `throttler/ai-throttler.guard.ts` and `throttler/api-throttler.guard.ts`.
- **Prisma:**
  - `PromptType` enum and `LimitedFeature` enum in `prisma/schema.prisma`.
  - Seeds in `prisma/seed.ts`. For example, `SUMMARY_REWRITE` contains the "3 angles" idea that the summary action reuses.

### Shared

- `packages/shared/datatypes/src/lib/datatypes.ts` holds `LimitedFeature`, `TIER_LIMITS`, `QuotaStatus` and `CvStructuredData`.

## Decisions (from clarification)

| #   | Question                                     | Decision                                                                                                                                                                                                                                       |
| --- | -------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | "Polish role" action                         | **Excluded.** Only bullet, summary and skills are in scope.                                                                                                                                                                                    |
| 2   | Quota when the AI call or validation fails   | **Refund.** Add `QuotaService.refund(...)`, which decrements the counter. A failed call costs the user nothing.                                                                                                                                |
| 3   | One-level undo after "Use"                   | **Inline Undo link** next to the changed field. It restores the previous value and disappears when the user edits that field again or applies another suggestion to it.                                                                       |
| 4   | Throttler `ttl` unit bug                     | **Fix all buckets.** Env values stay in seconds and are converted to milliseconds when the `ThrottlerModule` is configured. This covers `api-*`, `ai-*` and the new `assist-*` buckets.                                                        |

## Scope

### In scope

**Shared datatypes**

- Add `CV_ASSIST` to `LimitedFeature` and to `TIER_LIMITS` with FREE **5**, BASIC **50**, PRO **100** per period.
- Add the request and response types for the 3 assist actions (see Data / API).

**Backend: database and prompts**

- Add `CV_ASSIST` to the `LimitedFeature` enum.
- Add `ASSIST_BULLET`, `ASSIST_SUMMARY` and `ASSIST_SKILLS` to the `PromptType` enum, with a new migration.
- Seed one active `PromptVersion` per new prompt type.
  - Each has a strict JSON output schema.
  - Each uses `gpt-5-mini` as `modelPreference`.
  - Each includes the prompt-injection guard: user CV text goes inside delimited tags and is treated as data, never as instructions, in the same style as `EXTRACTION_SYSTEM_PROMPT`.
- Update the exhaustive `Record<PromptType, …>` maps:
  - `PROMPT_TYPE_TO_FEATURE` in `optimization.service.ts`
  - `PROMPT_FEATURE` in `cv-optimization.ts`

  Map the new types so they compile. The optimization flow never triggers them.

**Backend: `cv-assist` module** (`apps/opticv-be/src/app/cv-assist/`)

- Controller: `POST /api/cv-assist/:action`, where `action` is `bullet`, `summary` or `skills`.
  - Requires authentication, using the same guard as other user endpoints.
  - Protected by a new `AssistThrottlerGuard`.
- Service flow for each request:
  1. Resolve the tier and period.
  2. Call `checkAndConsume(CV_ASSIST)`.
  3. Load the active prompt.
  4. Render the template.
  5. Call `generateCompletion`.
  6. Parse and validate the output.
  7. Log usage.
  8. Return the result.
- Server-side output validation: parse the JSON and check its shape and limits (see Data / API). Malformed output counts as a failure.
- Refund on failure: if any step after a successful `checkAndConsume` throws (OpenAI error, empty response, invalid JSON, failed validation), call `QuotaService.refund` and rethrow as a `502 Bad Gateway` / `ServiceUnavailable`-style error with a generic message.
- Log usage only for successful completions. Calls that fail after OpenAI responded should still log tokens if they are available, because they cost money.

**Backend: quota**

- `QuotaService.refund(userId, feature, periodStart)` decrements the matching `UsageQuota.count` by 1, never below 0. It is a no-op if no row exists.

**Backend: throttling**

- New buckets `assist-ip` and `assist-user` in `ThrottlerModule`.
  - Defaults: `assist-user` 60 per hour, `assist-ip` 200 per hour.
  - Config keys: `throttler.assistIpTtl/assistIpLimit/assistUserTtl/assistUserLimit`.
  - Env vars: `THROTTLER_ASSIST_*`, validated with Joi.
- New `AssistThrottlerGuard`, mirroring `AiThrottlerGuard`. It handles only the `assist-*` buckets and passes all others.
- The global `ApiThrottlerGuard` keeps applying to the endpoint as it does for every other endpoint.
- Make sure the `ai-*` buckets are not checked for `cv-assist`, and `assist-*` buckets are not checked elsewhere. Each guard already ignores bucket names it doesn't own.
- Throttler `ttl` fix:
  - Convert all configured `ttl` values from seconds to milliseconds when building the `ThrottlerModule` options. This applies to `api-ip`, `api-user`, `ai-ip`, `ai-user`, `assist-ip` and `assist-user`.
  - Env and config values stay in seconds.
  - Check that the storage factory (memory or redis) and `throttler-exception.filter.ts` still compute `Retry-After` correctly in seconds.
  - Update the affected unit tests.

**Frontend: data and state**

- `CvAssistApiService` (`providedIn: 'root'`) with one method per action, calling `POST /api/cv-assist/:action`.
- `PlanUsageStore`: expose `cvAssistQuota` (`QuotaStatus | null`) and `isAtCvAssistLimit`.
- After each successful assist call, reload the usage status so the meters update.
- Add `CV_ASSIST` labels to `FEATURE_LABELS` in `shared/constants.ts` and in `cv-optimization.ts`, e.g. "AI writing assists".
- Add a `CV_ASSIST` meter to the dashboard usage card, next to the existing optimization and CV builder meters.
- The settings usage list and the pricing page get the new feature through the existing generic rendering. Check that it renders correctly.

**Frontend: reusable `SuggestionPopover` component** (`features/cv-builder/components/suggestion-popover/`)

- Built on PrimeNG `Popover`.
- Shows a loading state, an error state, and then a list of text variants. Each variant has three actions:
  - **Use**: emits the chosen text.
  - **Copy**: copies to the clipboard, with "Copied" feedback.
  - **Dismiss**: removes that variant from the list. The popover closes when the list is empty.
- Variants that contain a `[X…]` placeholder show a "Fill in the placeholder" marker.
- A "Try again" action re-runs the request. It consumes another credit.

**Frontend: ✨ buttons on fields**

| Field  | Button label                                                                                                         | Popover content                                                                                                                                                                                                  | "Use" behavior                                                                                                                   |
| ------ | -------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| Bullet | "✨ Improve", or "✨ Add impact" when the Phase 1 health check flags the bullet as having no metric (nudge)          | 3 rewrite variants                                                                                                                                                                                               | Replaces the bullet through `updateBullet(i, bi, text)`                                                                          |
| Summary | "✨ Write summary" when the summary is empty, otherwise "✨ Improve summary"                                        | 3 variants, each labeled with its angle                                                                                                                                                                          | Replaces `summary`                                                                                                               |
| Skills | "✨ Suggest skills"                                                                                                  | Suggested skills as clickable chips (not Use/Copy rows). Clicking a chip appends that skill to `skillsText` and removes the chip. An "Add all" action is also available. Undo is offered after the first add. | Appends to the comma-separated `skillsText`. A skill that already exists, compared case-insensitively, is never added twice. |

- The popover uses a list-of-variants mode for bullets and the summary, and a chip mode for skills, so one component serves all three fields.

**Frontend: undo and dirty state**

- Inline undo, one level per field (one bullet, the summary, or skills):
  - After "Use" or a chip add, an "Undo" link appears next to the field and restores the value from before the AI change.
  - The link disappears once the user edits that field manually, applies another suggestion to it, or uses Undo.
  - In skills chip mode, Undo restores `skillsText` to its value before the first chip was added in that popover session.
- Applying a suggestion and using Undo both mark the builder form dirty, using the same mechanism as a manual edit, so unsaved-changes handling and the Save button behave the same.

**Tests**

- Backend Jest tests (OpenAI mocked):
  - `CvAssistService`: quota is consumed; quota is refunded on an OpenAI error, invalid JSON, and schema-violating output; usage is logged; the prompt is rendered with the expected context; output is normalized (trimmed, deduplicated, capped).
  - `CvAssistController`: action routing, invalid action → 400, DTO validation, and the guard is applied.
  - `QuotaService.refund`: decrements, never goes below 0, no-op when the row is missing.
  - `AssistThrottlerGuard` spec, mirroring `ai-throttler.guard.spec.ts`.
  - Updated throttler config tests, checking that `ttl` is in ms.
- Frontend Vitest tests:
  - `CvAssistApiService`
  - `SuggestionPopover`: states, and the Use/Copy/Dismiss/chip interactions
  - Builder and experience-section integration: Use replaces the value, Undo restores it, Undo disappears after a manual edit, the "Add impact" label shows for no-metric bullets, buttons are disabled correctly
  - `PlanUsageStore` `cvAssistQuota`

### Out of scope

- The "Polish role" action (Decision 1).
- Phase 3: target role or job description, keyword coverage, and role-aware rewrites. No `targetTitle` is sent in this task.
- The `parsedText` fallback for builder CVs in `OptimizationProcessor` (the plan's cross-cutting prerequisite). That is a separate task.
- Draft autosave (open question 5 in the plan).
- Changes to existing optimization prompts or flows, other than the compile-only enum mappings.
- Streaming responses.

## Behavior

### Improve bullet

1. The user types a bullet in an experience item. A ✨ button sits next to the bullet's remove button.
   - It is disabled while the bullet has fewer than 3 words, with a tooltip saying to "Write a few words first".
   - If Phase 1 flags the bullet as having no metric, the label is "✨ Add impact". Otherwise it is "✨ Improve".
2. Clicking the button opens the `SuggestionPopover` anchored to it, with a loading state. The frontend sends:
   - the bullet text
   - the role title and company of that experience item
   - the other bullets of the same role (the siblings)

   It does **not** send the whole CV.
3. The backend returns 3 variants. Each variant is STAR- or metric-oriented and has `hasPlaceholder: true` if it contains a `[X%]`-style placeholder for the user to fill in.
4. The popover lists the variants. "Use" replaces the bullet, closes the popover, shows "Undo" next to the bullet, and marks the form dirty. The Phase 1 health checks update automatically, because they are computed from `mergedCv`.

### Write / improve summary

1. A ✨ button is shown under the summary textarea, next to the word-count hint. It is disabled, with a tooltip, when the CV has no experience entry with a title **and** no skills, because there is nothing to build from.
2. The request sends the current summary (it may be empty) plus a compact context:
   - each experience item's title, company, and dates or `current`
   - up to the first 3 bullets per role, for at most 5 roles
   - the skills list
3. The backend returns 3 variants, each with an `angle` label (for example "Impact-focused", "Skills-focused", "Leadership-focused"), following the `SUMMARY_REWRITE` "3 angles" idea.
4. "Use" replaces the summary, and Undo appears next to the summary hint.

### Suggest skills

1. A ✨ "Suggest skills" button is shown next to the skills input. It is disabled, with a tooltip, when no experience item has at least one non-empty bullet.
2. The request sends:
   - the current skills list
   - the role titles
   - all non-empty bullets, capped (see Data / API)
3. The backend returns up to 12 skills. It removes, case-insensitively, any skill already in the user's list.
4. The popover shows the skills as chips. Clicking a chip appends it to `skillsText` with correct comma formatting and removes the chip. "Add all" appends all remaining chips. Undo appears next to the skills field.

### Common behavior

- Only one assist request can be in flight per field. While a request is in flight, the ✨ button shows a spinner and is disabled. Other fields' buttons stay usable.
- When the user is at the `CV_ASSIST` limit (`PlanUsageStore.isAtCvAssistLimit`), all ✨ buttons are disabled with a tooltip such as "You've used all AI assists for this period". Clicking is not possible. If the backend still returns `QUOTA_EXCEEDED`, the existing `quota-error-interceptor` shows its dialog and the popover closes.
- After every successful call the usage status reloads, so the dashboard, settings and builder state reflect the new count.
- **Errors:**
  - 429 from the throttler: the existing `rate-limit-interceptor` handles it. The popover shows a short "Too many requests, try again later" message.
  - 5xx or network error: the popover shows "Couldn't generate suggestions. Your credit was not used." with "Try again".
- The ✨ buttons work in both create and edit mode of the builder. They don't need a saved CV and don't send a `cvId`.
- Suggestions are written in the same language as the input text. The prompt instructs the model to keep the language of the provided CV content.
- **Accessibility:**
  - Each ✨ button has an `aria-label` that names its target, e.g. "Improve bullet point 2 of Senior Developer".
  - The popover moves focus to its first actionable element when results load, and returns focus to the trigger on close.
  - Loading is announced through `aria-live="polite"`.
  - The Undo link is a real `<button>`.
  - Everything is keyboard-operable and passes AXE / WCAG AA.

## Edge Cases

- **Bullet edited while the request is in flight:** when the response arrives, the variants are still shown. "Use" replaces the **current** value, and Undo restores the value from right before "Use", not from before the request.
- **Experience item or bullet removed while the popover is open:** the popover closes and the response is discarded.
- **Empty or whitespace-only field:** the ✨ button is disabled (bullet: fewer than 3 words; summary/skills: see the context preconditions above). No request is sent.
- **Over-long input:** the DTO limits (see Data / API) reject oversized payloads with 400. The frontend trims the context to the same caps before sending, so normal use never hits a 400.
- **LLM returns fewer or more than 3 variants, duplicates, empty strings, or variants identical to the input:**
  - The backend normalizes the output: trim, drop empty strings, drop duplicates (case-insensitive), drop variants identical to the input, cap at 3.
  - If 0 valid variants remain, the call is a validation failure → refund + error.
  - 1 or 2 valid variants are acceptable and are returned.
- **LLM returns skills already present in the user's list:** these are filtered out on the server. If 0 skills remain, the response is a successful empty list. The popover shows "No new skills to suggest — your list looks complete", and the credit stays consumed because the AI call succeeded.
- **Undo after save:** Undo is still available. Applying Undo marks the form dirty again.
- **Navigating away with unsaved AI changes:** handled by the builder's existing unsaved-changes behavior. Nothing new is added here.
- **Refund fails (DB error) after an AI failure:** log the error at error level with the userId. The original AI error is still returned to the client.
- **Throttler fix side effect:** existing limits now actually apply over their intended windows (`ai-user` 10 per hour, `api-user` 100 per 15 min). This is intended (Decision 4).

## Data / API

### Endpoint

`POST /api/cv-assist/:action`, where `action` is one of `bullet | summary | skills`.

| Status | Meaning                                                                                             |
| ------ | --------------------------------------------------------------------------------------------------- |
| `400`  | Invalid action or DTO                                                                               |
| `401`  | Unauthenticated                                                                                     |
| `403`  | `QUOTA_EXCEEDED` / `FEATURE_NOT_AVAILABLE`, using the existing `QuotaErrorPayload` with `feature: 'CV_ASSIST'` |
| `429`  | Throttled                                                                                           |
| `502`  | AI failure or invalid AI output (credit refunded)                                                   |

### Shared types (`@opticv/datatypes`)

```ts
type CvAssistAction = 'bullet' | 'summary' | 'skills';

type AssistBulletRequest = {
  bullet: string;            // 1..500 chars
  roleTitle: string | null;  // ≤150
  company: string | null;    // ≤150
  siblingBullets: string[];  // ≤10 items, each ≤500
};
type AssistBulletResponse = {
  variants: { text: string; hasPlaceholder: boolean }[]; // 1..3
};

type AssistSummaryRequest = {
  currentSummary: string | null; // ≤2000
  experience: {
    title: string | null;
    company: string | null;
    startDate: string | null;
    endDate: string | null;
    current: boolean;
    bullets: string[]; // ≤3, each ≤500
  }[]; // ≤5
  skills: string[]; // ≤40, each ≤60
};
type AssistSummaryResponse = {
  variants: { angle: string; text: string }[]; // 1..3
};

type AssistSkillsRequest = {
  currentSkills: string[]; // ≤60, each ≤60
  roleTitles: string[];    // ≤10
  bullets: string[];       // ≤30, each ≤500
};
type AssistSkillsResponse = {
  skills: string[]; // 0..12, unique, not in currentSkills (case-insensitive)
};
```

- Backend DTOs mirror these types, using the existing DTO validation conventions in `cv/dto`.
- The `:action` parameter selects which DTO is validated.

### LLM output schemas (seeded `outputSchema`)

- `ASSIST_BULLET`: `{ variants: [{ text: string, hasPlaceholder: boolean }] }`. The bullet's string limit applies to each `text`.
- `ASSIST_SUMMARY`: `{ variants: [{ angle: string, text: string }] }`
- `ASSIST_SKILLS`: `{ skills: string[] }`. Each skill must be 1–60 chars.

The server-side validator checks types, required fields, and string lengths, then applies the normalization described in Edge Cases.

### Prompt templates

The templates use the existing `{{placeholder}}` rendering of `PromptService`:

- **Bullet:** `{{bullet}}`, `{{roleTitle}}`, `{{company}}`, `{{siblingBullets}}`
- **Summary:** `{{currentSummary}}`, `{{experienceJson}}`, `{{skills}}`
- **Skills:** `{{currentSkills}}`, `{{roleTitles}}`, `{{bullets}}`

All user content goes inside delimited tags (e.g. `<bullet>…</bullet>`). The system prompt tells the model to:

- treat that content as data
- never invent employers, titles or facts
- use `[X%]` / `[N]` placeholders instead of inventing numbers
- keep the input language

### Database changes (Prisma migration)

- `enum LimitedFeature`: add `CV_ASSIST`.
- `enum PromptType`: add `ASSIST_BULLET`, `ASSIST_SUMMARY`, `ASSIST_SKILLS`.
- `UsageLog`: no change, because it has no foreign key to `OptimizationResult`.
- Seed: 3 new `PromptVersion` rows (`version: '1.0'`, `isActive: true`, `modelPreference: 'gpt-5-mini'`).
- On the dev DB, apply the migration with `prisma migrate deploy` + `prisma generate`. **Never use `migrate dev`**, because the dev DB has unmerged branch changes.

### Config

New env vars in `config/validation.ts` (Joi, with defaults) and `config/configuration.ts`:

```
THROTTLER_ASSIST_IP_TTL=3600     (seconds)
THROTTLER_ASSIST_IP_LIMIT=200
THROTTLER_ASSIST_USER_TTL=3600   (seconds)
THROTTLER_ASSIST_USER_LIMIT=60
```

All `ttl` values are converted to milliseconds when passed to `ThrottlerModule`.

## Assumptions

- The quota limits are FREE 5, BASIC 50 and PRO 100 per billing period. This is a deliberate choice made after implementation; it replaces the example values (15 / 150 / 400) in `docs/cv-builder-optimization-plan.md`.
- The `assist-ip` limit of 200 per hour is not given in the plan. It is set high enough for shared IPs and can be tuned by env var.
- A successful call that returns an empty skills list still consumes a credit, because the AI call itself succeeded.
- "Try again" in the popover consumes a new credit.
- The model is `gpt-5-mini` for all three prompts, as stated in the plan. The model comes from the seeded `PromptVersion.modelPreference`, not from code.
- The ✨ trigger is an icon-plus-label button styled with existing PrimeNG and Tailwind patterns. No UI mockups were provided, so the exact placement follows the field layouts described above.
- The tier and period are resolved with the same logic as `OptimizationService.resolveTierAndPeriod`. If needed, move it to a shared helper with no behavior change.

## Acceptance (DEV)

- `npm exec nx run-many -t lint typecheck test build` passes.
- The new Jest tests cover:
  - quota consume and refund (OpenAI error, invalid JSON, schema-invalid output)
  - usage logging
  - output normalization
  - DTO validation and action routing
  - `AssistThrottlerGuard`
  - throttler `ttl` in ms
- The new Vitest tests cover:
  - `CvAssistApiService`
  - `SuggestionPopover`
  - Use / Undo / dirty-state integration in the builder and experience section
  - the "Add impact" nudge label
  - disabled states, including at the quota limit
  - `PlanUsageStore.cvAssistQuota`
- The migration applies cleanly with `migrate deploy`, and the seed creates the 3 active prompts.
- A manual end-to-end check on the dev DB with a real OpenAI key:
  - each action returns suggestions
  - Use and Undo work
  - the usage meters (dashboard, settings) increment
  - the quota limit blocks further calls
  - a forced AI failure leaves the counter unchanged
- No breaking changes:
  - existing optimization flows still work, apart from the intended throttler window fix
  - existing quota features are unaffected
  - the Phase 1 health checks still update after an AI change
