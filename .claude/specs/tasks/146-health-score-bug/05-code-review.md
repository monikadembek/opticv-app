# Code Review — Task 146: Empty CV health score should be 0/100

Reviewed commit: `a148e5b` (diff `HEAD~1..HEAD`)

Files reviewed:

- `apps/opticv-web/src/app/features/cv-builder/utils/cv-health/is-cv-empty.ts` (new)
- `apps/opticv-web/src/app/features/cv-builder/utils/cv-health/is-cv-empty.spec.ts` (new)
- `apps/opticv-web/src/app/features/cv-builder/utils/cv-health/cv-health.ts`
- `apps/opticv-web/src/app/features/cv-builder/utils/cv-health/cv-health.spec.ts`
- `apps/opticv-web/src/app/features/cv-builder/cv-builder.health.spec.ts`
- `docs/tasks-list.md`

Verification run during review: `npm exec nx test opticv-web` restricted to `cv-health/**` and `cv-builder.health.spec.ts`. 12 files and 124 tests passed. Lint, typecheck and build were not re-run as part of this review.

### Summary

- Overall result: **PASS WITH ISSUES**
- The fix is minimal and correct. `analyzeCv()` forces `score = 0` only when `isCvEmpty(cv)` is true, so `band` becomes `'needs-work'` through the existing `scoreBand()`, and nothing else in the report changes. `isCvEmpty` checks each value separately, which handles review finding 1 (blank array entries joined into `", "`). The new and updated tests cover the main cases and pass. The issues found are non-critical: a field list that now has to be kept in sync in two places, a small gap in test coverage, and an unrelated docs change in the same commit.

### Conventions Violations

#### Critical (must fix before merge)

None.

#### Non-Critical (should fix)

1. `is-cv-empty.ts:21` and `is-cv-empty.ts:39`: `item.bullets ?? []` and `item.technologies ?? []` guard against nullish values, but `CvExperienceItem.bullets` and `CvProject.technologies` are typed as non-nullable `string[]` (`packages/shared/datatypes/src/lib/datatypes.ts:22`, `:43`). The plan asks for this explicitly and existing rules and templates do the same, so it is consistent with the codebase. Under strict typing, though, it is a defensive check against a type the compiler says cannot occur. No change is required. This is noted only for awareness.
2. `is-cv-empty.ts:4`: the local alias `type TextValue = string | null | undefined;` is the same as `isBlank`'s parameter type in `text-utils.ts:1`. It is acceptable, but `Parameters<typeof isBlank>[0]` or a shared type would remove the duplicate.

### Specification Coverage

| Requirement | Status | Note |
| --- | --- | --- |
| Empty CV → `score` 0 | Covered | `cv-health.ts:72`; tested in `cv-health.spec.ts:37` |
| Empty CV → band `'needs-work'` | Covered | Derived via `scoreBand(score)`; asserted in `cv-health.spec.ts:38` and `:50` |
| Issues list, counts, `englishRulesApplied`, `summaryWordCount`, `bulletHints` unchanged for empty CV | Covered | Only the `score` expression changed; existing assertions kept in `cv-health.spec.ts:32-40` |
| Non-empty CV scores unchanged | Covered | `calculateScore()` is untouched; "name only → 51" test at `cv-health.spec.ts:53-56`; the perfect-CV test (100) is kept |
| Emptiness = every user-entered text value blank (null/undefined/''/whitespace) | Covered | `is-cv-empty.ts:46-48` uses `isBlank` |
| Blank added list entries count as empty | Covered | `is-cv-empty.spec.ts:5-34`, `:48-50` |
| `gdprClause`, `current`, template, accent color ignored | Covered | Not read in `textValues()`; GDPR and `current: true` tested in `is-cv-empty.spec.ts:10`, `:52-56`; template and accent color are not part of `CvStructuredData` |
| Field set matches `collectTextFields` (minus `gdprClause`) | Covered | Contact (7), summary, other, experience (5 + bullets), education (6), skills, certifications (3), projects (3 + technologies), languages (2) |
| Only a non-contact field filled → normal score | Covered | `is-cv-empty.spec.ts:58-71` (other, bullet, skill, project technology, language) |
| Clearing all content → back to 0 | Covered | Follows from the pure `analyzeCv()`; there is no explicit component-level test (none was required) |
| Checks tab aria-label "Checks, score 0 out of 100, N issues" for a new CV | Covered | `cv-builder.health.spec.ts:172-178` |
| `cv-health.spec.ts`: whitespace-only fields → score 0 | Partial | Whitespace-only is tested only at the `isCvEmpty` level (`is-cv-empty.spec.ts:40-46`), not through `analyzeCv()` as the spec's acceptance list says. Blank list entries are also tested only at helper level, except a single blank experience entry (`cv-health.spec.ts:43-50`). |
| `isCvEmpty` tests | Covered | `is-cv-empty.spec.ts` |
| No backend / shared-types / model changes | Covered | None changed |

### Plan Deviations

1. **`docs/tasks-list.md` was modified.** The plan's Done Criteria say "No changes outside the five files listed above". The commit adds a new task 147 ("CV Builder health score should reflect how complete the CV is") and renumbers the former 147 to 148. This is a docs-only backlog change with no effect on code, but it is outside the plan. Renumbering an existing task can also break external references (for example a branch, ADO item or spec folder named `147-…`).
2. Spec artifacts (`00-raw-task.md`, `02-spec.md`, `03-spec-review.md`, `04-implementation-plan.md`) are in the same commit. This is expected workflow output, not a deviation.

No other deviations. The implementation follows plan steps 1–5 as written, including not reusing `collectTextFields`, which the plan replaced on purpose.

### Null Safety Issues

None. Every text value goes through `isBlank`, which handles `null`/`undefined`. Array fields are non-nullable by type, and `bullets`/`technologies` are guarded anyway. `cv.contact` is non-nullable in `CvStructuredData`.

### Code Smells

1. **Duplicated field inventory.** `is-cv-empty.ts:6-44` lists the user-editable text fields again, alongside `collectTextFields()` in `rules/format.rules.ts:29`. The plan chose this on purpose (per-item emptiness vs. joined strings). Still, a new text field added to `CvStructuredData` now has to be added in two places, and the spec's Assumptions section only mentions `collectTextFields`. Adding a short comment in `is-cv-empty.ts` that points to `collectTextFields` (or the reverse) would lower the risk of the two lists drifting apart.
2. `cv-builder.health.spec.ts:172-178` mostly overlaps the test just above it (`:164-170`). Both run against the same empty-builder setup; the new one only pins the score to the literal `0`. This is acceptable as a regression guard and does no harm.

No magic values. The literal `0` in `cv-health.ts:72` is self-explanatory in context.

### Recommendation

- **Merge as-is.** No critical issues. The non-critical items are optional: a comment linking the two field lists, `analyzeCv`-level whitespace and blank-entry tests if strict spec parity is wanted, and confirming the `tasks-list.md` renumbering is intended.
