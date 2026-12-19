# Task Specification

## Source

Azure DevOps Task: 147 — CV Builder health score should reflect how complete the CV is

## Goal

Make the CV health score reflect how complete the CV is. The final score becomes the current penalty-based score multiplied by the share of the four key sections (contact, summary, experience, skills) that are filled:

```
score = round(penaltyScore × filledKeySections / 4)
```

A partly filled CV can no longer score "Good start" just because it has few problems. A complete CV with no issues still scores 100/100, and an empty CV still scores 0/100 (task 146).

## Context

- Frontend only (`opticv-web`), CV Builder feature: `apps/opticv-web/src/app/features/cv-builder/`.
- The score is computed client-side by the pure function `analyzeCv()` in `utils/cv-health/cv-health.ts`:
  - `calculateScore(issues)` in `utils/cv-health/score.ts` starts at 100 and subtracts per-rule penalties (`SEVERITY_PENALTY`: critical 15, warning 5, tip 2; capped at `MAX_PENALTY_PER_RULE` = 15 per rule) and returns a rounded integer from 0 to 100.
  - Task 146 added `isCvEmpty(cv)` (`utils/cv-health/is-cv-empty.ts`). `analyzeCv()` currently does `const score = isCvEmpty(cv) ? 0 : calculateScore(issues);`.
  - `band` is derived with `scoreBand(score)` (`NEEDS_WORK_MAX_SCORE` = 49, `GOOD_START_MAX_SCORE` = 79).
- **Problem:** a missing section costs only a single penalty: `summary.missing` −5 (warning), `skills.missing` −5 (warning), `experience.missing` −15 (critical). So a CV with only name, email and phone scores 100 − 29 = **71 ("Good start")**.
- The score is shown in `components/cv-health-panel/` (ring, "Health score X/100 · band label") and in the Checks tab aria-label (`checksTabAriaLabel` in `cv-builder.ts`). Both read `healthReport().score` / `band`, so changing `analyzeCv()` updates every place the score is shown. No UI changes are needed.

## Scope

### In scope

- A completeness calculation based on the four key sections, and applying it as a multiplier on the penalty-based score inside the health analysis.
- Updating and adding unit tests in `utils/cv-health` and in the CV Builder health tests (`cv-builder.health.spec.ts`).

### Out of scope

- Any change to the rules, issues, messages, severities, penalties, the per-rule cap or the issue sorting.
- Any change to `counts`, `englishRulesApplied`, `summaryWordCount` or `bulletHints` in `CvHealthReport`.
- Band thresholds: reviewed and **kept as they are** (Needs work ≤ 49, Good start ≤ 79, Strong ≥ 80).
- Checks panel / Checks tab UI, texts or layout.
- Other sections (education, certifications, projects, languages, other) are not part of the completeness measure.
- Backend, shared datatypes, DB.

## Behavior

### Definition of a "filled" key section

"Blank" means `null`, `undefined`, `''` or whitespace only. This is the existing `isBlank` helper in `utils/cv-health/text-utils.ts`.

| Section | Filled when |
| --- | --- |
| Contact | `contact.name` **and** `contact.email` are both non-blank. Email does not need to be valid: an invalid email still counts as filled, and `contact.email-invalid` keeps penalizing it. Phone, location, LinkedIn, website and position do not affect completeness. |
| Summary | `summary` is non-blank. This matches when `summary.missing` is **not** raised (word count > 0). |
| Experience | At least one experience entry has a non-blank `title` **or** at least one non-blank bullet. Company, location and dates alone do not make the section filled. |
| Skills | At least one non-blank skill. This matches when `skills.missing` is **not** raised. |

### Weighting

- All four sections have equal weight (¼ each), and each is either filled or not (no partial credit).
- Completeness ratio = number of filled key sections / 4, so 0, 0.25, 0.5, 0.75 or 1.

### Score calculation

1. Run all rules and compute the issues as today.
2. `penaltyScore = calculateScore(issues)` as today (integer 0–100).
3. `ratio = filledKeySections / 4`.
4. `score = Math.round(penaltyScore × ratio)`.
5. `band = scoreBand(score)` with the current thresholds.

An empty CV has ratio 0, so its score is 0 without any special case. The task-146 `isCvEmpty` guard may stay as an explicit short-circuit; the result is the same either way.

### Examples (current penalties)

| CV content | Penalty score | Filled sections | New score | Band |
| --- | --- | --- | --- | --- |
| Empty | 36 | 0/4 | **0** | Needs work |
| Name only | 51 | 0/4 (no email) | **0** | Needs work |
| Name + email | 66 | 1/4 | **17** (16.5 rounded) | Needs work |
| Name + email + phone (task example) | 71 | 1/4 | **18** (17.75 rounded) | Needs work |
| Perfect CV | 100 | 4/4 | **100** | Strong |
| All four sections filled, penalty score 85 | 85 | 4/4 | **85** | Strong |

What this means for users:

- With 1 key section filled the score is at most 25, and with 2 sections at most 50, so it is always (or almost always) "Needs work".
- With 3 key sections filled the score is at most 75, which is "Good start" at best.
- "Strong" (≥ 80) is reachable only when all four key sections are filled.

