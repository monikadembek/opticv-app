# Implementation Plan — Task 141: cv-builder-optimization-phase-1

## Inputs

- Spec: `02-spec.md`
- Review: `03-spec-review.md`, result **PASS WITH ISSUES**. It found one critical issue (the page count while the Checks tab is active) and several non-critical gaps.
- The spec itself is unchanged. This plan settles the review findings through implementation decisions (see "Decisions resolving review findings"). None of them adds a new requirement. Each one picks between readings the spec allows, or fills in mechanics the spec leaves open.
- Frontend only: no backend, shared-type, DB or API changes.

## Decisions resolving review findings

| Review finding | Decision in this plan |
|---|---|
| **Critical: the page count is measured while the Checks tab is hidden.** PrimeNG `p-tabpanel` sets `[hidden]` (`display:none`) on inactive panels, and non-lazy panels still render their content. | (1) The Preview `p-tabpanel` gets a class (`builder-preview-panel`). The builder CSS overrides `[hidden]` for that class only: `display:block; visibility:hidden; height:0; overflow:hidden; padding:0`. The preview stays mounted and laid out, so the hidden measuring container keeps its real height. `visibility:hidden` keeps it away from screen readers and pointer events. (2) As a safeguard, `CvA4Preview` emits `pageCountChange` only when the measured `scrollHeight > 0`. The existing `pages` logic is unchanged. Both tabs use the default `lazy=false`. |
| NC#1: the plan's "summary buzzword list" rule is not in the spec | Not implemented. The spec is the source of truth and doesn't define the rule. |
| NC#2: overlapping roles | Not flagged, per the `dates.gap` row ("overlaps are ignored"). |
| NC#3: `no-bullets` and `bullet-count` both fire on an item with no bullets | `experience.bullet-count` is skipped for an item when `experience.no-bullets` fired for it. |
| NC#4: `dates.gap` with a missing end date | The gap between two roles is skipped when the older role is not `current` and its `endDate` is empty or can't be parsed. This follows the spec's general "skip when a needed value is null" rule. |
| NC#5: focus mapping for fields outside the health sections | `CvHealthIssue` gets a `focusSection: BuilderSectionId \| null` field (in addition to `section`, which is the display group). `BuilderSectionId` = `'contact' \| 'summary' \| 'experience' \| 'education' \| 'skills' \| 'certifications' \| 'projects' \| 'languages' \| 'other'`, matching the builder's `sectionId` values. Every field id used by the rules is listed in Step 1.3. |
| NC#6 / unclear §1: the `today` source and the options type | `analyzeCv(cv, options: AnalyzeCvOptions)` with `AnalyzeCvOptions = { pageCount: number \| null; today: YearMonth }`. The builder captures `today` once in a field initializer with `toYearMonth(new Date())` (a pure helper in `date-parsing.ts`). There is no DI token. |
| NC#7: score ring reuse | `OptimSidebar` is not refactored (minimal footprint). The panel has its own small SVG ring using the same geometry (r=22, rotate −90°). The dash and circumference maths is a pure helper in `score.ts`. |
| NC#8: badges on non-English CVs | `bulletHints` never contains `'weak-opening'` when `englishRulesApplied` is false. |
| NC#9: mobile behaviour | No mobile-specific behaviour. Selecting an issue scrolls the field into view, and the tabs stay where they are in the single-column layout. |
| NC#10: live region | The live region lives inside the Checks panel, so it is announced only while the Checks tab is active. This is accepted. The tab label carries the score for when the tab is inactive. |
| NC#11: verifying AXE | Component tests assert the ARIA attributes: tab roles from PrimeNG, panel labels, `aria-describedby` on bullets and the summary, and the text alternatives for severity icons. A manual axe DevTools pass on `/cv-builder` with each tab active is part of verification. |
| Unclear `bullet.weak-phrase` "contains" | The phrase matches case-insensitively on word boundaries, anywhere in the bullet. |
| Unclear `bullet.no-metric` | Only digits count. Spelled-out numbers are not detected. This is accepted. |
| Unclear band text colour (`--warning` fails AA) | The ring stroke uses `--critical`, `--warning` and `--success`. It is decorative, because the score number is shown as text. The band label text uses Tailwind `text-red-700`, `text-amber-700` and `text-emerald-700`, which all meet 4.5:1 on white. |
| `dates.end-before-start` on a current role | Skipped for experience items with `current === true`. The stored `endDate` is not rendered (the preview and export show "– Present"), the end-date input is disabled while the role is current, and `dates.current-with-end-date` already flags the leftover value. Raising both would double-count one cause. Covered by a test in `dates.rules.spec.ts`. |
| Unclear: brief empty-CV report in edit mode | Accepted. The analysis is only visible after loading has finished, and the debounced value catches up 300 ms after the load. |

