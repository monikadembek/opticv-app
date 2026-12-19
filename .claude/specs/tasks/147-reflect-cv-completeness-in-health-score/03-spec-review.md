# Specification Review — Task 147

### Summary

- Overall assessment: **PASS WITH ISSUES**
- Justification: The spec covers every explicit requirement of the task:
  - a completeness multiplier on the penalty score
  - a filled-section definition and weighting
  - complete CV = 100, empty CV = 0
  - rules, issues and severities unchanged
  - a review of the band thresholds
  - test updates

  The decisions the task left to the spec are recorded and were confirmed with the PO. I checked the factual claims against the code and they are correct: the current scoring flow, the empty-CV issue set, the penalty arithmetic (66 → 17, 71 → 18), and `isBlank` / `wordCount > 0` being equivalent for the summary. The remaining issues are minor: two items are left open for the plan, and one acceptance test is not concrete enough. None of them blocks implementation.

### Findings

#### Critical Issues

None.

#### Non-Critical Issues

1. **The `isCvEmpty` guard is left open (Behavior → Score calculation; Data / API).** The spec says the task-146 short-circuit "may stay", but Acceptance says `is-cv-empty.spec.ts` "stays unchanged and pass[es]". That implicitly assumes the helper is kept. The spec should either state the decision (keep or remove) or drop the implicit dependency in Acceptance, so the plan doesn't have to guess.
2. **The CV Builder health test is not concrete (Acceptance → `cv-builder.health.spec.ts`).** "A partly filled CV in the builder (e.g. contact only)" gives no input data and no expected score. It also doesn't say how the CV is supplied (loaded CV in edit mode vs. form input followed by the debounce). Every other test expectation in the spec has a number; this one should too, e.g. name + email + phone → 18.
3. **"Rise steadily" is only partly covered (Edge Cases → Monotonicity).** The task says "the score should rise steadily as sections are filled". The spec says it does not guarantee a strict increase. That reasoning is sound, since the rules are unchanged, but it is a weaker statement than the task. Also, with the contact definition (name + email), typing a name alone leaves the score at 0, so the first field entered gives no rise. The spec mentions this under Edge Cases but doesn't link it to the "rise steadily" requirement. The PO should be aware of this.
4. **Optional constant (Data / API).** "`KEY_SECTION_COUNT = 4`, or derive it from a list of the section predicates" leaves the choice to the plan. This is acceptable, but it is a second open implementation choice next to finding 1.

#### Unclear or Ambiguous Sections

- **Behavior → User flow, step 2:** "the score goes up roughly in steps of a quarter of the penalty score". "Roughly" is vague. The precise formula in Score calculation makes this harmless, but the sentence adds nothing testable.
- **Behavior → Examples, row "All four sections filled, penalty score 85":** this row is hypothetical (no concrete CV content) and is mixed in with rows derived from real inputs. It can't be used as a test case unless it is marked as illustrative.
- **Acceptance → "The issues list, counts and bullet hints are identical to before this change for any CV":** this is clear as an intent, but it is not linked to a concrete test. It is presumably covered by the existing rule specs passing unchanged.

#### Invented or Unsupported Requirements

None. The PO answers or the task text back all the decisions (contact = name + email, experience = title or bullet, equal all-or-nothing weighting, bands unchanged). "No completeness value is added to the report" is an out-of-scope limit, not a new requirement.

### Assumptions Detected

| # | Assumption | Explicitly stated? |
| --- | --- | --- |
| 1 | Contact filled = name + email; experience filled = title or a non-blank bullet; equal all-or-nothing weighting; band thresholds unchanged | Yes (Assumptions, confirmed by PO) |
| 2 | Summary filled = non-blank summary; skills filled = at least one non-blank skill (match `summary.missing` / `skills.missing`) | Yes |
| 3 | Final score uses `Math.round` once on the product; `calculateScore()` keeps its own rounding | Yes (Assumptions + Edge Cases) |
| 4 | A CV with content but no filled key section scores 0 (accepted) | Yes |
| 5 | An invalid email counts as contact filled | Yes (Behavior table) |
| 6 | Only the four key sections count; education, projects, languages, certifications and `other` are excluded | Yes (Out of scope), and the task implies it |
| 7 | The `isCvEmpty` helper and its spec are kept | **No.** Implied only by Acceptance ("`is-cv-empty.spec.ts` stays unchanged"), while Behavior says the guard is optional |
| 8 | Strict monotonic increase is not guaranteed, which softens the task's "rise steadily" | Yes (Edge Cases), but not presented as a deviation from the task wording |
| 9 | No UI changes needed, because the panel and aria-label read `healthReport().score` / `band` | Yes (Context) |

### Recommendation

- **Proceed as-is.** Findings 1, 2 and 4 can be settled in the implementation plan (`/plan`). Finding 3 is a known trade-off the PO accepted with the clarification answers. If you want the spec to be fully self-contained first, make a small revision for findings 1 and 2.