### User flow

1. The user opens a new CV → 0/100, "Needs work" (unchanged from task 146).
2. As the user fills in the key sections, the score goes up roughly in steps of a quarter of the penalty score. After the existing 300 ms debounce, the Checks panel and the Checks tab aria-label show the new value.
3. The issues list shows the same issues as today, so the user still sees what is missing (e.g. "Add a short professional summary").

## Edge Cases

- **Name filled but email empty (or the other way round):** contact is not filled. If no other key section is filled, the score is 0 even though the CV is not empty. This follows from the "name + email" definition.
- **Only non-key sections filled** (e.g. education, projects, languages, `other`): ratio 0 → score 0, "Needs work". The issues list still shows what to add.
- **Invalid email** (e.g. `jane@`): contact counts as filled. The `contact.email-invalid` warning still applies to the penalty score.
- **Experience entry with only a company, location or dates:** experience is not filled. The existing `experience.title-missing` / `experience.no-bullets` issues still apply, and `experience.missing` is not raised (unchanged).
- **Experience entry with bullets but no title:** experience is filled. `experience.title-missing` still applies.
- **Multiple experience entries where only one has a title or bullet:** experience is filled.
- **Whitespace-only summary, skills, title or bullets:** treated as blank, so the section is not filled.
- **Duplicate skills only** (e.g. `["Angular", "angular"]`): skills is filled. `skills.duplicate` keeps penalizing it.
- **`format.too-long` (page count > 2):** still a penalty in the penalty score. It does not affect completeness.
- **Rounding:** standard `Math.round` (x.5 rounds up), applied once to the final product. `calculateScore()` keeps its own rounding and clamping.
- **Monotonicity:** filling a key section raises the ratio by 0.25. Its own new issues (e.g. `summary.too-short` −2) usually cost less than the "missing" penalty they replace, so the score is expected to rise. The spec does not guarantee a strict increase for every possible edit, because the rules themselves are unchanged.

## Data / API

- Endpoints: none.
- Models: no changes to `CvHealthReport`, `CvHealthBand` or other public types. No completeness value is added to the report (not requested).
- DB changes: none.
- Implementation location (suggested, to be confirmed in the plan):
  - New pure helper in `utils/cv-health/`, e.g. `completeness.ts`, exporting `completenessRatio(cv: CvStructuredData): number`, possibly with small per-section predicates. It reuses `isBlank` / `wordCount` from `text-utils.ts`.
  - New constant in `cv-health.constants.ts` if needed, e.g. `KEY_SECTION_COUNT = 4`, or derive it from a list of the section predicates.
  - `analyzeCv()`: `score = Math.round(calculateScore(issues) * completenessRatio(cv))`, possibly with the `isCvEmpty` short-circuit kept.
  - `calculateScore()`, `scoreBand()` and the band constants stay unchanged, so the existing `score.spec.ts` tests stay valid.

## Assumptions

- Decisions confirmed with the PO (clarification answers):
  - Contact = name + email.
  - Experience = at least one entry with a title or a non-blank bullet.
  - Equal weighting, all-or-nothing per section.
  - Band thresholds unchanged.
- Summary filled = non-blank summary, and skills filled = at least one non-blank skill. These match the existing `summary.missing` / `skills.missing` rule conditions. Not asked explicitly because no other reading is reasonable.
- The final score is an integer, using `Math.round` on the product. This matches the task's "≈ 18" example.
- A CV with content but no filled key section scoring 0 is accepted. It follows from the multiplier described in the task.

## Acceptance (DEV)

- The task example (name + email + phone only) shows **18/100, "Needs work"** in the Checks panel. The Checks tab aria-label reads "Checks, score 18 out of 100, N issues".
- A new empty CV still shows 0/100 (task 146). The perfect CV still shows 100/100.
- The issues list, counts and bullet hints are identical to before this change for any CV.
- Unit tests:
  - New spec for the completeness helper covering each section's filled / not-filled conditions, including:
    - name without email
    - invalid email
    - an experience entry with only a company
    - an entry with bullets but no title
    - whitespace-only values
    - ratios 0, 0.25, 0.5, 0.75 and 1
  - `cv-health.spec.ts`:
    - Replace "scores a CV with only a name using the normal penalties" (51) with the new expectation (0).
    - Add: name + email → 17, name + email + phone → 18, a CV with 3 of 4 sections filled → `Math.round(penaltyScore × 0.75)` and at most 75.
    - Keep: perfect CV → 100, empty / GDPR-only / blank-entry CV → 0.
  - `cv-builder.health.spec.ts`: add a test that a partly filled CV in the builder (e.g. contact only) shows the completeness-adjusted score in the Checks tab aria-label. The existing empty-CV test (score 0) still passes.
  - `score.spec.ts` and `is-cv-empty.spec.ts` stay unchanged and pass.
- `npm exec nx test opticv-web`, `npm exec nx lint opticv-web`, `npm exec nx typecheck opticv-web` and `npm exec nx build opticv-web` pass.
- No breaking changes. No backend or shared-types changes.
