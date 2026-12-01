# Specification Review — Task 142: CV Builder optimization, phase 2 (AI micro-actions)

Reviewed files:

- `00-raw-task.md`
- `02-spec.md`
- `docs/cv-builder-optimization-plan.md` — Phase 2, which the task references as the source of its requirements

I checked the spec's claims against the current codebase.

### Summary

- Overall assessment: **PASS WITH ISSUES**
- The spec follows the task and Phase 2 of the plan closely. The clarification decisions are recorded, and the backend, quota, throttler and frontend work is described in enough detail to plan from.
- Two problems should be fixed before implementation:
  - The usage-logging rule contradicts itself.
  - The spec says to reuse the existing prompt-rendering path, but that path's typed variables don't fit the new prompts.
- Several implementation details are underspecified:
  - how one `:action` route validates three different request bodies
  - the `Retry-After` headers for the new throttler buckets
  - duplicate 429 messaging
- A number of thresholds and caps are stated as behavior but not listed under Assumptions.

### Findings

#### Critical Issues

1. **The usage-logging rule contradicts itself.** In Scope → "Backend: `cv-assist` module", the spec says:
   - "Log usage only for successful completions."
   - then, right after: "Calls that fail after OpenAI responded should still log tokens if they are available."

   These rules conflict for responses that OpenAI returned but that failed JSON parsing or schema validation. The implementer can't tell whether to log those calls, and the Acceptance criteria ("usage is logged") don't resolve it.

2. **The spec assumes the existing prompt rendering fits, but it doesn't.**
   - Data / API → "Prompt templates" says to use "the existing `{{placeholder}}` rendering of `PromptService`".
   - `PromptService.buildUserPrompt(template, vars: PromptVariables)` requires `SharedPromptVariables`: `resumeText`, `parsedSectionsJson`, `jobDescription`, `jobTitle`, `seniority`, `industry` and `yearsExperience` are all mandatory. It also injects `{{SHARED_CONTEXT}}`, which is built around a job description.

   The new variables (`bullet`, `siblingBullets`, `experienceJson`, `currentSkills`, and so on) don't fit that type. The spec doesn't say whether to:
   - extend `PromptVariables`
   - add a separate assist rendering method
   - call the private `interpolate` helper

   Each choice touches shared AI code, so this needs a decision before implementation.

#### Non-Critical Issues

1. **The throttler exception filter is not covered.**
   - `throttler-exception.filter.ts` hard-codes `RETRY_AFTER_HEADERS` for `api-*` and `ai-*` only.
   - The spec says only to "check that … `throttler-exception.filter.ts` still computes `Retry-After` correctly".
   - It doesn't say to add `Retry-After-assist-ip` / `Retry-After-assist-user`. Without them, 429s from the assist buckets fall back to the 900 s default.
   - Implied gap: the filter and its tests need the new bucket names.

2. **Per-action DTO validation on a single route is not specified.**
   - The global `ValidationPipe({ whitelist: true, transform: true })` validates `@Body()` against one static DTO class.
   - The spec says "The `:action` parameter selects which DTO is validated" but gives no mechanism. Options include separate handler methods per action, or manual `plainToInstance` + `validate`.
   - Separate routes (`/cv-assist/bullet`, …) would also satisfy the plan's `POST /cv-assist/:action` intent.

3. **429 errors may show two messages.**
   - `rate-limit-interceptor.ts` already shows a global toast on 429.
   - The spec also has the popover show "Too many requests, try again later".
   - It doesn't say whether showing both is intended.
   - The quota case has the same overlap: the existing dialog opens, and the spec says the popover closes.

4. **The wording on marking the form dirty doesn't match the codebase.**
   - The builder has no dirty flag. `hasUnsavedChanges` compares `savedSnapshot` with a snapshot of `mergedCv`, and it is always `false` in create mode, where `savedSnapshot` is `null`.
   - "Mark the builder form dirty" and the Edge Case "Applying Undo marks the form dirty again" therefore happen automatically, or not at all.
   - The spec should say that no explicit dirty handling is needed, to avoid redundant code.

5. **Tier-resolution reuse is unclear.**
   - `resolveTierAndPeriod` exists as a private method in two places: `cv.service.ts` and `optimization.service.ts`.
   - Assumptions says "If needed, move it to a shared helper". That is an open-ended refactor, which conflicts with the "Minimal footprint" rule.
   - The spec should say whether to duplicate it a third time or extract it.

6. **The error status is ambiguous.** Scope says to "rethrow as a `502 Bad Gateway` / `ServiceUnavailable`-style error" (that is, 502 or 503), while the Data / API table says `502`. Pick one.

7. **Acceptance doesn't cover the `FEATURE_LABELS` maps.** `CV_ASSIST` must be added to both exhaustive maps (in `shared/constants.ts` and in `cv-optimization.ts`). The typecheck enforces this, so it is low risk.

