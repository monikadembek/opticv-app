# Implementation Done — Task 141: cv-builder-optimization-phase-1

## Inputs

- Specification: `02-spec.md`
- Specification review: `03-spec-review.md`, result **PASS WITH ISSUES** (precondition met)
- Implementation plan: `04-implementation-plan.md`
- Source range: `330f98a..HEAD`. These are the task commits `b929954`, `ea30a5f`, `9ec907c`, `0be2772` and `3d8fd81`.
  - `git diff HEAD~1 HEAD` lists only the last commit, a code-review fix-up. The whole task range was read so that this report covers every file the task changed.

## Summary

Phase 1 of the CV builder optimization (live, client-side CV health checks) was delivered in the frontend (`opticv-web`). No backend, API, database or shared-type changes were made.

- **Analysis module.** `features/cv-builder/utils/cv-health/` is a new pure TypeScript module. Its entry point is `analyzeCv(cv, { pageCount, today })`. It contains:
  - contact, summary, experience, bullet, date, skills and format rules
  - a date parser
  - English detection
  - the score calculation with a 15-point cap per rule and score bands
  - inline bullet hints
- **Checks tab.** The builder's right column is now a PrimeNG `p-tabs` with the tabs **Preview** (the default) and **Checks**. The Checks tab shows the score and an accessible label.
- **`CvHealthPanel` component.** A new component shows:
  - the score ring, band label and severity counts in a polite live region
  - the language note
  - issues grouped by section, with severity text alternatives
  - the empty state
- **Click-to-focus.** Clicking an issue expands its collapsed section card. After the next render it scrolls to the field and focuses it.
- **`CvA4Preview`.** It has a new `pageCountChange` output. The builder keeps the preview panel laid out while the Checks tab is active, so the page count can still be measured.
- **`ExperienceSection`.** Bullet inputs have stable ids (`exp-{i}-bullet-{bi}`). Inline hints show the word count and badges, linked with `aria-describedby`.
- **Summary field.** A word-count hint (`summary-text-hint`) is shown and linked with `aria-describedby`.
- **Tests.** Unit and component tests cover the rules, date parsing, language detection, score, `analyzeCv`, the panel, the experience section, the preview output, and the builder integration.

## Specification Coverage

