# Task Specification

## Source

Azure DevOps Task: 141 — Add elements of optimization to the CV Builder feature, phase 1

Plan reference: `docs/cv-builder-optimization-plan.md`, section "Phase 1: Live CV Health checks".

## Goal

Give users live, rule-based feedback while they build or edit a CV in the CV builder, so they can improve it before running a job-specific optimization:

1. A pure, client-side **CV health analysis**. It turns the current `CvStructuredData` (plus the preview page count) into a list of issues and a 0–100 health score.
2. A **"Checks" tab** next to the existing A4 preview. It shows the score and grouped issues. Clicking an issue scrolls to and focuses the related field.
3. **Inline hints** under bullet points and the summary: word counts and short badges.
4. **Language awareness.** English-only writing rules are skipped when the CV text is detected as not English, with a note explaining why.

There is no AI, no backend change and no quota usage.

## Context

- **Builder page:** `apps/opticv-web/src/app/features/cv-builder/cv-builder.ts|html|css`.
  - Used for create (`/cv-builder`) and edit (`/cv-builder/:id`).
  - Form state is component signals combined into `mergedCv = computed<CvStructuredData>`.
  - Layout: `.builder-content` grid with the left form (`.builder-form`) and the right sticky preview (`.builder-preview`) from 1024px up. Below 1024px it is a single column, with the preview under the form.
- **Experience editor:** `features/cv-builder/components/experience-section/experience-section.ts|html`.
  - Uses `items = model.required<CvExperienceItem[]>()`.
  - Bullet inputs have **no `id`** today, only an `aria-label`. Other fields use ids like `exp-title-{i}` and `exp-start-{i}`.
- **Education editor:** `features/cv-builder/components/education-section/*`. It follows the same pattern.
- **Section cards:** `features/cv-optimization/components/section-card/section-card.ts|html` (`app-section-card`).
  - Has `collapsed = model<boolean>(false)`.
  - The body is hidden with `display:none` while collapsed. Its content stays in the DOM but cannot be focused.
  - The builder does not bind `collapsed` today.
- **A4 preview:** `features/cv-optimization/components/cv-a4-preview/cv-a4-preview.ts`.
  - Measures a hidden container (`visibility:hidden`) and sets `pages = signal<number[]>`.
  - It has no output for the page count.
  - In the browser only, it re-measures when `cv`, `templateId` or `accentColor` change, and on `ResizeObserver` events.
- **Score ring:** the existing visual reference is `features/cv-optimization/components/optim-sidebar/optim-sidebar.html`. It draws an SVG circle with `scoreDash()` / `scoreCircumference()`.
- **Tabs:** PrimeNG Tabs (`primeng/tabs`, `p-tabs` / `p-tablist` / `p-tab` / `p-tabpanels` / `p-tabpanel`) are already used in `features/dashboard/dashboard.html`.
- **Shared types:** `CvStructuredData` and related types in `packages/shared/datatypes/src/lib/datatypes.ts`. These are unchanged.
- **Docs:** `docs/angular-best-practices.md`, `docs/cv-builder-optimization-plan.md`, `docs/a4-cv-template-preview.md`.

## Clarifications (answered)

| # | Question | Answer |
|---|----------|--------|
| 1 | Where the health panel sits | **Tabs in the right column: "Preview" \| "Checks"**. Preview is the default tab. |
| 2 | English-only rules on non-English CVs | **Detect and skip.** A heuristic decides whether the CV is English. If it isn't, the English-only rules are skipped and a note is shown. |
| 3 | Phase 1 parts in scope | **All:** health score and issue list, inline hints, page-count check, date checks. |
| 4 | Create mode, edit mode or both | **Both modes.** |

## Scope

### In scope

- New pure analysis module (frontend): rules, date parsing, English detection, score calculation.
- A "Checks" tab in the builder's right column. It shows the score ring, the counts by severity, issues grouped by section, a language note and an empty state.
- Click-to-focus from an issue to its field, expanding the section card if it is collapsed.
- Inline hints under each non-empty bullet and under the summary.
- A page-count output on `CvA4Preview`, consumed by the builder for the length check.
- Stable `id`s on bullet inputs, so issues can target them.
- Unit tests for every rule, the date parser, the English detector, the score calculation, and the new UI behaviour.

### Out of scope

