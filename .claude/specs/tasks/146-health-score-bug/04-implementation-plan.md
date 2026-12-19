# Implementation Plan — Task 146: Empty CV health score should be 0/100

## Preconditions

- Spec: `02-spec.md`
- Review: `03-spec-review.md` — **PASS WITH ISSUES**, so planning can proceed.
- Review Non-Critical Issue 1 is handled here: emptiness is checked **per item**, not on comma-joined strings.

## Overview

Add a pure helper, `isCvEmpty(cv)`, to the `cv-health` utils. Use it in `analyzeCv()` to force `score = 0` for an empty CV. The band is still derived from `scoreBand(score)`, so an empty CV gets `'needs-work'`. Nothing else in the report changes. The change is frontend only, with no UI, backend or shared-types changes.

## Files

| Action | Path |
| --- | --- |
| Create | `apps/opticv-web/src/app/features/cv-builder/utils/cv-health/is-cv-empty.ts` |
| Create | `apps/opticv-web/src/app/features/cv-builder/utils/cv-health/is-cv-empty.spec.ts` |
| Modify | `apps/opticv-web/src/app/features/cv-builder/utils/cv-health/cv-health.ts` |
| Modify | `apps/opticv-web/src/app/features/cv-builder/utils/cv-health/cv-health.spec.ts` |
| Modify | `apps/opticv-web/src/app/features/cv-builder/cv-builder.health.spec.ts` |

## Steps

### 1. Create `is-cv-empty.ts`

- Export `isCvEmpty(cv: CvStructuredData): boolean`.
- It returns `true` only when every user-entered text value is blank according to the existing `isBlank()` from `./text-utils`. Every field must be treated as nullable.
- Values to check, **each item separately**:
  - `contact`: name, position, email, phone, location, linkedin, website
  - `summary`, `other`
  - `experience[]`: title, company, location, startDate, endDate, every entry of `bullets` (default to `[]` when nullish, as existing rules do)
  - `education[]`: degree, institution, field, location, startDate, endDate
  - `skills[]`: every entry
  - `certifications[]`: name, issuer, date
  - `projects[]`: name, description, url, every entry of `technologies` (default to `[]` when nullish)
  - `languages[]`: language, proficiency
- Ignore `gdprClause`, `experience[].current`, the template and the accent color.
- Do not reuse `collectTextFields`. It joins arrays with `', '`, so blank entries would read as content (review finding 1).
- Illustrative signature: `export function isCvEmpty(cv: CvStructuredData): boolean`

### 2. Modify `cv-health.ts`

- Import `isCvEmpty` from `./is-cv-empty`.
- In `analyzeCv()`, compute `score` as `0` when `isCvEmpty(cv)` and as `calculateScore(issues)` otherwise.
- Leave `band`, `issues`, `counts`, `englishRulesApplied`, `summaryWordCount` and `bulletHints` unchanged.
- Do not change `score.ts`, `cv-health.constants.ts`, `index.ts` or any rule files.

### 3. Create `is-cv-empty.spec.ts`

- `emptyCv()` from the fixtures → `true`.
- Whitespace-only values in contact, summary and other → `true`.
- Blank added entries count as empty → `true`: an experience item with all-null fields and bullets `['', '  ']`, a blank education item, a certification with `name: ''`, a project with `name: ''` and `technologies: ['', ' ']`, a language with `language: ''`, and skills `['', ' ']`.
- `gdprClause` set and `current: true` on a blank experience item → `true`.
- Each of these alone makes it `false`: contact name, summary, other, one bullet, one skill, project technology, language.
- `perfectCv()` → `false`.

### 4. Update `cv-health.spec.ts`

- Extend "reports critical issues for an empty CV" with `expect(report.score).toBe(0)`. The existing issues and band assertions stay as they are.
- Add: an empty CV with only `gdprClause` set and a blank experience entry → score `0`, band `'needs-work'`.
- Add: an empty CV with only `contact.name` set → score `51`, the same as before the change.
- The existing perfect-CV test (score 100) stays unchanged.

### 5. Update `cv-builder.health.spec.ts`

- In the existing `side tabs` describe, add a test: a freshly created builder with no data has the Checks tab aria-label `Checks, score 0 out of 100, N issues`, with N taken from `healthReport().issues.length`. Follow the setup pattern of the existing "labels the Checks tab with the score and issue count" test.

### 6. Verify

- `npm exec nx test opticv-web`
- `npm exec nx lint opticv-web`
- `npm exec nx typecheck opticv-web`
- `npm exec nx build opticv-web`
- Manual: open CV Builder for a new CV. It shows 0/100 · Needs work. Typing a name shows 51/100, and clearing it shows 0/100 again.

## Done Criteria

- An empty CV scores 0 with band `needs-work`. Non-empty CVs score exactly as before.
- All new and updated tests pass, and lint, typecheck and build pass.
- No changes outside the five files listed above.