---

## Step 1 — Analysis module (pure TypeScript)

Folder: `apps/opticv-web/src/app/features/cv-builder/utils/cv-health/`. No Angular imports. Each file stays well under 1000 lines.

### 1.1 `cv-health.types.ts`

- [ ] `CvHealthSeverity = 'critical' | 'warning' | 'tip'`.
- [ ] `CvHealthSection = 'contact' | 'summary' | 'experience' | 'education' | 'skills' | 'format'` (the display groups).
- [ ] `BuilderSectionId` (see the decisions above).
- [ ] `CvHealthIssue { ruleId: string; key: string; severity; section: CvHealthSection; focusSection: BuilderSectionId | null; fieldId: string | null; message: string }`.
- [ ] `BulletBadge = 'no-metric' | 'weak-opening' | 'too-short' | 'too-long'`; `BulletHint { wordCount: number; badges: BulletBadge[] }`.
- [ ] `CvHealthReport { score: number; band: 'needs-work' | 'good-start' | 'strong'; issues: CvHealthIssue[]; counts: Record<CvHealthSeverity, number>; englishRulesApplied: boolean; summaryWordCount: number; bulletHints: Record<string, BulletHint> }`.
- [ ] `YearMonth { year: number; month: number }`; `AnalyzeCvOptions { pageCount: number | null; today: YearMonth }`.
- [ ] `RuleContext { cv: CvStructuredData; options: AnalyzeCvOptions; english: boolean }`. Every rule module exports `(ctx: RuleContext) => CvHealthIssue[]`.

### 1.2 `cv-health.constants.ts`

- [ ] Every threshold from the spec as named exports:
  - summary: 40 / 90 words
  - bullets: 8 / 35 words; 3–6 for the first two roles, up to 4 for older roles
  - skills: 6 / 25
  - gap: 6 months
  - pages: max 2
  - language detection: 20 words, `ENGLISH_STOPWORD_RATIO_THRESHOLD = 0.06`
  - penalties: critical 15, warning 5, tip 2, cap per rule 15
  - bands: 0–49, 50–79, 80–100
- [ ] `SECTION_ORDER` (contact, summary, experience, education, skills, format) and `SEVERITY_ORDER` (critical, warning, tip).

### 1.3 `field-ids.ts`

Pure id builders. Each returns the DOM id **already used in the templates**, except the new bullet id:

- [ ] Contact: `contact-name|position|email|phone|location|linkedin|website`.
- [ ] Summary: `summary-text`.
- [ ] Skills: `skills-text`.
- [ ] Other: `other-text`.
- [ ] Experience: `exp-title|company|location|start|end-{i}`; bullet `exp-{i}-bullet-{bi}` (**new**); bullet hint `exp-{i}-bullet-{bi}-hint` (**new**).
- [ ] Education: `edu-degree|institution|field|location|start|end-{i}`.
- [ ] Certifications: `cert-name|issuer|date-{i}`.
- [ ] Projects: `project-name|url|tech|description-{i}`.
- [ ] Languages: `lang-name|proficiency-{i}`.

### 1.4 `text-utils.ts`