- Any AI suggestions or "✨ Improve" buttons (that is Phase 2).
- Target-role and keyword coverage (that is Phase 3).
- Backend, API, database or shared-type changes. The score is not stored.
- Blocking or changing Save. Checks are advisory only.
- Changes to `/cv-optimization`. `CvA4Preview` gets an extra optional output only, with no behaviour change for existing users.
- Checks on certifications, projects, languages and "Additional info", except the ATS special-character check, which covers all text fields.
- Autosave.
- Localization of the check messages. The UI is English.

## Behavior

### 1. Analysis module

- **Location:** `features/cv-builder/utils/cv-health/`. Split it into focused files, each under 1000 lines:
  - `cv-health.types.ts`
  - `cv-health.ts` (the entry point)
  - `rules/*.ts` (per section)
  - `date-parsing.ts`
  - `language-detection.ts`
  - `word-lists.ts` (action verbs, weak phrases, English stop words)
- **Entry point:** `analyzeCv(cv: CvStructuredData, options: { pageCount: number | null }): CvHealthReport`. It is pure and deterministic, with no Angular dependencies and no globals such as `new Date()`.
  - Any "now" needed for date logic is passed in as `options.today` (a `{ year, month }` value). The builder supplies it once.
- **`CvHealthIssue`:**
  - `ruleId`: string, e.g. `bullet.no-metric`.
  - `key`: unique and stable, e.g. `bullet.no-metric:experience[1].bullets[2]`. Used for `@for` tracking.
  - `severity`: `'critical' | 'warning' | 'tip'`.
  - `section`: `'contact' | 'summary' | 'experience' | 'education' | 'skills' | 'format'`.
  - `fieldId`: the DOM id of the field to focus, or `null`.
  - `message`: string.
- **`CvHealthReport`:**
  - `score`: 0–100 integer.
  - `issues`: `CvHealthIssue[]`, sorted by section order and then severity.
  - `englishRulesApplied`: boolean.
  - `counts`: `{ critical, warning, tip }`.
  - `summaryWordCount`: number.
  - `bulletHints`: a lookup keyed by bullet field id. Each entry is `{ wordCount, badges: ('no-metric' | 'weak-opening' | 'too-short' | 'too-long')[] }`.
- Empty strings and whitespace-only strings count as missing.

### 2. Rules

"(EN)" marks English-only rules, which are skipped when `englishRulesApplied` is false. Bullet rules apply only to non-empty bullets, unless stated otherwise.

**Contact**

| ruleId | Severity | Condition | Message (example) |
|---|---|---|---|
| `contact.name-missing` | critical | no full name | Add your full name. |
| `contact.email-missing` | critical | no email | Add an email address so recruiters can contact you. |
| `contact.email-invalid` | warning | email doesn't match a basic `x@y.z` pattern | This email address doesn't look valid. |
| `contact.phone-missing` | warning | no phone | Add a phone number. |
| `contact.location-missing` | tip | no location | Add your location (city, country). |
| `contact.linkedin-missing` | tip | no LinkedIn | Add your LinkedIn profile URL. |

**Summary**

| ruleId | Severity | Condition | Message |
|---|---|---|---|
| `summary.missing` | warning | no summary | Add a short professional summary (40–90 words). |
| `summary.too-short` | tip | 1–39 words | Your summary is short; aim for 40–90 words. |
| `summary.too-long` | warning | more than 90 words | Your summary is long; keep it to 40–90 words. |
| `summary.first-person` (EN) | tip | contains a whole word `I`, `me`, `my` or `I'm` (case-sensitive for `I`) | Write your summary without "I" / "my". |

**Experience** (per item `i`)

| ruleId | Severity | Condition | Message |
|---|---|---|---|
| `experience.missing` | critical | no experience items | Add at least one work experience entry. |
| `experience.title-missing` | warning | the item has no job title | Add a job title to experience {i+1}. |
| `experience.company-missing` | warning | the item has no company | Add a company to experience {i+1}. |
| `experience.no-bullets` | warning | the item has no non-empty bullets | Add bullet points describing your achievements. |
| `experience.bullet-count` | tip | the first two items (list order) have fewer than 3 or more than 6 non-empty bullets; later items have more than 4 | Recent roles work best with 3–6 bullets; older roles with up to 4. |
| `experience.repeated-verb` (EN) | tip | 2 or more bullets in one item start with the same word (case-insensitive) | Vary how your bullets start; "{word}" is used {n} times. |
| `bullet.empty` | tip | the bullet is empty (applies to empty bullets) | Fill in or remove the empty bullet point. |

