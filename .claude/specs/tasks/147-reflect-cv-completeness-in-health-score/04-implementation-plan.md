# Task 147: implementation plan (score reflects CV completeness)

Spec review result: PASS WITH ISSUES. The decisions below settle the open review findings.

## Decisions for the review findings
- Keep `isCvEmpty` in `analyzeCv()` as an explicit short-circuit. It is the minimal change, and `is-cv-empty.ts` and its spec stay as they are.
- No `KEY_SECTION_COUNT` constant. The ratio is derived from a readonly list of the four section predicates (filled count / list length).
- The builder test uses the existing `storedCv` (edit mode, 3 of 4 sections filled) and the new-CV flow with name + email + phone typed in.

## Steps
1. Create `utils/cv-health/completeness.ts`:
   - `isContactFilled(cv)`: `!isBlank(name) && !isBlank(email)`, with no email validation
   - `isSummaryFilled(cv)`: `!isBlank(cv.summary)`
   - `isExperienceFilled(cv)`: some entry has a non-blank `title`, or some non-blank bullet (`bullets ?? []`)
   - `isSkillsFilled(cv)`: some skill is non-blank
   - `completenessRatio(cv: CvStructuredData): number`, which counts the filled sections and divides by the list length
2. In `utils/cv-health/cv-health.ts`, change the score line to: empty → 0, otherwise `Math.round(calculateScore(issues) * completenessRatio(cv))`. `band` still comes from `scoreBand(score)`.
3. Leave `score.ts`, the constants, the rules, `index.ts` and the UI unchanged. Nothing new is exported from the barrel.

## Tests
4. New `utils/cv-health/completeness.spec.ts`:
   - each predicate, true and false
   - name without email, and an invalid email (filled)
   - experience entry with only a company (not filled), and bullets without a title (filled)
   - whitespace-only values, duplicate skills only (filled)
   - ratios 0, 0.25, 0.5, 0.75 and 1, using the `emptyCv()` / `perfectCv()` fixtures
5. `cv-health.spec.ts`:
   - change the name-only test from 51 to 0
   - add name + email → 17 and name + email + phone → 18 (both "needs-work")
   - add perfectCv with experience removed → `Math.round(calculateScore(issues) * 0.75)`, at most 75
   - keep the perfect = 100 and empty / GDPR / blank-entry = 0 tests
6. `cv-builder.health.spec.ts`:
   - edit mode (`setup('doc-id')`): the aria-label shows the completeness-adjusted score. I expect 54 (72 × 0.75) and will confirm it in the test run.
   - new CV: type name, email and phone with `updateContactField`, run the debounce, then expect "score 18".

## Verification
7. Run `nx test`, `nx lint`, `nx typecheck` and `nx build` for opticv-web.

## Planned files
- Created: `apps/opticv-web/src/app/features/cv-builder/utils/cv-health/completeness.ts`
- Created: `apps/opticv-web/src/app/features/cv-builder/utils/cv-health/completeness.spec.ts`
- Modified: `apps/opticv-web/src/app/features/cv-builder/utils/cv-health/cv-health.ts`
- Modified: `apps/opticv-web/src/app/features/cv-builder/utils/cv-health/cv-health.spec.ts`
- Modified: `apps/opticv-web/src/app/features/cv-builder/cv-builder.health.spec.ts`
