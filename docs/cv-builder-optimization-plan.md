# Optimization inside the CV Builder — research & proposal

## Context

Today the CV builder (`/cv-builder`, `features/cv-builder/cv-builder.ts`) is a plain form with a live A4 preview and no guidance. All AI work happens later, in `/cv-optimization`. To use it, the user needs a job description and one `CV_OPTIMIZATION` credit, and the page runs 4 BullMQ jobs over SSE.

So users can build a weak CV (vague bullets, no metrics, missing summary, a 3-page layout) and only find out afterwards. The goal is to coach them **while they type**, so the CV is already in good shape before any job-specific optimization.

Facts from the codebase that shape the design:

- The builder state is component signals merged into `mergedCv = computed<CvStructuredData>`. That makes it easy to analyse live on the client.
- AI goes through `OpenAiService.generateCompletion(system, user, model, outputSchema)`. Prompts are versioned in `PromptVersion` (seeded in `prisma/seed.ts`), and usage goes to `UsageLogService`. Quotas use `QuotaService.checkAndConsume` with `TIER_LIMITS` / `LimitedFeature` in `datatypes.ts`.
- The current optimization prompts all assume a job description.
- `AiThrottlerGuard` allows `ai-user` 10 requests per hour, which is too tight for per-field help.
- Known gap: for builder CVs, `parsedText` is null, so the optimization prompts get an empty `<resume>` and only the structured JSON.

## Recommended approach: three layers, delivered in phases

### Phase 1: Live "CV Health" checks (no AI, free, instant)

This runs entirely on the client and costs nothing, so no quota applies. It gives the biggest perceived value for the smallest effort.

- **Pure rules module.** Create `features/cv-builder/utils/cv-health.ts` with `analyzeCv(cv: CvStructuredData): CvHealthReport`. Each check returns `{id, severity, section, path (e.g. experience[1].bullets[2]), message}`. Candidate rules:
  - **Completeness:** email, phone, LinkedIn, location, a summary, at least one experience entry, skills.
  - **Summary:** 40–90 words, no first-person "I", not just a list of buzzwords.
  - **Bullets:** each should:
    - start with an action verb (from a static verb list)
    - contain a number or metric
    - avoid weak phrases ("responsible for", "worked on", "helped with")
    - be 8–35 words long
    - not end with a period inconsistently
    - not repeat the same opening verb within a role
  - **Bullet counts:** 3–6 bullets for recent roles, fewer for old ones.
  - **Dates:** end date before start date, `current` set together with an `endDate`, overlapping or unexplained gaps longer than 6 months, roles not in reverse-chronological order.
  - **Skills:** between 6 and 25 entries, no duplicates when compared case-insensitively.
  - **Length:** page count from `CvA4Preview` (it already paginates; expose a `pageCount` output). Warn above 2 pages.
  - **ATS-safety:** no emoji or decorative unicode characters in text fields.
- **Health score.** Compute a weighted 0–100 score in the same module.
- **UI:**
  - Add a "Checks" tab or collapsible panel beside the preview, showing a score ring (reuse the score ring styling from `optim-sidebar`) and a grouped list. Clicking an item scrolls to and focuses the field.
  - Add small inline hints under bullets and the summary: a word count and a "no metric" badge.
  - Reuse `SectionCard`.
- **Analysis timing.** Run the analysis as a `computed` over `mergedCv`, debounced so it doesn't run on every keystroke (it's cheap anyway).
- **Tests.** Add Vitest unit tests for each rule.

### Phase 2: AI micro-actions per field (on demand, small, synchronous)

These are small "✨ Improve" buttons that don't need a job description.

| Action                   | Trigger                        | Output                                                                                                    |
| ------------------------ | ------------------------------ | --------------------------------------------------------------------------------------------------------- |
| Improve bullet           | the ✨ button on a bullet      | 3 rewrites (STAR or metric-oriented), each marked if it adds a `[X%]` placeholder for the user to fill in |
| Write or improve summary | the ✨ button on the summary   | 3 variants built from experience and skills (reuse the "3 angles" idea of `SUMMARY_REWRITE`)              |
| Suggest skills           | the ✨ button on skills        | missing skills inferred from the bullets, as chips to click and add                                       |
| Polish role (optional)   | a button on an experience item | all bullets of one role in a single call                                                                  |

- **Backend.** Create a `cv-assist` module with `POST /cv-assist/:action`. The body is the field plus minimal context: the role title, the company, the sibling bullets, and optionally a target title. Do **not** send the whole CV for bullet actions; this keeps tokens low.
  - Make it synchronous. Don't use BullMQ, because these are single fast calls on `gpt-5-mini` that take about 2–5 s.
  - Reuse `OpenAiService.generateCompletion` and `PromptService`.
  - Add new `PromptType`s (`ASSIST_BULLET`, `ASSIST_SUMMARY`, `ASSIST_SKILLS`) with seeded `PromptVersion` rows and strict JSON schemas.
  - Validate the output server-side. The current pipeline doesn't, so this is a chance to start.
  - Keep the existing prompt-injection guards (`EXTRACTION_SYSTEM_PROMPT` style).
