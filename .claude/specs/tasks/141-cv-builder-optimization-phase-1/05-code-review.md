# Code Review — Task 141: cv-builder-optimization-phase-1

Reviewed range: `330f98a..0be2772` (commits `b929954`, `ea30a5f`, `9ec907c`, `0be2772`). This covers all source files the task created or modified, not only the last commit.

Verification run during review: `npm exec -- nx run-many --targets=lint,test,typecheck --projects=opticv-web` passed. Vitest reported 87 files, 1805 passed and 10 skipped. `build` and the manual axe DevTools pass were not run as part of this review.

### Summary

- **Overall result: PASS WITH ISSUES**
- The implementation follows the spec and plan closely:
  - The analysis module is pure, with no Angular imports and `today` injected. It is split into focused files well under 1000 lines.
  - Every rule, the score cap, the bands, English detection, the page-count output, the tabs, click-to-focus and the inline hints are implemented and tested.
  - The plan's fix for the critical review finding is in place and covered by a test: the hidden Preview panel stays laid out.
- There are no critical convention violations. The remaining issues are minor:
  - One click-to-focus target is a disabled input.
  - Some colours are hard-coded hex values instead of tokens.
  - There is some pluralisation logic in templates.
  - There are a few small factual deviations from spec messages and conditions.

### Conventions Violations

#### Critical (must fix before merge)

None.

#### Non-Critical (should fix)

1. **[FIXED]** The issue now targets the "Current position" checkbox (`exp-current-{i}`); the spec in `dates.rules.spec.ts` asserts the new `fieldId`. Original finding: **Click-to-focus targets a disabled input.**
   - `utils/cv-health/rules/dates.rules.ts:52-63` gives `dates.current-with-end-date` the target `fieldId: exp-end-{i}`.
   - `components/experience-section/experience-section.html:66` disables that input with `[disabled]="item.current"`, which is exactly the state this rule fires in.
   - So `element.focus()` in `cv-builder.ts` `onIssueSelected` is a no-op, and the user cannot clear the end date without first unchecking "current".
   - The mapping matches the plan's table, but the result breaks the spec §7 intent ("scrolls to and focuses the related field").
2. **[FIXED]** The `.bullet-badge` hex colours were replaced with Tailwind utilities (`border-amber-300 bg-amber-50 text-amber-800`, about 7:1 contrast) in `experience-section.html`. Original finding: **Hard-coded colours instead of design tokens or Tailwind utilities.**
   - `components/experience-section/experience-section.css` `.bullet-badge` uses `#fcd34d`, `#fffbeb` and `#92400e`.
   - The plan (Step 3) says to style hints and badges with Tailwind utilities and AA-contrast colours. The rest of the file uses CSS variables.
3. **Logic in templates** (conventions §4, "keep templates simple"). Inline singular/plural ternaries appear in:
   - `components/cv-health-panel/cv-health-panel.html:46-48` (warning/warnings, tip/tips)
   - `cv-builder.html` summary hint (`summaryWordCount === 1 ? 'word' : 'words'`)
   - `components/experience-section/experience-section.html` bullet hint (`hint.wordCount === 1 ? 'word' : 'words'`)

   Computed labels or a small helper would keep these out of the markup. `checksTabAriaLabel` already does this correctly in the class.
4. **`!important` in `cv-builder.css`** (`.builder-preview-panel[hidden] { display: block !important; … }`).
   - It works, and the plan accepts the override.
   - A short comment explaining why `!important` is needed (to beat PrimeNG/UA `[hidden]`) would help, because the existing comment explains only the intent.
5. **The live region wraps the panel's heading.**
   - In `cv-health-panel.html:40-44`, `role="status" aria-live="polite"` contains the `<h2 id="cv-health-heading">`.
   - The `<section aria-labelledby="cv-health-heading">` therefore gets a label that changes on every report update ("Health score 72/100 · Good start").
   - It is not an AXE failure, but a static heading ("CV health") with the score in a status element beside it would be cleaner.
6. **Naming.**
   - In `cv-builder.ts`, `const EXPANDED_SECTIONS: Record<BuilderSectionId, boolean>` is used to seed `collapsedSections`, and its values are `false` (meaning "not collapsed").
   - A name such as `INITIAL_COLLAPSED_SECTIONS` would match its meaning.

### Specification Coverage