- [ ] `isBlank(value: string | null | undefined)`, `wordCount(text)`, `words(text)`, `hasDigit(text)`, `firstWord(text)` (lower-cased, with punctuation stripped).

### 1.5 `word-lists.ts`

- [ ] `ACTION_VERBS`: a `ReadonlySet<string>` of about 150 lower-case English resume verbs.
- [ ] `WEAK_PHRASES`: a readonly array of about 15 phrases ("responsible for", "worked on", "helped with", "duties included", "involved in", "tasked with", …).
- [ ] `ENGLISH_STOPWORDS`: a `ReadonlySet<string>`.
- [ ] `DECORATIVE_SYMBOLS`: a regex covering emoji (`\p{Extended_Pictographic}`, with the `u` flag) and the decorative symbols listed in the spec.

### 1.6 `date-parsing.ts`

- [ ] `parseCvDate(value: string | null, kind: 'start' | 'end', today: YearMonth): YearMonth | null`. It handles every format in spec §2, Dates. `present`, `current` and `now` map to `today` for `kind === 'end'` only, and return `null` for start dates.
- [ ] `toYearMonth(date: Date): YearMonth`, `monthsBetween(a, b)`, `compareYearMonth(a, b)`.

### 1.7 `language-detection.ts`

- [ ] `isLikelyEnglish(text: string): boolean`, as in spec §4.
- [ ] `collectWritingText(cv)`: the summary and all bullets, joined.

### 1.8 Rule modules: `rules/contact.rules.ts`, `summary.rules.ts`, `experience.rules.ts`, `dates.rules.ts`, `skills.rules.ts`, `format.rules.ts`

- [ ] Implement every rule row in spec §2 with the exact `ruleId`, severity and message pattern.
  - `key` = `${ruleId}:${path}`, where `path` is e.g. `experience[1].bullets[2]` or `cv` for CV-level issues.
  - (EN) rules return `[]` when `ctx.english` is false.
- [ ] `focusSection` and `fieldId` mapping:

  | Rules | `focusSection` | `fieldId` |
  |---|---|---|
  | contact rules | `contact` | the matching contact field id |
  | summary rules | `summary` | `summary-text` |
  | `experience.missing` | `experience` | `null` (there is no field to focus) |
  | item-level experience rules (`title-missing`, `company-missing`, `no-bullets`, `bullet-count`, `repeated-verb`) | `experience` | `exp-title-{i}`, or `exp-company-{i}` for `company-missing` |
  | bullet rules | `experience` | `exp-{i}-bullet-{bi}` |
  | `bullet.ending-inconsistent` | `null` | `null` |
  | `dates.end-before-start` | experience or education | `exp-end-{i}` / `edu-end-{i}` |
  | `dates.current-with-end-date` | `experience` | `exp-current-{i}` (the end-date input is disabled while the role is current) |
  | `dates.gap` | `experience` | `exp-start-{newer}` |
  | `dates.not-reverse-chronological` | `experience` | `exp-start-0` |
  | skills rules | `skills` | `skills-text` |
  | `format.too-long` | `null` | `null` |
  | `format.special-characters` | the owning card | the field's id from Step 1.3; one issue per field (the check covers every text field, including dates, certifications, projects, languages and other) |