| # | Requirement (spec section) | Status | Note |
|---|---|---|---|
| 1 | §1 Analysis module in `features/cv-builder/utils/cv-health/`, split into types / entry / rules / date-parsing / language-detection / word-lists | Implemented | Also contains `cv-health.constants.ts`, `field-ids.ts`, `text-utils.ts`, `score.ts`, `index.ts`, `rules/bullet-analysis.ts` and `rules/create-issue.ts` |
| 2 | §1 `analyzeCv` is pure, with no Angular dependencies, and receives `today` through the options | Implemented | `AnalyzeCvOptions = { pageCount, today }` |
| 3 | §1 `CvHealthIssue` shape (`ruleId`, `key`, `severity`, `section`, `fieldId`, `message`) | Implemented | Adds `focusSection` (plan NC#5) |
| 4 | §1 `CvHealthReport` shape (`score`, `issues`, `englishRulesApplied`, `counts`, `summaryWordCount`, `bulletHints`) | Implemented | Adds `band` (plan Step 1.1) |
| 5 | §1 Issues sorted by section order, then severity | Implemented | |
| 6 | §1 Empty and whitespace-only strings count as missing | Implemented | `isBlank` |
| 7 | §2 Contact rules (`name-missing`, `email-missing`, `email-invalid`, `phone-missing`, `location-missing`, `linkedin-missing`) | Implemented | |
| 8 | §2 Summary rules (`missing`, `too-short`, `too-long`, `first-person` (EN)) | Implemented | |
| 9 | §2 Experience rules (`missing`, `title-missing`, `company-missing`, `no-bullets`, `bullet-count`, `repeated-verb` (EN), `bullet.empty`) | Implemented | `bullet-count` is skipped when `no-bullets` fires (plan NC#3) |
| 10 | §2 Bullet rules (`no-metric`, `too-short`, `too-long`, `weak-phrase` (EN), `no-action-verb` (EN), `ending-inconsistent`) | Implemented | The `too-short` and `too-long` messages include the word thresholds (see Deviations) |
| 11 | §2 `dates.end-before-start` (experience and education) | Implemented | Not raised for experience items marked `current`; documented in spec §2 and in the plan's decisions table |
| 12 | §2 `dates.current-with-end-date` | Implemented | `fieldId` is `exp-current-{i}`, the "Current position" checkbox |
| 13 | §2 `dates.not-reverse-chronological` (raised once, at section level) | Implemented | Skipped when fewer than 2 parseable start dates exist |
| 14 | §2 `dates.gap` (more than 6 months, current/present = today, overlaps ignored) | Implemented | Skipped when the older role has no parseable end date (plan NC#4) |
| 15 | §2 Date parsing: `YYYY`, `YYYY-MM`, `YYYY/MM`, `MM/YYYY`, `MM.YYYY`, `MM-YYYY`, month names, present/current/now (end only); anything else → `null` | Implemented | |
| 16 | §2 Skills rules (`missing`, `too-few`, `too-many`, `duplicate`) | Implemented | |
| 17 | §2 `format.too-long` (`pageCount > 2`, skipped when `null`) | Implemented | |
| 18 | §2 `format.special-characters` (emoji and decorative symbols, one issue per field, all text fields) | Implemented | Covers contact, summary, experience, education, skills, certifications, projects, languages and other |
| 19 | §3 Score: penalties 15/5/2, cap of 15 per `ruleId`, clamp to 0–100, rounding | Implemented | |
| 20 | §3 Bands 0–49 / 50–79 / 80–100 with labels and colours; text meets AA | Implemented | Text uses `text-red-700`, `text-amber-700` and `text-emerald-700`; the ring stroke uses `--critical`, `--warning` and `--success` |
| 21 | §4 English detection: summary plus bullets, under 20 words → English, exported 6% threshold | Implemented | `ENGLISH_STOPWORD_RATIO_THRESHOLD = 0.06` |
| 22 | §4 Non-English: (EN) rules skipped, `englishRulesApplied = false`, info note shown | Implemented | The note text matches the spec |
| 23 | §5 `healthReport` computed over a 300 ms debounced `mergedCv`, plus `pageCount` and `today` | Implemented | |
| 24 | §5 Runs in create and edit mode; doesn't affect `hasUnsavedChanges` | Implemented | |
| 25 | §5 Right column uses `p-tabs` with "Preview" as the default and a "Checks" tab | Implemented | |
| 26 | §5 Checks label shows the score and has an accessible label ("Checks, score N out of 100, M issues") | Implemented | Visible text: "Checks" plus a pill reading "score N/100" |
| 27 | §5 Sticky behaviour stays on the tabs container | Implemented | `p-tabs` sits inside `.builder-preview` |
| 28 | §5 Page count stays correct while the Checks tab is active | Implemented | `.builder-preview-panel[hidden]` CSS override, plus the `scrollHeight > 0` guard |
| 29 | §5 `CvA4Preview.pageCountChange` output, emitted after a measure and not for a `null` CV; stored in `pageCount` | Implemented | |
| 30 | §6 `CvHealthPanel` with input `report` and output `issueSelected` | Implemented | |
| 31 | §6 Header: SVG score ring, score, band label, counts line | Implemented | |
| 32 | §6 Language note shown only when `englishRulesApplied` is false | Implemented | |
| 33 | §6 Issue groups in the order Contact → Format, empty groups hidden | Implemented | |
| 34 | §6 Severity icon with the text alternatives Critical / Warning / Tip | Implemented | Visually hidden text |
| 35 | §6 An issue with a `fieldId` is a `<button>`; one without is plain text | Implemented | |
| 36 | §6 Empty state "Looks great — no issues found." with a success icon | Implemented | |
| 37 | §6 Score and counts in an `aria-live="polite"` region | Implemented | `role="status"` |
| 38 | §7 Click-to-focus expands the collapsed section card via a per-section collapsed binding | Implemented | `collapsedSections` signal bound with `[collapsed]` / `(collapsedChange)` on all 9 cards |
| 39 | §7 `afterNextRender` → `scrollIntoView({ smooth, center })` → `focus({ preventScroll })`; no-op when the element is missing; browser only | Implemented | Uses the injected `DOCUMENT` |
| 40 | §7 Bullet inputs get `id="exp-{i}-bullet-{bi}"` | Implemented | |
| 41 | §7 Item-level issues target `exp-title-{i}`; section-level issues target the first field or `null` | Implemented | |
| 42 | §8 Hint under each non-empty bullet: word count plus badges (No metric, Weak opening, Too short, Too long) | Implemented | |
| 43 | §8 `ExperienceSection` optional `bulletHints` input, default empty | Implemented | |
| 44 | §8 Hint id `exp-{i}-bullet-{bi}-hint`, referenced by `aria-describedby` | Implemented | |
| 45 | §8 Summary hint "{n} words · recommended 40–90" with `aria-describedby="summary-text-hint"` | Implemented | |
| 46 | §8 Hints are not live regions; empty bullets show no hint | Implemented | |
| 47 | Edge: loading, blocked and load-error states show no tabs and no analysis | Implemented | The tabs are only in the form branch |
| 48 | Out of scope: no backend, API, DB or shared-type changes; `/cv-optimization` unchanged apart from the additive output | Implemented | |
| 49 | Acceptance: a spec per rule module, plus date parser, English detection, score and `analyzeCv` perfect-fixture tests | Implemented | 11 spec files in `utils/cv-health/` |
| 50 | Acceptance: `cv-health-panel` component tests | Implemented | |
| 51 | Acceptance: builder tests (default tab, Checks label, click-to-focus with expand, debounce, edit mode) | Implemented | In `cv-builder.health.spec.ts` |
| 52 | Acceptance: `experience-section.spec.ts` (bullet ids, hint text, `aria-describedby`) | Implemented | |
| 53 | Acceptance: `cv-a4-preview.spec.ts` (`pageCountChange` emitted after measure, not for a `null` CV) | Implemented | Also covers zero height |

### Acceptance verification status

These rows record whether a check was run. They are not implementation items.

| Check | Status | Source |
|---|---|---|
| `lint`, `typecheck`, `test` for `opticv-web` | Run, passed | `05-code-review.md`: 87 files, 1805 passed, 10 skipped. That run was against `0be2772`, before the `3d8fd81` fix-up |
| `build` | Not run | `05-code-review.md` |
| Manual AXE pass with both tabs active | Not run | `05-code-review.md` |

## Files

### Created

**Task documents** (`.claude/specs/tasks/141-cv-builder-optimization-phase-1/`)
- `00-raw-task.md`
- `02-spec.md`
- `03-spec-review.md`
- `04-implementation-plan.md`
- `05-code-review.md`

**Analysis module** (`apps/opticv-web/src/app/features/cv-builder/utils/cv-health/`)
- `index.ts`
- `cv-health.ts`, `cv-health.spec.ts`
- `cv-health.types.ts`
- `cv-health.constants.ts`
- `cv-health.fixtures.ts`
- `date-parsing.ts`, `date-parsing.spec.ts`
- `field-ids.ts`
- `language-detection.ts`, `language-detection.spec.ts`
- `score.ts`, `score.spec.ts`
- `text-utils.ts`
- `word-lists.ts`
- `rules/bullet-analysis.ts`
- `rules/create-issue.ts`
- `rules/contact.rules.ts`, `rules/contact.rules.spec.ts`
- `rules/summary.rules.ts`, `rules/summary.rules.spec.ts`
- `rules/experience.rules.ts`, `rules/experience.rules.spec.ts`
- `rules/dates.rules.ts`, `rules/dates.rules.spec.ts`
- `rules/skills.rules.ts`, `rules/skills.rules.spec.ts`
- `rules/format.rules.ts`, `rules/format.rules.spec.ts`

**Health panel** (`apps/opticv-web/src/app/features/cv-builder/components/cv-health-panel/`)
- `cv-health-panel.ts`
- `cv-health-panel.html`
- `cv-health-panel.css`
- `cv-health-panel.spec.ts`

**Builder tests**
- `apps/opticv-web/src/app/features/cv-builder/cv-builder.health.spec.ts`

### Modified

- `apps/opticv-web/src/app/features/cv-builder/cv-builder.ts`
- `apps/opticv-web/src/app/features/cv-builder/cv-builder.html`
- `apps/opticv-web/src/app/features/cv-builder/cv-builder.css`
- `apps/opticv-web/src/app/features/cv-builder/components/experience-section/experience-section.ts`
- `apps/opticv-web/src/app/features/cv-builder/components/experience-section/experience-section.html`
- `apps/opticv-web/src/app/features/cv-builder/components/experience-section/experience-section.css`
- `apps/opticv-web/src/app/features/cv-builder/components/experience-section/experience-section.spec.ts`
- `apps/opticv-web/src/app/features/cv-optimization/components/cv-a4-preview/cv-a4-preview.ts`
- `apps/opticv-web/src/app/features/cv-optimization/components/cv-a4-preview/cv-a4-preview.spec.ts`
- `docs/tasks-list.md`

## Components

| Component (from plan) | Status | Location |
|---|---|---|
| `CvHealthPanel` (new) | Exist | `features/cv-builder/components/cv-health-panel/cv-health-panel.ts` |
| `CvBuilder` (tabs, health report, click-to-focus) | Exist | `features/cv-builder/cv-builder.ts` |
| `ExperienceSection` (bullet ids, `bulletHints` input) | Exist | `features/cv-builder/components/experience-section/experience-section.ts` |
| `CvA4Preview` (`pageCountChange` output) | Exist | `features/cv-optimization/components/cv-a4-preview/cv-a4-preview.ts` |

## Stores

The plan defines no NgRx Signal stores for this task. The new state is held in local component signals in `CvBuilder`: `pageCount`, `healthReport`, `activeSideTab` and `collapsedSections`.

| Store (from plan) | Status |
|---|---|
| None | — |

## Deviations

These are measured against `04-implementation-plan.md`.

1. **Builder test file.** The builder component tests are in a new file, `cv-builder.health.spec.ts`. The plan lists `cv-builder.spec.ts` as modified; that file was not changed.
2. **Extra helper files.** These files are not in the plan's file list:
   - `utils/cv-health/rules/bullet-analysis.ts`: shared bullet predicates used by the rules and by `bulletHints`
   - `utils/cv-health/rules/create-issue.ts`: builds the issue `key`
   - `utils/cv-health/cv-health.fixtures.ts`: test fixtures
3. **Tab switching.** It goes through `(valueChange)="onSideTabChange($event)"`, which narrows the value to `'preview' | 'checks'` and falls back to `'preview'`. The plan has `(valueChange)="activeSideTab.set($event)"`.
4. **Bullet messages.** The messages include the thresholds:
   - `bullet.too-short`: "This bullet is very short (under 8 words); add context or results."
   - `bullet.too-long`: "This bullet is long (over 35 words); keep it to 1–2 lines."
5. **`index.ts` exports.** It also exports `SUMMARY_MIN_WORDS` and `SUMMARY_MAX_WORDS`, which the summary hint uses. `SUMMARY_HINT_ID` is exported through `field-ids.ts`.
6. **Checks tab label.** The visible text is "Checks" plus a pill reading "score N/100" (`aria-hidden`). The plan describes "Checks" plus a score pill without stating the pill text.
7. **Panel heading.** The heading reads "Health score N/100 · {band}" and sits inside the `role="status"` live region, together with the counts line.
8. **Bullet hint styling.**
   - The hint line uses the component CSS class `.bullet-hint` in `experience-section.css`.
   - The badges use Tailwind utilities: `rounded-full border border-amber-300 bg-amber-50 px-2 text-amber-800`. These replaced the earlier hex-coloured CSS in `3d8fd81`.
9. **Builder CSS.**
   - The tab-panels padding is set with a `.builder-side-panels` class (`padding: 16px 0 0`).
   - The summary hint uses a new `.field-hint` class.
   - A new `.checks-score` class styles the score pill.

## Additional Implementation

> Additional implementation not covered by the original documents.

- **`docs/tasks-list.md`:** a new entry for task 141 with the status "in progress".
- **Action-verb matching (`isActionVerb`):** it also accepts inflected forms of the first word. It strips a trailing `s` and tries the `-d`, `-ed` and `-y`→`-ied` variants against `ACTION_VERBS`.
- **Date parsing:** it accepts an optional trailing period after a month abbreviation (e.g. `Mar. 2021`) and the abbreviation `sept`.
- **`skills.duplicate`:** the message uses the first spelling of the skill as entered. Each duplicate is reported once.
- **`experienceFieldId`:** it accepts `'current'`, which returns `exp-current-{i}`, the target of `dates.current-with-end-date`.
- **Extra builder test cases:**
  - "keeps the preview mounted while the Checks tab is active"
  - "falls back to the preview tab for unknown values"
  - "includes the page count reported by the preview"
  - "ignores issues without a field"
