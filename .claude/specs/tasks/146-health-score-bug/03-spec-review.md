# Specification Review — Task 146 (health-score-bug)

### Summary

- Overall assessment: **PASS WITH ISSUES**
- Justification: The spec covers the one requirement in the task: an empty CV shows 0/100. Its root-cause analysis is correct and checked against the code (the eight penalties add up to 64, so 100 − 64 = 36). The worked example (name only → 51) is also correct. The definition of "empty", the scope boundaries and the behavior come from the PO's clarification answers. There is one non-critical gap: the suggested `collectTextFields` reuse does not match the stated "empty" definition for arrays that contain blank entries. There are also a few minor clarity and structure points. None of these blocks implementation.

### Findings

#### Critical Issues

None.

#### Non-Critical Issues

1. **"Empty" definition vs. suggested implementation mismatch (Data / API → Implementation location; Behavior → Definition of "empty CV").** The definition says a CV is empty when there are "no non-blank skills" and that blank list entries count as empty. But `collectTextFields` joins arrays with `', '`: skills come in as `cv.skills.join(', ')` and project technologies as `technologies.join(', ')`. An array such as `['', ' ']` becomes `",  "`, which `isBlank` treats as **non-blank**. In the builder, `skills` is already filtered to non-empty strings, so skills are safe there. The spec does not say whether project `technologies` can hold blank entries, or whether `analyzeCv()` may receive unfiltered arrays from other callers. The spec should either note this limit or require that array items be checked one by one.
2. **Existing tests affected are not named (Acceptance (DEV)).** The existing test `cv-health.spec.ts` › "reports critical issues for an empty CV" will still pass, because it asserts `band` and not `score`. The spec says to update it but doesn't say whether to extend that test or add a separate one. This is minor and only affects clarity.
3. **No UI-level test is mentioned.** Acceptance lists the panel text "0/100 · Needs work" and the Checks tab aria-label, but the only tests required are unit tests in `cv-health.spec.ts`. `cv-builder.health.spec.ts` already tests the aria-label, so the spec should say whether a builder-level test for the empty state is expected or whether the unit tests are enough.
4. **The `Assumptions` section is not in the template.** The workflow requires assumptions to be listed, so adding the section is fine. It is still a deviation from `template.md` and could be mentioned in the Structure notes.

#### Unclear or Ambiguous Sections

- **Data / API → "Implementation location (suggested)".** It is unclear whether reusing `collectTextFields` and exporting `isCvEmpty` are required or optional. The Acceptance section says "if it is added as a separate exported helper", which confirms they are optional, but the Data / API wording could be read as required.
- **Behavior step 5.** "The same rule applies to any CV loaded into the builder (new or existing)" is correct because `analyzeCv` is a pure function of the data. However, the raw task only mentions a *new* CV. The spec does not say whether the PO confirmed this or whether it simply follows from the implementation (see Assumptions).

#### Invented or Unsupported Requirements

None. Everything beyond the raw task (the definition of "empty", keeping the issues list, special-casing only, accepting the 0 → ~51 jump) comes from the PO's clarification answers. The aria-label acceptance criterion follows from the existing score display and does not add a new requirement.

### Assumptions Detected

| # | Assumption | Explicitly stated? |
| --- | --- | --- |
| 1 | "Empty" means no user-entered text. Blank added entries count as empty; GDPR, `current`, template and accent are ignored. | Yes (Assumptions + Definition) |
| 2 | Special-case only. The penalty model and scores of non-empty CVs are unchanged, and the 0 → ~51 jump is accepted. | Yes (Scope / Assumptions) |
| 3 | The issues list, counts and bullet hints stay unchanged for an empty CV. | Yes (Scope / Edge Cases) |
| 4 | `collectTextFields` covers every user-editable text field except `gdprClause`. | Yes. Verified against `CvStructuredData` in `datatypes.ts`: all text fields are covered. |
| 5 | Array values passed to `analyzeCv` contain no blank entries, so the joined-string check matches the per-item definition. | **No (hidden).** See Non-Critical Issue 1. |
| 6 | The fix also applies to existing CVs loaded into the builder, not only new ones. | Partly. It is stated as behavior but not marked as an assumption or a PO decision. |
| 7 | The band label for score 0 is "Needs work" (`scoreBand(0)` → `'needs-work'` → `cv-health-panel.ts` label map). | Implicitly. Verified in code. |
| 8 | The initial render shows 0 immediately, because the debounce's `initialValue` is the current `mergedCv()`. | No. This is implied by Behavior step 1 and holds in the current code. |

### Recommendation

- **Proceed as-is**, with Non-Critical Issue 1 addressed during implementation (check array items one by one or confirm they are pre-filtered). A full spec revision is optional.