- **Usage logging.** Log each call in `UsageLog`. Check whether its foreign key to `OptimizationResult` / job application is required; if it is, make it nullable or add a `source` column.
- **Limits:**
  - Add `LimitedFeature` `CV_ASSIST` to `TIER_LIMITS`, for example FREE 15, BASIC 150, PRO 400 per period. Enforce it with `QuotaService.checkAndConsume`.
  - Show it in the `PlanUsageStore`, settings usage and dashboard meters.
  - Add a separate throttler bucket (`assist-user`, e.g. 60 per hour) instead of `AiThrottlerGuard`'s 10 per hour.
  - Fix the suspected throttler `ttl` seconds-vs-ms bug while doing this.
- **Frontend:**
  - Add a `CvAssistApiService` and a reusable `SuggestionPopover` component (PrimeNG `Popover`) that lists variants with Use / Copy / Dismiss.
  - "Use" replaces the field value through the existing `update*` helpers, keeps one level of undo, and marks the form dirty.
  - Handle loading and error states, including quota errors, which already flow through `quota-error-interceptor`.
  - Use the Phase 1 rules to _nudge_: a bullet with no metric shows "✨ Add impact".

### Phase 3: Optional "Target role" mode (bridge to full optimization)

- **Inputs.** Add an optional "Target job" field in the builder header: a job title and an optional pasted job description.
- **Keyword extraction.** One AI call per job description extracts a weighted keyword list. Reuse the `KEYWORD_GAP` prompt shape or a lighter `ASSIST_JD_KEYWORDS` prompt. The result is cached on the client and in the CV draft's local state.
- **Live coverage.** A **live keyword coverage meter** is computed on the client as the user types, reusing the matching logic in `cv-optimization/utils/recompute-scores.ts`. Move the shared parts to a common util. Missing keywords show as chips. Clicking a chip suggests where it fits (Skills, or ✨ improve a bullet "including X").
- **Micro-actions.** With a target set, the Phase 2 actions receive the target title and keywords, so rewrites become role-aware.
- **Handoff.** After saving, a button labelled "Run full optimization for this job" opens `/cv-optimization?cvId=…` with the job description prefilled (that path already exists).

### Cross-cutting prerequisite

Fix the builder-CV gap so full optimization isn't weaker for builder CVs. When `parsedText` is null, serialize `structuredData` to plain text in `OptimizationProcessor.loadAndValidateApplication`. It's small and it matters more as builder CVs become the main path.

## Decisions (confirmed by user)

1. **Quota for micro-actions:** a new `CV_ASSIST` counter per tier, shown in the usage meters.
2. **First task:** Phase 1 (health checks) only. Phases 2 and 3 become separate later tasks.
3. **Placement:** a "Checks" side panel or tab next to the A4 preview, plus inline hints and ✨ buttons on the fields.

## Still open

4. **Should Phase 3 store the target job** on the CV (new column), or keep it ephemeral in the builder? Ephemeral is recommended at first.
5. **Autosave:** AI suggestions increase the risk of losing work. Consider adding debounced draft autosave (in edit mode only, since create mode consumes `CV_BUILDER` quota on first save).

## Critical files

- Frontend:
  - `apps/opticv-web/src/app/features/cv-builder/cv-builder.{ts,html}`
  - `components/experience-section/*`
  - a new `utils/cv-health.ts`
  - a new `components/health-panel`, `components/suggestion-popover`
  - `features/cv-optimization/components/cv-a4-preview` (add a `pageCount` output)
  - `cv-optimization/utils/recompute-scores.ts` (extract the shared matcher)
  - `core/stores/plan-usage.store.ts`
- Backend:
  - a new `apps/opticv-be/src/app/cv-assist/` module
  - `ai/services/openai.service.ts`, `prompt.service.ts`, `usage-log.service.ts`
  - `prisma/schema.prisma` (the `PromptType` enum, possibly `UsageLog`)
  - `prisma/seed.ts`
  - `quota/quota.service.ts`
  - the throttler config in `app.module.ts` / `config/configuration.ts`
  - `optimization/optimization.processor.ts` (the parsedText fallback)
- Shared: `packages/shared/datatypes/src/lib/datatypes.ts` (`LimitedFeature`, `TIER_LIMITS`, assist request/response types)
- Docs to read before implementing: `docs/angular-best-practices.md`, `cv-builer-research.md`, `subscription-tier-limits.md`, `score-updating.md`, `keyword-gap.md`, `rate-limiting-info.md`

## Verification (when implemented)

- **Phase 1:**
  - Run the Vitest unit tests for each health rule.
  - Run the builder spec: the panel updates as fields change, and clicking an item focuses the field.
  - Check manually with `nx serve opticv-web`.
- **Phase 2:**
  - Jest tests for the `cv-assist` service and controller: the quota is consumed, the throttler is applied, and schema validation rejects malformed LLM output (with OpenAI mocked).
  - An end-to-end run with a real key on the dev DB: apply migrations with `migrate deploy` + `generate` — the dev DB has unmerged branch changes, so never use `migrate dev`.
  - Check that usage meters update.
- **Phase 3:** unit-test the shared keyword matcher (and confirm the existing optimization scores are unchanged); check that the handoff prefills the job description.
- Run `nx run-many -t lint typecheck test`.
