# Specification Review — Task 141: cv-builder-optimization-phase-1

### Summary

- Overall assessment: **PASS WITH ISSUES**
- Justification:
  - The spec delivers the raw task ("implement the first phase" of `docs/cv-builder-optimization-plan.md`) and applies all four clarification answers: Preview/Checks tabs, detect-and-skip English rules, the full Phase 1 scope, and both builder modes.
  - Code references were checked against the repo and are accurate:
    - `mergedCv` exists.
    - The bullet inputs have no `id`.
    - `SectionCard` hides collapsed content with `display:none`.
    - `CvA4Preview` measures a hidden container and exposes no page count.
    - `optim-sidebar` has `scoreDash()` and `scoreCircumference()`.
    - `--success`, `--warning` and `--critical` are defined in `styles.css`.
  - There is one critical issue. PrimeNG `p-tabpanel` hides inactive panels with the `hidden` attribute (`display:none`). One of the two approaches the spec allows therefore cannot meet its own requirement that the page count stays correct while the Checks tab is active.
  - The remaining findings are smaller gaps and ambiguities in the rule details and in the click-to-focus mapping.

### Findings

#### Critical Issues

1. **Behavior §5 conflicts with how PrimeNG tabs work (page count while the Checks tab is active).**
   - The spec requires the page count to "stay correct while the Checks tab is active" and allows two approaches:
     - (a) keep the preview "mounted and laid out, not `display:none`"
     - (b) have `CvA4Preview` "not emit when the measured height is 0"
   - The installed PrimeNG 21.2.8 `TabPanel` binds the host `hidden` attribute to `!active()` (`node_modules/primeng/fesm2022/primeng-tabs.mjs`, the `TabPanel` component's `host: { ..., "hidden": "!active()" }`). The inactive panel is therefore `display:none`.
   - With approach (b), every edit made while the Checks tab is open measures 0 and is skipped. The count, and with it `format.too-long`, stays stale until the user goes back to the Preview tab.
   - Approach (b) alone does not meet the stated requirement. Approach (a) cannot be done with a plain `p-tabpanel` wrapping the preview; it needs the preview placed outside the panel, or a CSS override of `[hidden]`.
   - Also, the current `doMeasure()` computes `Math.max(1, ceil(0 / h))`, so a zero height yields **1**, not "no value". Without an explicit guard the preview would emit a wrong count.
   - The spec must choose an approach that works with this behaviour, or state that a stale count is acceptable while the Checks tab is open.

#### Non-Critical Issues

1. **§2 Rules: a plan item is dropped without comment.** The plan's Phase 1 summary rule includes "not just a list of buzzwords". The spec has no rule for it and doesn't list it as excluded under Scope / Out of scope.
2. **§2 Rules: the overlap wording differs from the plan.** The plan says "overlapping or unexplained gaps longer than 6 months". The spec ignores overlaps. That is a reasonable reading, but it is not listed under Assumptions.
3. **§2 Rules: `experience.no-bullets` and `experience.bullet-count` double up.** An item with 0 bullets triggers both (0 < 3 for the first two items). The spec doesn't say whether `bullet-count` is skipped when `no-bullets` fires.
4. **§2 Dates: `dates.gap` with a missing end date.** For a role that is not current and has an empty or unparseable `endDate`, the spec doesn't say whether the gap check is skipped or uses the start date. The general rule "skipped when a needed value is null" suggests skipping, but the gap rule is not stated explicitly.
5. **§6 / §7: there is no field-id mapping for sections outside the health sections.** `format.special-characters` can fire on certifications, projects, languages, "Additional info", contact website and so on. §7 says such issues "map to the section that owns the field". However:
   - `CvHealthSection` has no values for those sections.
   - `CvHealthIssue` has no field that holds the owning section card.
   - The spec doesn't list the existing ids for those fields: `cert-name-{i}`, `cert-issuer-{i}`, `cert-date-{i}`, `project-*-{i}`, `lang-*-{i}`, `other-text`, `contact-website`, `contact-position`, `edu-*-{i}`.
   
   The implementer would have to invent the mapping.
6. **§5: the source of `today` is vague.** "e.g. by injecting a token or creating a `Date` in a field initializer, consistent with existing code" leaves the mechanism open. The conventions warn against assuming globals such as `new Date()`, and the builder has no existing pattern for this. The spec should name one approach.
7. **§6: score ring reuse is unclear.** "Styled like the one in `optim-sidebar`" doesn't say whether to extract a shared component or helper from `OptimSidebar` (`scoreDash` / `scoreCircumference`) or to duplicate the markup. The rules favour minimal changes, so the expected choice should be stated.
8. **§8: inline badges for non-English CVs.** The "Weak opening" badge comes from an (EN) rule. The spec implies, but doesn't say, that the badge is absent when `englishRulesApplied` is false.
9. **§7: mobile behaviour.** Below 1024px the tabs sit under the form. The spec doesn't describe what happens to the Checks tab or the scroll position after an issue is selected on mobile. The field scrolls into view and the panel scrolls off-screen, which is probably acceptable, but it is not stated.
10. **§6: live region visibility.** The `aria-live` region sits inside the Checks panel. When the panel is inactive (`display:none`), screen readers won't announce it. If that is intended, the announcements only happen while the Checks tab is open, and the spec should say so.
11. **Acceptance: "AXE passes on the builder with both tabs active".** The spec doesn't say how this is verified: an automated axe run in the Vitest or Playwright e2e suite, or a manual check with a browser extension.

#### Unclear or Ambiguous Sections

- **Behavior §1:** `analyzeCv(cv, options: { pageCount })` is given as the signature, but a later bullet adds `options.today`. The documented options type is inconsistent.
- **Behavior §2, `bullet.no-metric`:** "no digit in the text" vs the examples (`$5k`, `2x`). These are consistent, but spelled-out numbers ("three", "doubled") are not covered and are not called out as accepted limitations.
- **Behavior §2, `bullet.weak-phrase`:** "starts with **or contains**" a weak phrase. The task gives no guidance, and "contains" may flag legitimate text mid-sentence. The intended match scope should be stated precisely.
- **Behavior §3:** the score bands map to "warning colour". The text colour must pass AA. `--warning: #f59e0b` on white fails 4.5:1. The spec says "Text must pass WCAG AA" but doesn't say which token to use for the text.
- **Behavior §5:** "`toSignal(...)` with `initialValue` set to the current CV" in edit mode. At construction the CV is still empty, because loading is asynchronous. The report briefly shows empty-CV issues until the first debounce after the load. This is acceptable, but it is not stated in Edge Cases.

#### Invented or Unsupported Requirements

The raw task delegates the content to the plan's Phase 1. Items that go beyond the plan's text:

- **Rules not in the plan:**
  - `contact.email-invalid`
  - `experience.title-missing` and `experience.company-missing`
  - `bullet.empty`
  - `dates.end-before-start` for **education**
  
  They are small extensions in the spirit of "completeness" and "dates". Only the education one is listed under Assumptions.
- **Severity levels, penalty values, the per-rule penalty cap, band ranges and labels:** not in the plan. Listed under Assumptions as product defaults.
- **Language-detection threshold (6%) and the under-20-words fallback:** the detection itself was approved in clarification #2. The numbers are spec choices and are partly listed.
- **The polite live region for score announcements:** not in the plan or task. It is an accessibility addition under the AXE/WCAG convention and is acceptable.
- **The "Looks great — no issues found." empty state and the language note wording:** UI copy not given by the task. It is reasonable but not listed as an assumption.

### Assumptions Detected

| # | Assumption | Explicitly stated? |
|---|------------|--------------------|
| 1 | The thresholds, penalties, band ranges and word lists are product defaults kept in one constants file | Yes |
| 2 | "Most recent roles" means the first two experience items in list order | Yes |
| 3 | The checks are advisory; save, export and the unsaved-changes guard are unchanged | Yes |
| 4 | No PostHog events are added | Yes |
| 5 | The action-verb list (~150) and weak-phrase list (~15) are static English lists | Yes |
| 6 | Education only gets end-before-start and the special-character checks | Yes |
| 7 | Overlapping roles are not flagged | No (only implied in the `dates.gap` row) |
| 8 | Unparseable dates are skipped silently, with no "use a consistent format" hint | Yes (in Behavior §2) |
| 9 | A mixed-language CV is judged as a whole | Yes (in Edge Cases) |
| 10 | A CV with fewer than 20 words of summary and bullets is treated as English | Yes (in Behavior §4) |
| 11 | The score is not stored and not sent to the backend | Yes (in Scope / Data) |
| 12 | A 300 ms debounce is acceptable responsiveness for the report and the inline hints | Partly (stated as behaviour, not as an assumption) |
| 13 | UI copy (messages, empty state, language note, band labels) is final for phase 1 | No |
| 14 | The "summary buzzword list" rule from the plan is dropped | No |
| 15 | The source of `today` and the stability of that value over a long session (e.g. past midnight) don't matter for month-precision rules | No |

### Recommendation

- **Revise specification.** Resolve the critical issue (how the page count is measured while the Checks tab is active, given PrimeNG's `hidden` tab panels). Then clarify the click-to-focus mapping for fields outside the health sections, the `analyzeCv` options type and the `today` source, and the omitted plan rule (summary buzzwords). The other findings can be settled in the implementation plan.