- [ ] `experience.bullet-count` is skipped when `no-bullets` fired for that item (decision NC#3).
- [ ] `dates.gap` skip logic follows decision NC#4. Order and gap checks are skipped when fewer than 2 experience items have a parseable start date.
- [ ] `dates.end-before-start` also runs for education (spec Assumptions).
- [ ] The `section` group for date rules is `experience` or `education`, matching the item. `format.*` uses `format`.

### 1.9 `score.ts`

- [ ] `calculateScore(issues): number`: sums penalties per `ruleId`, caps each rule at 15, then clamps to 0–100 and rounds.
- [ ] `scoreBand(score)`.
- [ ] `ringCircumference(radius)` and `ringDash(score, radius)`, used by the panel.

### 1.10 `cv-health.ts`

- [ ] `analyzeCv(cv, options): CvHealthReport`:
  1. Decide `english` with `isLikelyEnglish(collectWritingText(cv))`.
  2. Run every rule module.
  3. Sort issues by `SECTION_ORDER`, then `SEVERITY_ORDER`, then path order (stable).
  4. Compute `counts`, `score`, `band` and `summaryWordCount`.
  5. Build `bulletHints` for each **non-empty** bullet, keyed by its bullet field id. `no-metric` and `too-short` / `too-long` come from the same predicates as the rules. `weak-opening` is added only when `english` is true and the weak-phrase rule matched.
- [ ] Export the public API from `index.ts` (types, `analyzeCv`, `toYearMonth`, `ringDash`, `ringCircumference`, field-id helpers).

---

## Step 2 — `CvA4Preview`: page count output

**File:** `apps/opticv-web/src/app/features/cv-optimization/components/cv-a4-preview/cv-a4-preview.ts`

- [ ] Add `readonly pageCountChange = output<number>()`.
- [ ] In `doMeasure()`, inside the existing `cv !== null` branch, after `pages.set(...)`: emit `count` only when `scrollHeight > 0`. Nothing else changes, and `/cv-optimization` doesn't bind the output.

---

## Step 3 — `ExperienceSection`: bullet ids and hints

**Files:** `features/cv-builder/components/experience-section/experience-section.ts|html|css`

- [ ] Add `readonly bulletHints = input<Record<string, BulletHint>>({})`.
- [ ] Bullet `<input>`: add `[id]="'exp-' + i + '-bullet-' + bi"` (or the id helper exposed as a component method) and `[attr.aria-describedby]` pointing to the hint id when a hint exists, otherwise `null`. Keep the existing `aria-label`.
- [ ] Below each bullet row, when a hint exists for that bullet id, show a small muted line with id `exp-{i}-bullet-{bi}-hint`. It contains "{n} words" and one small badge per entry in `badges`, labelled "No metric", "Weak opening", "Too short" and "Too long". Use a `computed` or helper for the label map, not template logic. Style it with Tailwind utilities, for example `text-xs text-(--text-muted)`, and badges as rounded pills with AA-contrast text.
- [ ] The hint line has no `aria-live`.

---

## Step 4 — New component `CvHealthPanel`

**Files:** `features/cv-builder/components/cv-health-panel/cv-health-panel.ts|html|css` (external template; the component is not small).

- [ ] `OnPush`; `report = input.required<CvHealthReport>()`; `issueSelected = output<CvHealthIssue>()`.
- [ ] Computed values:
  - `groups`: `{ section, label, issues }[]` in `SECTION_ORDER`, with empty groups dropped. Labels: Contact, Summary, Experience, Education, Skills, Format.
  - `ringDash` and `ringCircumference` (r=22).
  - `bandLabel`: "Needs work", "Good start" or "Strong".
  - `bandClass`: the Tailwind text colour from the decisions above.
  - `strokeVar`: `var(--critical|--warning|--success)`.
- [ ] Header:
  - A 56×56 SVG ring (`aria-hidden="true"`) with the score number in the middle.
  - A visible "Health score {score}/100", and the band label beside it.
  - The counts line "{critical} critical · {warning} warnings · {tip} tips".
  - The score and counts are wrapped in `role="status" aria-live="polite"`.
- [ ] Language note (only when `!report().englishRulesApplied`): an info box with `pi pi-info-circle` and the exact spec text.
- [ ] Groups: each group has an `<h3>` heading followed by a `<ul>`.
  - The list is tracked by `issue.key`.
  - Each item shows a severity icon (`aria-hidden`) and a visually hidden severity word ("Critical: ", "Warning: ", "Tip: ") before the message.
  - When `issue.fieldId` is set, the item content is a `<button type="button">` that emits `issueSelected`, with a visible focus style. Otherwise it is plain text.
- [ ] Empty state (`issues.length === 0`): a success icon and "Looks great — no issues found."

---

## Step 5 — Builder integration

**Files:** `features/cv-builder/cv-builder.ts|html|css`

### 5.1 Component class

- [ ] Imports: `TabsModule` (`primeng/tabs`), `CvHealthPanel`, `toSignal` / `toObservable`, `debounceTime`, `afterNextRender`, `Injector`.
- [ ] `private readonly today = toYearMonth(new Date())`.
- [ ] `readonly pageCount = signal<number | null>(null)`.
- [ ] `private readonly debouncedCv = toSignal(toObservable(this.mergedCv).pipe(debounceTime(300)), { initialValue: this.mergedCv() })`. Initialize this after `mergedCv` is declared.
- [ ] `readonly healthReport = computed(() => analyzeCv(this.debouncedCv(), { pageCount: this.pageCount(), today: this.today }))`.
- [ ] `readonly activeSideTab = signal<'preview' | 'checks'>('preview')`.
- [ ] `readonly checksTabAriaLabel = computed(...)`: "Checks, score {score} out of 100, {n} issues".
- [ ] `readonly collapsedSections = signal<Record<BuilderSectionId, boolean>>(…all false)`, with `isCollapsed(id)` and `setCollapsed(id, value)`.
- [ ] `onIssueSelected(issue: CvHealthIssue)`:
  1. Return if `fieldId` is null.
  2. If `focusSection` is set and collapsed, call `setCollapsed(focusSection, false)`.
  3. Run `afterNextRender(() => …, { injector })`, which runs in the browser only. It gets `document.getElementById(fieldId)`, returns if the element is missing, then calls `el.scrollIntoView({ behavior: 'smooth', block: 'center' })` and `el.focus({ preventScroll: true })`. Use the injected `DOCUMENT` rather than the global `document`.
- [ ] `healthReport` is not part of `currentSnapshot`, so `hasUnsavedChanges` is unchanged.

### 5.2 Template

- [ ] Each `app-section-card` gets `[collapsed]="isCollapsed('<id>')"` and `(collapsedChange)="setCollapsed('<id>', $event)"` for contact, summary, experience, education, skills, certifications, projects, languages and other. gdpr is not needed.
- [ ] Summary field:
  - Add a hint `<small id="summary-text-hint">` with "{n} words · recommended 40–90", where n is `healthReport().summaryWordCount`.
  - Add `aria-describedby="summary-text-hint"` on the textarea.
- [ ] `app-experience-section` gets `[bulletHints]="healthReport().bulletHints"`.
- [ ] `.builder-preview` content becomes:
  - `p-tabs [value]="activeSideTab()" (valueChange)="activeSideTab.set($event)"`.
  - `p-tablist`:
    - `p-tab value="preview"`: "Preview".
    - `p-tab value="checks"` with `[attr.aria-label]="checksTabAriaLabel()"`: "Checks" plus a score pill.
  - `p-tabpanels`:
    - `p-tabpanel value="preview" class="builder-preview-panel"` containing the existing `app-cv-a4-preview` plus `(pageCountChange)="pageCount.set($event)"`.
    - `p-tabpanel value="checks"` containing `app-cv-health-panel [report]="healthReport()" (issueSelected)="onIssueSelected($event)"`.
- [ ] The loading, blocked and load-error branches are unchanged, so no tabs or analysis are rendered there.

### 5.3 Styles

- [ ] `.builder-preview-panel[hidden]` override from the decisions above.
- [ ] Remove the default `p-tabpanels` padding where needed so the preview keeps its current width. The sticky behaviour stays on `.builder-preview`.

---

## Step 6 — Tests (Vitest)

- [ ] `utils/cv-health/date-parsing.spec.ts`: every accepted format, `YYYY` start/end month defaults, present/current/now (end only), rejected inputs, `monthsBetween`.
- [ ] `utils/cv-health/language-detection.spec.ts`: English sample → true, Polish sample → false, under 20 words → true.
- [ ] `utils/cv-health/rules/*.spec.ts`, one per module:
  - positive and negative cases for each rule
  - (EN) rules skipped when `english` is false
  - NC#3 and NC#4 behaviour
  - correct `fieldId`, `focusSection` and `key`
- [ ] `utils/cv-health/score.spec.ts`: penalties, cap per rule, clamping, band edges (49/50, 79/80), ring maths.
- [ ] `utils/cv-health/cv-health.spec.ts`:
  - a "perfect" fixture CV → score 100 and no issues
  - an empty CV → the critical issues
  - sort order
  - `bulletHints` contents, including no `weak-opening` for a non-English CV
  - `format.too-long` with `pageCount` 3, 2 and `null`
- [ ] `components/cv-health-panel/cv-health-panel.spec.ts`:
  - groups and headings in order
  - empty state
  - language note shown and hidden
  - button vs. text items
  - `issueSelected` emitted
  - visually hidden severity text
  - live region attributes
- [ ] `components/experience-section/experience-section.spec.ts`: bullet ids, hint line text and badges, `aria-describedby` wiring, no hint for an empty bullet.
- [ ] `cv-a4-preview.spec.ts`:
  - `pageCountChange` emitted after measure when `scrollHeight > 0`
  - not emitted for a `null` CV or a zero height
  
  Stub `document.fonts`, `requestAnimationFrame` and `scrollHeight` the same way as the existing setup.
- [ ] `cv-builder.spec.ts`:
  - The tabs render with Preview active by default.
  - The Checks tab `aria-label` contains the score.
  - The report updates only after 300 ms (fake timers).
  - Clicking an issue in a collapsed section expands it and focuses the field.
  - A missing element is a no-op.
  - Edit mode produces a report for the loaded data.
  - `hasUnsavedChanges` is unaffected by the analysis.
  - The existing create, edit and limit tests (including `cv-builder.entry-limit.spec.ts`) still pass.

---

## Step 7 — Verification

- [ ] `npm exec nx test opticv-web`
- [ ] `npm exec nx run-many -t lint typecheck test build`
- [ ] Manual (`npm exec nx serve opticv-web`):
  - Create mode: an empty CV shows critical issues. While typing, the score updates after the debounce. The bullet and summary hints update.
  - Switch to Checks, add content past 2 pages, and confirm `format.too-long` appears without going back to Preview.
  - A Polish summary and bullets show the language note, with no weak-phrase or action-verb issues and no "Weak opening" badges.
  - Clicking an issue inside a collapsed card expands it, scrolls to the field and focuses it.
  - Edit mode for an existing CV shows a report.
  - `/cv-optimization` preview and export are unchanged.
  - axe DevTools on `/cv-builder` with each tab active shows no violations.

## Planned files

**Created**
- `apps/opticv-web/src/app/features/cv-builder/utils/cv-health/`:
  - `index.ts`
  - `cv-health.types.ts`, `cv-health.constants.ts`
  - `field-ids.ts`, `text-utils.ts`, `word-lists.ts`
  - `date-parsing.ts`, `language-detection.ts`
  - `score.ts`, `cv-health.ts`
  - `rules/contact.rules.ts`, `rules/summary.rules.ts`, `rules/experience.rules.ts`, `rules/dates.rules.ts`, `rules/skills.rules.ts`, `rules/format.rules.ts`
  - a `.spec.ts` for each of: `date-parsing`, `language-detection`, `score`, `cv-health` and the six rule modules
- `apps/opticv-web/src/app/features/cv-builder/components/cv-health-panel/cv-health-panel.ts|html|css|spec.ts`

**Modified**
- `apps/opticv-web/src/app/features/cv-builder/cv-builder.ts|html|css`
- `apps/opticv-web/src/app/features/cv-builder/cv-builder.spec.ts`
- `apps/opticv-web/src/app/features/cv-builder/components/experience-section/experience-section.ts|html|css|spec.ts`
- `apps/opticv-web/src/app/features/cv-optimization/components/cv-a4-preview/cv-a4-preview.ts|spec.ts`