| Requirement | Status | Note |
| --- | --- | --- |
| §1 Analysis module: location, file split, pure `analyzeCv`, `today` passed in | Covered | `utils/cv-health/*`; no Angular imports; `today` is captured once in `cv-builder.ts:223` |
| §1 `CvHealthIssue` / `CvHealthReport` shapes | Covered | Adds `focusSection` and `band` (plan NC#5 and Step 1.1) |
| §1 Issues sorted by section, then severity | Covered | `cv-health.ts:33-39` (stable sort) |
| §2 Contact rules | Covered | Tested in `contact.rules.spec.ts` |
| §2 Summary rules incl. first-person (EN) | Covered | |
| §2 Experience rules (missing, title, company, no-bullets, bullet-count, repeated-verb, bullet.empty) | Covered | NC#3 skip is implemented (`experience.rules.ts:73-93`) |
| §2 Bullet rules (no-metric, too-short, too-long, weak-phrase, no-action-verb, ending-inconsistent) | Covered | Messages for too-short and too-long differ slightly from the spec (see Plan Deviations) |
| §2 `dates.end-before-start` | Partial | Experience items with `current === true` are skipped (`dates.rules.ts:38`). The spec condition has no such exclusion |
| §2 `dates.current-with-end-date` | Covered | Focuses the "Current position" checkbox (Non-Critical #1, fixed) |
| §2 `dates.not-reverse-chronological` | Covered | Evaluated over items with a parseable start; skipped when there are fewer than 2 |
| §2 `dates.gap` (incl. NC#4, overlaps ignored) | Covered | Tracks the latest end seen so far, so overlaps do not create false gaps |
| §2 Date parsing formats, plus present/current/now for end dates only | Covered | `date-parsing.ts`; tested |
| §2 Skills rules | Covered | |
| §2 `format.too-long`, `format.special-characters` (all text fields, one per field) | Covered | Includes certifications, projects, languages and other |
| §3 Score: penalties, per-rule cap of 15, clamp, round, bands | Covered | `score.ts`; tested at band edges |
| §3 Band colours meet AA | Covered | Text uses `text-red-700`, `text-amber-700` and `text-emerald-700`; the ring stroke is decorative |
| §4 English detection (20-word floor, exported 6% threshold, EN and PL tests) | Covered | |
| §4 Language note text | Covered | Exact text, in `cv-health-panel.html:56-59` |
| §5 Debounced `healthReport` (300 ms), `pageCount`, `today`; no effect on `hasUnsavedChanges` | Covered | Tested |
| §5 Preview / Checks tabs, Preview default, Checks label with score and accessible label | Covered | The visible label is "Checks score N/100" |
| §5 Page count correct while Checks is active | Covered | `[hidden]` override plus the `scrollHeight > 0` guard; tested |
| §5 `CvA4Preview.pageCountChange` | Covered | Not emitted for a `null` CV or zero height; tested |
| §6 Health panel: header ring, counts, groups in order, button vs. text, severity text alternatives, empty state, live region | Covered | |
| §7 Click-to-focus: expand the collapsed section, `afterNextRender`, scroll and focus, no-op when the element is missing | Covered | Implemented and tested; the disabled-target case is fixed (Non-Critical #1) |
| §7 Bullet ids `exp-{i}-bullet-{bi}` | Covered | |
| §8 Bullet hints with id and `aria-describedby`; no hint for an empty bullet; no live region | Covered | |
| §8 Summary hint `summary-text-hint` with `aria-describedby` | Covered | |
| Edge: loading, blocked and error states show no tabs | Covered | The tabs are only inside the form branch |
| Acceptance: lint, typecheck and test pass | Covered | Verified in this review; `build` not run |
| Acceptance: AXE passes with both tabs active | Not verified | Manual step; not checkable from code |

### Plan Deviations

1. The builder component tests are in a new file, `cv-builder.health.spec.ts`. The plan lists `cv-builder.spec.ts` as modified. This matches the task 140 pattern (`cv-builder.entry-limit.spec.ts`).
2. Files that are not in the plan's file list:
   - `utils/cv-health/rules/bullet-analysis.ts`
   - `utils/cv-health/rules/create-issue.ts`
   - `utils/cv-health/cv-health.fixtures.ts`

   These are reasonable extractions.
3. `docs/tasks-list.md` was modified. It is not listed in the plan.
4. **Bullet hint and badge styling** uses custom CSS classes (`.bullet-hint`, `.bullet-badge`) with hex colours, not the Tailwind utilities that plan Step 3 asks for.
5. **Tab switching** uses `(valueChange)="onSideTabChange($event)"`, which narrows to `'preview' | 'checks'`. The plan has `activeSideTab.set($event)`. The behaviour is equivalent.
6. **Bullet messages:**
   - `bullet.too-short` reads "This bullet is very short (under 8 words); add context or results."
   - `bullet.too-long` reads "This bullet is long (over 35 words); keep it to 1–2 lines."
   - The spec and plan give these messages without the parenthesised thresholds.
7. **`dates.end-before-start`** is suppressed for experience items marked `current` (`dates.rules.ts:38`). The plan does not mention this.
8. **`index.ts`** also exports `SUMMARY_MIN_WORDS` and `SUMMARY_MAX_WORDS`, for the summary hint. The plan's export list doesn't name them.

### Null Safety Issues

None.

- `item.bullets ?? []` and `item.technologies ?? []` are guarded.
- Optional strings go through `isBlank` / `?.trim()`.
- Top-level arrays are normalised with `?? []` when the CV is loaded (`cv-builder.ts:388-393`) before they reach `mergedCv`.
- `onIssueSelected` guards both a `null` `fieldId` and a missing element.

### Code Smells

1. **Duplicated badge and severity presentation maps.**
   - `BADGE_LABELS` (in `experience-section.ts`), `SEVERITY_LABELS` / `SEVERITY_ICONS` / `BAND_*` (in `cv-health-panel.ts`) and the panel's colour classes repeat the same red, amber and emerald palette decisions in separate places.
   - This is acceptable at the current size. Note it if more views consume the report.
2. **Long hand-written field list.**
   - `format.rules.ts` `collectTextFields` (about 165 lines) enumerates every field explicitly. This mirrors `field-ids.ts`, so adding a field to the builder requires changes in two places, plus the template.
   - It is correct today, but it is the most likely place to drift.
3. **Repeated `issues.filter(...)` count.** `cv-health.ts:78-80` filters the issues once per severity. This is negligible at this size and is noted only for completeness.

### Recommendation

- **Merge as-is** is acceptable: there are no critical issues, and lint, typecheck and tests pass.
- It is advisable to address Non-Critical #1 before merge. Either point `dates.current-with-end-date` at the "current" checkbox, or at `exp-start-{i}` / `exp-title-{i}`, so that clicking the issue lands on a focusable control.