**Bullets**

| ruleId | Severity | Condition | Message |
|---|---|---|---|
| `bullet.no-metric` | warning | no digit in the text (e.g. `3`, `20%`, `$5k`, `2x`) | Add a number to show impact (%, time, money, scale). |
| `bullet.too-short` | tip | fewer than 8 words | This bullet is very short; add context or results. |
| `bullet.too-long` | warning | more than 35 words | This bullet is long; keep it to 1–2 lines. |
| `bullet.weak-phrase` (EN) | warning | starts with or contains a weak phrase from the list ("responsible for", "worked on", "helped with", "duties included", "involved in", "tasked with", …) | Replace "{phrase}" with a strong action verb. |
| `bullet.no-action-verb` (EN) | tip | the first word is not in the action-verb list, and `bullet.weak-phrase` did not fire | Start with an action verb (e.g. Led, Built, Reduced). |
| `bullet.ending-inconsistent` | tip | across all non-empty bullets in the CV, some end with `.` and some don't (raised once, at CV level, `fieldId: null`) | End all bullets the same way (all with or all without a period). |

**Dates** (experience and education)

| ruleId | Severity | Condition | Message |
|---|---|---|---|
| `dates.end-before-start` | warning | both dates parse and end < start. Skipped for experience items with `current === true`: their `endDate` isn't rendered (the preview and export show "– Present"), the end-date input is disabled, and `dates.current-with-end-date` already flags the leftover value | End date is before start date. |
| `dates.current-with-end-date` | tip | experience `current === true` and `endDate` is not empty | This role is marked as current but has an end date. |
| `dates.not-reverse-chronological` | warning | experience items (all with a parseable start) are not ordered newest start first; raised once at section level | List your experience from most recent to oldest. |
| `dates.gap` | tip | gap of more than 6 months between the end of one role and the start of the next-newer role, sorted by start date. An end of "current" or "present" is treated as `today`. Overlaps are ignored | There is a {n}-month gap between {older role} and {newer role}. |

- **Date parsing** (`date-parsing.ts` → `{ year, month } | null`) accepts, ignoring case and surrounding whitespace:
  - `YYYY`, giving month = 1 for a start date and 12 for an end date
  - `YYYY-MM`, `YYYY/MM`, `MM/YYYY`, `MM.YYYY`, `MM-YYYY`
  - English month names or abbreviations followed by a year (`Mar 2021`, `March 2021`)
  - `present`, `current`, `now` (end date only), which mean today
- Anything else returns `null`, and every date rule that needs that value is **silently skipped**. No issue is raised for an unrecognized format.

**Skills**

| ruleId | Severity | Condition | Message |
|---|---|---|---|
| `skills.missing` | warning | no skills | Add your key skills. |
| `skills.too-few` | tip | 1–5 skills | Add more skills; 6–25 works well for ATS. |
| `skills.too-many` | tip | more than 25 skills | Trim your skills list to the 25 most relevant. |
| `skills.duplicate` | warning | the same skill appears twice (case-insensitive, trimmed) | "{skill}" is listed more than once. |

**Format**

| ruleId | Severity | Condition | Message |
|---|---|---|---|
| `format.too-long` | warning | `pageCount > 2`. Skipped when `pageCount` is `null` | Your CV is {n} pages; aim for 1–2 pages. |
| `format.special-characters` | tip | any text field contains emoji (`\p{Extended_Pictographic}`) or decorative symbols (`★ ☆ ● ◆ ► ▪ ✓ ✔ ➤ →` etc.); one issue per field | Remove symbols or emoji; ATS systems may not read them. |

### 3. Score

- Start at 100 and subtract a penalty for each issue: **critical 15, warning 5, tip 2**.
- The total penalty from one `ruleId` is capped at **15**. This stops many bullets without metrics from dominating the score.
- Clamp the result to 0–100 and round it.
- Score bands are used for colour and label:
  - 0–49: "Needs work" (critical colour)
  - 50–79: "Good start" (warning colour)
  - 80–100: "Strong" (success colour)
- Use the existing CSS variables, e.g. `--critical` and `--success`. Text must pass WCAG AA contrast.

### 4. English detection (`language-detection.ts`)

