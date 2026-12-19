# Implementation Done — Task 146: Empty CV health score should be 0/100

## Summary

A new pure helper, `isCvEmpty(cv)`, was added to the `cv-health` utils. It checks every user-entered text value one item at a time, so blank array entries count as empty. `analyzeCv()` now returns `score = 0` when `isCvEmpty(cv)` is true and `calculateScore(issues)` otherwise. The band is still derived from `scoreBand(score)`. All other report fields are computed as before. New unit tests were added for the helper, the analyzer and the CV Builder Checks tab aria-label. The change is frontend only, with no UI, backend or shared-types changes.

- Commit: `a148e5b`, branch `146-health-score-bug`
- Spec review status: **PASS WITH ISSUES**

## Specification Coverage

| # | Requirement (from `02-spec.md`) | Status | Note |
| --- | --- | --- | --- |
| 1 | Detect an "empty CV" in the health analysis and force `score = 0` | Implemented | `cv-health.ts`: `isCvEmpty(cv) ? 0 : calculateScore(issues)` |
| 2 | Band for an empty CV is `'needs-work'` (derived from `scoreBand(score)`) | Implemented | `band` derivation unchanged |
| 3 | Issues list stays unchanged for an empty CV | Implemented | Issue computation unchanged; existing test assertions kept |
| 4 | `counts`, `englishRulesApplied`, `summaryWordCount`, `bulletHints` unchanged | Implemented | Only the `score` line changed |
| 5 | Score for non-empty CVs unchanged (e.g. name only → 51) | Implemented | Test `scores a CV with only a name using the normal penalties` |
| 6 | Empty = every user-entered text value blank (`null`/`undefined`/`''`/whitespace) and no non-blank skills | Implemented | `isCvEmpty` uses `isBlank` from `text-utils` |
| 7 | Blank added list entries count as empty | Implemented | Array items checked one by one (bullets, skills, technologies) |
| 8 | Ignore `gdprClause`, `experience[].current`, template and accent color | Implemented | These fields are not read by `isCvEmpty` |
| 9 | Whitespace-only input → empty → 0/100 | Implemented | Covered by `is-cv-empty.spec.ts` |
| 10 | GDPR clause only → empty → 0/100 | Implemented | Covered in `is-cv-empty.spec.ts` and `cv-health.spec.ts` |
| 11 | Only a non-contact field filled (other, project, language) → not empty | Implemented | Parameterized test in `is-cv-empty.spec.ts` |
| 12 | Emptiness wins over any other issue, `format.too-long` included | Implemented | Score is forced to 0 whatever the issues are |
| 13 | Score returns to 0 when all content is cleared | Implemented | Follows from `analyzeCv` being a pure function of the data |
| 14 | Applies to any CV loaded into the builder (new or existing) | Implemented | Same reason as #13 |
| 15 | Checks tab aria-label reads "Checks, score 0 out of 100, N issues" for a new CV | Implemented | Test added in `cv-builder.health.spec.ts` |
| 16 | `cv-health.spec.ts` tests: empty → 0 / needs-work / issues unchanged; GDPR-only / blank entries → 0; single field → `calculateScore` value; perfect CV → 100 | Implemented | Existing perfect-CV test unchanged |
| 17 | Tests for `isCvEmpty` (exported helper) | Implemented | `is-cv-empty.spec.ts` |
| 18 | No changes to penalty model, severities, constants, `CvHealthReport` types, backend, shared datatypes or DB | Implemented | None of these files were modified |
| 19 | `nx test` / `lint` / `typecheck` / `build` for `opticv-web` pass | Not implemented | Not recorded in this report: the commands were not run as part of this step |

## Files

### Created

- `apps/opticv-web/src/app/features/cv-builder/utils/cv-health/is-cv-empty.ts`
- `apps/opticv-web/src/app/features/cv-builder/utils/cv-health/is-cv-empty.spec.ts`
- `.claude/specs/tasks/146-health-score-bug/00-raw-task.md`
- `.claude/specs/tasks/146-health-score-bug/02-spec.md`
- `.claude/specs/tasks/146-health-score-bug/03-spec-review.md`
- `.claude/specs/tasks/146-health-score-bug/04-implementation-plan.md`

### Modified

- `apps/opticv-web/src/app/features/cv-builder/utils/cv-health/cv-health.ts`
- `apps/opticv-web/src/app/features/cv-builder/utils/cv-health/cv-health.spec.ts`
- `apps/opticv-web/src/app/features/cv-builder/cv-builder.health.spec.ts`
- `docs/tasks-list.md`

## Components

No Angular components were planned or changed. Plan units:

| Unit (from plan) | Status |
| --- | --- |
| `isCvEmpty(cv: CvStructuredData): boolean` in `is-cv-empty.ts` | Exist |
| `analyzeCv()` empty-CV score override in `cv-health.ts` | Exist |
| `is-cv-empty.spec.ts` test suite | Exist |
| `cv-health.spec.ts` additions (score 0 assertion, GDPR + blank experience test, name-only = 51 test) | Exist |
| `cv-builder.health.spec.ts` Checks tab aria-label test for an empty CV | Exist |

## Stores

No stores were planned or changed.

## Deviations

- The plan's Done Criteria said "No changes outside the five files listed above". The commit also modifies `docs/tasks-list.md` and adds the task spec documents under `.claude/specs/tasks/146-health-score-bug/`.
- `is-cv-empty.ts` spreads `cv.skills` directly, with no nullish default. The plan named nullish defaults only for `bullets` and `technologies`, and those are applied.
- `is-cv-empty.ts` has a private `textValues(cv)` helper (not exported) that collects the values. `isCvEmpty` returns `textValues(cv).every(isBlank)`.
- In `is-cv-empty.spec.ts`, `current: true` on a blank experience item is covered inside the shared `cvWithBlankEntries()` fixture. The GDPR clause has its own test.

## Additional Implementation

> Additional implementation not covered by the original documents.

- `docs/tasks-list.md`: a new task, **147. CV Builder health score should reflect how complete the CV is**, was added (status: todo). The task that was 147 ("Allow choosing style of rewriting bullets in cv-optimization feature") was renumbered to **148**.