8. **The dashboard meter has no visual spec.** "Add a `CV_ASSIST` meter to the dashboard usage card" doesn't say:
   - the label text
   - the order of the meters
   - whether the card's `@if` condition (`optimizationQuota() || cvBuilderQuota()`) should include the new quota

#### Unclear or Ambiguous Sections

- **Scope → "Frontend: undo and dirty state"**
  - "Disappears once the user edits that field manually" doesn't say how a manual edit is told apart from a programmatic one. For example: clear the undo state in the `ngModelChange` handler only, or compare against the last value applied by AI.
  - For skills chip mode, it isn't clear whether "popover session" ends when the popover closes or when the next "Suggest skills" request is made.
- **Behavior → "Common behavior"**
  - "Only one assist request can be in flight per field" doesn't say whether closing the popover cancels the HTTP request, which affects the "response is discarded" edge case.
  - "Other fields' buttons stay usable" means several popovers could be open at once. PrimeNG `Popover` normally closes on outside click, so whether more than one can be open at a time is unclear.
- **Edge Cases → "LLM returns fewer or more than 3 variants…"**
  - It doesn't say how "identical to the input" is compared: exact, trimmed, or case-insensitive.
- **Data / API → "LLM output schemas"**
  - "The bullet's string limit applies to each `text`" doesn't say whether that is 500 chars.
  - No length limits are given for summary `text` or for `angle`.
- **Scope → "Backend: throttling"**
  - It says the global `ApiThrottlerGuard` keeps applying. It doesn't say whether the assist endpoint should therefore count against both the `api-user` and `assist-user` buckets, which is what happens implicitly.

#### Invented or Unsupported Requirements

These items are not in the task or the plan. Most are reasonable UX details, but they go beyond the source:

- The `assist-ip` throttler bucket and its 200/hour limit. The plan mentions only `assist-user`. This one is listed in Assumptions.
- The "Add all" action in skills chip mode.
- The "Try again" action in the popover, and its credit consumption. Credit consumption is listed in Assumptions; the action itself is not.
- The "Copied" feedback and the "Fill in the placeholder" marker text. The plan only says each variant is "marked" if it adds a placeholder.
- The skills cap of 12 suggestions.
- Server-side filtering of skills the user already has. Implied by "missing skills", but the cap and the case-insensitive rule are new.
- Button-enable preconditions:
  - bullet must have at least 3 words
  - summary needs an experience entry with a title, or skills
  - skills needs at least one non-empty bullet
- Context caps for the summary request (at most 5 roles, 3 bullets each) and all the DTO length and count limits.
- The rule to keep the input language in suggestions.
- The prompt rules "never invent employers, titles or facts" and use `[N]` placeholders. The plan mentions only `[X%]`.
- The specific UI copy strings, such as "You've used all AI assists for this period" and "Couldn't generate suggestions…".

### Assumptions Detected

| #   | Assumption                                                                                                 | Explicitly listed?                                    |
| --- | ---------------------------------------------------------------------------------------------------------- | ----------------------------------------------------- |
| 1   | Quota limits FREE 15 / BASIC 150 / PRO 400                                                                 | Yes                                                   |
| 2   | `assist-ip` limit 200/h                                                                                    | Yes                                                   |
| 3   | An empty skills result still consumes a credit                                                             | Yes                                                   |
| 4   | "Try again" consumes a new credit                                                                          | Yes                                                   |
| 5   | `gpt-5-mini` comes from the seeded `modelPreference` (it exists in `CostCalculatorService`)                | Yes                                                   |
| 6   | ✨ button styling and placement, since no mockups exist                                                    | Yes                                                   |
| 7   | Tier and period resolution reuses the existing logic                                                       | Yes, but the extract-or-duplicate decision is left open |
| 8   | Minimum of 3 words before a bullet can be improved                                                         | **No**: stated in Behavior only                       |
| 9   | Precondition rules for the summary and skills buttons                                                      | **No**                                                |
| 10  | DTO size and count limits, and the summary context caps                                                    | **No**                                                |
| 11  | At most 12 suggested skills                                                                                | **No**                                                |
| 12  | Suggestions keep the language of the input                                                                 | **No**                                                |
| 13  | The `assist-user` default of 60/h                                                                          | Partially: it comes from the plan's example ("e.g. 60/hour") and is not marked as a chosen value |
| 14  | Failed requests return 502                                                                                 | **No**                                                |
| 15  | The new prompt seeds use version `'1.0'`                                                                   | **No**                                                |
| 16  | `UsageLog` needs no schema change                                                                          | Verified against the codebase and stated; not an assumption |
| 17  | The ms conversion in the throttler doesn't affect the `Retry-After` computation in seconds                 | Implicit; only "verify" is stated                     |

### Recommendation

- **Revise specification.**
  - Resolve the two critical issues: the usage-logging rule, and the prompt-rendering and variable-typing approach.
  - Add the throttler filter's `Retry-After` gap.
  - Decide how per-action validation and the error status code work.
  - Move the unlisted thresholds and caps (assumptions 8–15) into the Assumptions section.

  After that, the spec is ready for `/plan`.
