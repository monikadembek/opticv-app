# Task Specification

## Source

Azure DevOps Task: 146 — Bug: CV Builder shows health score 36/100 for new empty CV, it should show 0/100

## Goal

When the CV Builder form contains no user-entered content, the CV health score must be **0/100** instead of 36/100. Scoring for CVs with any content stays exactly as it is today.

## Context

- Frontend only (`opticv-web`), CV Builder feature: `apps/opticv-web/src/app/features/cv-builder/`.
- The health score is computed client-side by the pure function `analyzeCv()` in `utils/cv-health/cv-health.ts`, which runs all rule sets and passes the issues to `calculateScore()` in `utils/cv-health/score.ts`.
- `calculateScore()` is penalty-based: it starts at 100 and subtracts per-rule penalties (`SEVERITY_PENALTY`: critical 15, warning 5, tip 2; capped at `MAX_PENALTY_PER_RULE` = 15 per rule).
- **Root cause:** an empty CV triggers only these issues:

  | Rule | Severity | Penalty |
  | --- | --- | --- |
  | `contact.name-missing` | critical | 15 |
  | `contact.email-missing` | critical | 15 |
  | `experience.missing` | critical | 15 |
  | `contact.phone-missing` | warning | 5 |
  | `summary.missing` | warning | 5 |
  | `skills.missing` | warning | 5 |
  | `contact.location-missing` | tip | 2 |
  | `contact.linkedin-missing` | tip | 2 |
  | **Total** | | **64** |

  100 − 64 = **36**, which is the reported value.
- The score is shown in `components/cv-health-panel/cv-health-panel.html` (ring plus "Health score X/100 · band label") and in the Checks tab aria-label (`checksTabAriaLabel` in `cv-builder.ts`). Both read `healthReport().score`, so fixing `analyzeCv()` fixes every place the score is shown.
- `utils/cv-health/rules/format.rules.ts` already exports `collectTextFields(cv)`, which lists every user-editable text value in the CV (contact fields, summary, experience/education/certification/project/language fields, bullets, skills, other). It **does not** include `gdprClause`. It can be reused to detect an empty CV.

## Scope

### In scope

- Detect an "empty CV" inside the health analysis and force `score = 0` (and so `band = 'needs-work'`) for it.
- Unit tests covering the new behavior.

### Out of scope

- Any change to the penalty model, severities, constants or scores of non-empty CVs. (Decision: special-case only. Accepted side effect: the score jumps from 0 to the normal penalty-based value once the first field is filled.)
- Any change to the issues list, counts, bullet hints or Checks panel layout/empty-state UI.
- Backend, shared datatypes, DB.

## Behavior

1. User opens CV Builder for a new CV → all fields blank → Checks panel shows **0/100**, band **"Needs work"**, ring empty.
2. The issues list stays as it is today (add name, add email, add experience, …), so the user still sees what to fill in.
3. The user types any non-whitespace character into any text field (or adds a skill) → after the existing 300 ms health debounce, the score is calculated as it is today (e.g. 51/100 after entering only a name).
4. The user clears all content again → score goes back to 0/100.
5. The same rule applies to any CV loaded into the builder (new or existing). A CV is "empty" only when it has no content, whatever state the builder is in.

### Definition of "empty CV"

A CV is empty when **every user-entered text value is blank** (`null`, `undefined`, `''` or whitespace only) and there are no non-blank skills. In other words, every value returned by `collectTextFields(cv)` is blank.

- List entries that were added but left blank (e.g. an experience row with no text, an empty bullet, a blank language row) **still count as empty**.
- Ignored when deciding emptiness: `gdprClause` / the GDPR checkbox, the experience `current` checkbox, the selected template and the accent color.

## Edge Cases

- Whitespace-only input in any field → still empty → 0/100.
- One blank experience entry added → still empty → 0/100. (Today this would show different issues, e.g. `experience.title-missing` instead of `experience.missing`. The issues list keeps doing that; only the score is overridden.)
- GDPR clause checkbox ticked with no other content → still empty → 0/100.
- Only a non-contact field filled (e.g. `other`, a project name, a language) → not empty → normal score.
- `format.too-long` (page count > 2) cannot happen for an empty CV in practice. Even if it does, the score is still 0 because emptiness wins.
- `counts`, `issues`, `englishRulesApplied`, `summaryWordCount` and `bulletHints` are computed as today for an empty CV. Only `score` and `band` change.

## Data / API

- Endpoints: none.
- Models: no changes to `CvHealthReport` or other types.
- DB changes: none.
- Implementation location (suggested):
  - Add an `isCvEmpty(cv: CvStructuredData): boolean` helper in the `cv-health` utils. Reusing `collectTextFields` with `isBlank` keeps the field list in one place.
  - In `analyzeCv()`: `const score = isCvEmpty(cv) ? 0 : calculateScore(issues);`. `band` is still derived from `scoreBand(score)`.
  - `calculateScore()` stays unchanged, so its existing tests stay valid.

## Assumptions

- "Empty" means no user-entered text. Confirmed with the PO (clarification answers): special-case only, the issues list is kept, and blank added entries count as empty.
- `collectTextFields` covers all user-editable text fields of `CvStructuredData` except `gdprClause`, which matches the intended definition. If a new text field is added to the CV model later, it must be added there too (the format rule already relies on this).

## Acceptance (DEV)

- New CV in CV Builder shows **0/100** and "Needs work" in the Checks panel. The Checks tab aria-label reads "Checks, score 0 out of 100, N issues".
- Entering any content gives the same score as before this change, so non-empty CVs see no change.
- Unit tests added/updated:
  - `cv-health.spec.ts`: empty CV → `score` 0, `band` 'needs-work', issues unchanged. Whitespace-only fields / blank list entries / GDPR-only → score 0. A single filled field → score equals `calculateScore(issues)` (e.g. 51 for name only). The perfect CV still scores 100.
  - Tests for `isCvEmpty` if it is added as a separate exported helper.
- `npm exec nx test opticv-web`, `npm exec nx lint opticv-web`, `npm exec nx typecheck opticv-web` and `npm exec nx build opticv-web` pass.
- No breaking changes. No backend or shared-types changes.
