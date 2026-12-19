# Code Review: Task 147 (health score reflects CV completeness)

Reviewed commit: `2e74f63` (diff `HEAD~1..HEAD`)

Files reviewed:

- `apps/opticv-web/src/app/features/cv-builder/utils/cv-health/completeness.ts` (new)
- `apps/opticv-web/src/app/features/cv-builder/utils/cv-health/completeness.spec.ts` (new)
- `apps/opticv-web/src/app/features/cv-builder/utils/cv-health/cv-health.ts` (modified)
- `apps/opticv-web/src/app/features/cv-builder/utils/cv-health/cv-health.spec.ts` (modified)
- `apps/opticv-web/src/app/features/cv-builder/cv-builder.health.spec.ts` (modified)

Context files checked: `cv-health.fixtures.ts`, `is-cv-empty.ts`, `text-utils.ts`, `rules/skills.rules.ts`, `rules/summary.rules.ts`.

### Summary

- Overall result: **PASS**
- The change is small and does what the spec and plan describe. `completeness.ts` adds four pure section predicates and `completenessRatio()`, built from a readonly list of predicates as the plan says. `analyzeCv()` multiplies the penalty score by the ratio and keeps the `isCvEmpty` short-circuit. Rules, penalties, bands, report shape and UI are untouched. The tests cover every case the spec lists. Only minor non-critical notes below.
- Critical issues: **0**

### Conventions Violations

#### Critical (must fix before merge)

None.

#### Non-Critical (should fix)

1. `cv-builder.health.spec.ts`, test "scores a new CV with contact details only at a quarter" (around line 229): it checks the aria-label with `toContain('score 18 out of 100')`, while the test just above it checks the full label with `toBe(...)`. The two assertions are inconsistent in style. The spec acceptance quotes the full label ("Checks, score 18 out of 100, N issues"), so a full `toBe` would match the other test. This is minor.

### Specification Coverage

| Requirement | Status | Note |
| --- | --- | --- |
| Contact filled = name and email non-blank, email validity ignored | Covered | `completeness.ts:6-8`; tests for name-only, email-only, invalid email, other fields only, whitespace name |
| Summary filled = non-blank summary | Covered | `completeness.ts:10-12`; matches the `summary.missing` condition (`wordCount === 0`) |
| Experience filled = some entry with a non-blank title or non-blank bullet | Covered | `completeness.ts:14-20`; tests for title only, bullets without title, company/location/dates only, whitespace, multiple entries |
| Skills filled = at least one non-blank skill | Covered | `completeness.ts:22-24`; matches the `skills.missing` filter; duplicate skills counted as filled |
| Equal weighting, all-or-nothing, ratio = filled / 4 | Covered | `completeness.ts:26-36`; ratios 0, 0.25, 0.5, 0.75 and 1 tested |
| `score = Math.round(penaltyScore × ratio)`, band from `scoreBand(score)` | Covered | `cv-health.ts:73-75`; band line unchanged |
| Empty CV still 0 (task 146) | Covered | `isCvEmpty` short-circuit kept; existing empty / GDPR / blank-entry tests kept |
| Perfect CV still 100 | Covered | Existing test kept; `completenessRatio(perfectCv())` = 1 tested |
| Name only → 0; name + email → 17; name + email + phone → 18 | Covered | `cv-health.spec.ts` |
| 3 of 4 sections → `Math.round(penaltyScore × 0.75)`, at most 75 | Covered | `cv-health.spec.ts`, perfect CV without experience |
| Non-key sections ignored | Covered | `completeness.spec.ts`, "ignores non-key sections" |
| Builder: partly filled CV shows the adjusted score in the Checks tab aria-label | Covered | Edit mode (54) and new CV with contact only (18) |
| Issues, counts, bullet hints unchanged | Covered | Only the `score` line in `analyzeCv()` changed |
| No changes to rules, penalties, bands, `CvHealthReport`, UI, backend, shared types | Covered | None of those files are in the diff |
| `score.spec.ts`, `is-cv-empty.spec.ts` unchanged | Covered | Not in the diff |
| `nx test` / `lint` / `typecheck` / `build` pass | Not verified in this review | No implementation-done report exists yet; these commands were not run as part of this review |

### Plan Deviations

None. The files created and modified match the plan's file list. The `isCvEmpty` short-circuit is kept, no `KEY_SECTION_COUNT` constant is added, nothing new is exported from the barrel, and the builder tests use the planned edit-mode (54) and new-CV (18) scenarios.

### Null Safety Issues

None. `isBlank` handles `null` / `undefined` for `name`, `email`, `summary`, `title`, bullets and skills. `item.bullets ?? []` guards a missing bullets array. `cv.contact`, `cv.experience` and `cv.skills` are accessed directly, the same way `is-cv-empty.ts` and the existing rules access them, which matches the `CvStructuredData` typing.

### Code Smells

None of significance.

- `cv-builder.health.spec.ts`: the edit-mode expectation `54` is a hard-coded number that depends on the `storedCv` fixture and the current penalties. The plan accepted this, and it matches the style of the other builder tests. Note only.
- `cv-health.spec.ts`, "scores a CV without experience at three quarters": the expected value is computed with the same formula as the implementation (`Math.round(calculateScore(issues) * 0.75)`). The spec asks for exactly this, and the extra `<= 75` check keeps it useful. Note only.

### Recommendation

- **Merge as-is**. Optionally align the aria-label assertion style (non-critical item 1), and confirm `nx test`, `lint`, `typecheck` and `build` pass for `opticv-web` before merging.