- The input is the summary plus all bullets, concatenated.
- **Fewer than 20 words:** treat the CV as English. There is too little text to tell, and the rules stay useful.
- **Otherwise:** the CV is English when the share of words in an English stop-word list ("the", "and", "of", "to", "in", "for", "with", "on", "a", "an", "by", "as", "at", "from", "our", "team", …) is at least **6%**.
- The threshold is a named, exported constant, and tests cover English and Polish samples.
- **When it is not English:**
  - Skip every (EN) rule.
  - Set `englishRulesApplied = false`.
  - The Checks tab shows an info note: *"Your CV doesn't appear to be in English, so writing-style checks (action verbs, weak phrases, first-person) are skipped."*

### 5. Builder integration

- **Health report:**
  - `healthReport` is a `computed` over a **debounced** copy of `mergedCv`: 300 ms, via `toSignal(toObservable(this.mergedCv).pipe(debounceTime(300)))` with `initialValue` set to the current CV.
  - It also depends on `pageCount` and a `today` value captured once in the component, e.g. by injecting a token or creating a `Date` in a field initializer, consistent with existing code.
  - It is recalculated in both create and edit mode and never affects `hasUnsavedChanges`.
- **Right column:**
  - `.builder-preview` becomes a `p-tabs` with value `'preview'` by default.
  - **Tab "Preview":** the existing `app-cv-a4-preview`, unchanged.
  - **Tab "Checks":** the label shows the score, e.g. "Checks 72", with an accessible label such as "Checks, score 72 out of 100, 5 issues".
  - The sticky behaviour from 1024px up stays on the tabs container.
- **Page count while hidden.** The page count must stay correct while the Checks tab is active.
  - The preview must stay mounted and laid out, not `display:none`, so its hidden container can still be measured. Alternatively, `CvA4Preview` must not emit when the measured height is 0.
  - The implementation plan picks the approach after checking how PrimeNG `p-tabpanel` hides inactive panels.
- **`CvA4Preview`:** add `pageCountChange = output<number>()`. It is emitted after every successful measure in the browser, and not when `cv` is `null`. The builder stores it in `pageCount = signal<number | null>(null)`.

### 6. Checks tab content (new component `features/cv-builder/components/cv-health-panel/`)

- **Inputs:** `report: CvHealthReport`. **Output:** `issueSelected: CvHealthIssue`.
- **Header:**
  - An SVG score ring styled like the one in `optim-sidebar`, with the score number in the middle and the band label beside it.
  - Counts: "{n} critical · {n} warnings · {n} tips".
- **Language note** (section 4), only when `englishRulesApplied` is false.
- **Issue list,** grouped under headings in this order: Contact, Summary, Experience, Education, Skills, Format. Empty groups are hidden.
  - Each issue has a severity icon with text alternatives "Critical", "Warning", "Tip" (not colour alone) and its message.
  - An issue with a `fieldId` is a `<button>` that emits `issueSelected`.
  - An issue without a `fieldId` is plain text.
- **Empty state:** when there are no issues, show *"Looks great — no issues found."* with a success icon.
- **Screen readers:** the score and counts sit in a polite live region (`aria-live="polite"`) that announces changes only after the debounce.

### 7. Click-to-focus

- On `issueSelected`, the builder:
  1. Finds the section card for `issue.section` and expands it if it is collapsed.
     - The builder binds `[(collapsed)]` on each `app-section-card` to a per-section signal, or an equivalent mechanism.
     - `format` issues with a `fieldId` map to the section that owns the field.
  2. After render, uses `afterNextRender` to find `document.getElementById(fieldId)`, call `scrollIntoView({ behavior: 'smooth', block: 'center' })` and then `focus({ preventScroll: true })`.
  3. Does nothing if the element no longer exists, for example because the field was removed during the debounce window.
- This runs in the browser only, guarded with `isPlatformBrowser` or `afterNextRender`.
- **Field id conventions:**
  - Existing ids: `contact-name`, `contact-email`, `contact-phone`, `contact-location`, `contact-linkedin`, `summary-text`, `skills-text`, `exp-title-{i}`, `exp-company-{i}`, `exp-start-{i}`, `exp-end-{i}`, plus the education field ids.
  - New: bullet inputs get `id="exp-{i}-bullet-{bi}"`.
  - Issues with no single field, such as `experience.no-bullets`, target the item's first field (`exp-title-{i}`).
  - Section-level issues target the section's first field, or `null`.

### 8. Inline hints

- **Under each non-empty bullet input** (in `ExperienceSection`), a small muted line shows:
  - "{n} words"
  - badges from `bulletHints`: "No metric", "Weak opening", "Too short", "Too long"
- `ExperienceSection` gets a new optional input, `bulletHints` (default empty), passed from the builder's `healthReport()`.
- The hint element has an id (`exp-{i}-bullet-{bi}-hint`) and the bullet input references it with `aria-describedby`.
- **Under the summary textarea:** "{n} words · recommended 40–90", linked with `aria-describedby="summary-text-hint"`.
- Hints are not live regions, so they are not announced on every keystroke. Empty bullets show no hint line.

## Edge Cases

- **New, empty CV (create mode):** the critical and warning issues for missing name, email, experience and so on appear, and the score is low. That is expected: the Checks tab is not the default tab, so the user isn't confronted with it straight away.
- **Edit mode:** the analysis runs on the loaded data immediately after load.
- **The loading, blocked or load-error states** (from task 140) show neither the tabs nor the analysis.
- **Unparseable or missing dates:** the related date rules are skipped and no issue is raised.
- **Fewer than 2 parseable experience start dates:** the order and gap checks are skipped.
- **Very large CVs** (many roles and bullets): the analysis is linear and debounced, so typing stays responsive.
- **Page count before the first measure, or on the server:** `null`, so `format.too-long` is skipped.
- **Mixed-language CV** (English summary, Polish bullets): the detector's result applies to the whole CV. The edge is accepted.
- **Issue clicked after the field was removed:** nothing happens and there is no error.
- **The user collapsed a section manually:** a click expands it. Other sections are not changed.
- **SSR:** the analysis is pure, so it runs fine on the server. Focus and scroll code runs only in the browser.

## Data / API

- **Endpoints:** none.
- **Models:** new frontend-only types `CvHealthIssue`, `CvHealthReport`, `CvHealthSeverity`, `CvHealthSection` and `BulletHint` in `features/cv-builder/utils/cv-health/cv-health.types.ts`. `@opticv/datatypes` is unchanged.
- **DB:** no changes.
- **Component API changes:**
  - `CvA4Preview`: new `pageCountChange` output. This is additive; `/cv-optimization` ignores it.
  - `ExperienceSection`: new optional `bulletHints` input, and ids on bullet inputs.

## Assumptions

- The thresholds, penalties, band ranges and word lists above are product defaults chosen for this task, taken from the plan where it gives them (40–90 summary words, 8–35 bullet words, 3–6 bullets, 6–25 skills, 6-month gap, 2 pages). They live in one constants file so they're easy to tune.
- The "most recent roles" for `experience.bullet-count` are the first two items **in list order**.
- The checks are advisory. Save, export and the unsaved-changes guard behave exactly as today.
- No PostHog events are added in this task.
- The action-verb list is a static English list of about 150 common resume verbs. The weak-phrase list is about 15 entries.
- Education gets only the `dates.end-before-start` check, plus the special-character check. There are no completeness checks for education, because the plan doesn't list any.

## Acceptance (DEV)

- `npm exec nx run-many -t lint typecheck test build` passes.
- **Unit tests (Vitest):**
  - each rule in its own spec: positive, negative, and the edge where applicable
  - the date parser: every accepted format, plus rejects
  - English detection: an English sample → true, a Polish sample → false, under 20 words → true
  - score: the penalty cap per ruleId, clamping, and the band mapping
  - `analyzeCv` with a "perfect" fixture CV → score 100 and no issues
- **Component tests:**
  - `cv-health-panel`: groups, empty state, language note, button vs. text issues, accessible labels.
  - `cv-builder.spec.ts`:
    - Tabs render with Preview as the default.
    - The Checks label shows the score.
    - Clicking an issue expands a collapsed section and focuses the field.
    - The report updates after the debounce.
    - The analysis works in edit mode.
  - `experience-section.spec.ts`: bullet ids, hint text and `aria-describedby`.
  - `cv-a4-preview.spec.ts`: `pageCountChange` is emitted after measure and not for a `null` CV.
- **Behaviour:**
  - No backend requests are added.
  - `/cv-optimization` behaviour is unchanged.
  - AXE passes on the builder with both tabs active.
