# Specification Review — Task 140: cv-builder-limits-check

### Summary

- Overall assessment: **PASS WITH ISSUES**
- Justification: The spec covers all five requirements from the raw task, and it applies the four clarification answers correctly, including the backend stored-CV check the user approved. Code references were checked against the repo and are accurate: `createManualCv` has no `maxStoredCvs` check, the interceptor already handles `CV_LIMIT_EXCEEDED`, and `pricing.spec.ts` hardcodes 5/10. There are no critical issues. A few sections are hedged or underspecified, mainly around timing of the entry-time limit check and how the builder's load states are detected, so the developer would have to guess some details.

### Findings

#### Critical Issues

None.

#### Non-Critical Issues

1. **Behavior §7: stale data on entry.** The spec says to call `planUsageStore.reload()` on init and to show a loading state while there is "no value yet". `UserSettingsApiService.usageStatus` is an `httpResource`, and `reload()` keeps the previous value while it reloads (status `reloading`). If the user came from the dashboard, a value already exists, so the "loading" state never shows. The block/allow decision is then made on stale data until the reload finishes, which can cause a flicker or a briefly wrong state. The spec should say whether the builder waits for the reload to finish, or accepts the cached value.
2. **Behavior §7: one-time check vs reactive check.** The raw task says to check the limit "at the beginning". The spec ties the panel to the reactive `isCvBuilderBlocked()` computed. If usage reloads while the form is open (e.g. after a successful save, before navigating away), the form could be swapped for the limit-reached panel mid-session. The spec should state whether the decision is a snapshot taken on entry or a live check.
3. **Behavior §5: `isUsageLoaded` "or equivalent".** §7 needs four states (loading / blocked / allowed / failed), but §5 defines only `isUsageLoaded`. Nothing in the store tells "failed" apart from "loading", so the fail-open path can't be implemented as written without guessing. The spec should name the store values needed for all four states.
4. **Behavior §8: hedged reload after create.** "Skip this if the dashboard's `ngOnInit` reload already covers it; confirm during implementation" leaves the decision to the implementer. `Dashboard.ngOnInit` does call `planUsageStore.reload()`, so this can be settled now.
5. **Behavior §3: hedged PostHog place union.** "`'usage_meter_cvs'` is removed if no longer used on the dashboard". After the meter is replaced it is no longer used there, so the condition is already known and should be stated plainly.
6. **Behavior §7: loading indicator not specified.** The spec doesn't say which component to use (PrimeNG `ProgressSpinner`, a skeleton, an existing app pattern) or what accessibility attributes it needs (`aria-busy` / `role="status"`).
7. **Behavior §4: settings section mixes period and non-period metrics.** With the heading "Current billing period", the "Stored CV documents" row is not a per-period metric. The spec leaves that row unchanged, which follows the task, but this inconsistency is worth noting. Free users also have no billing period. The user accepted the heading wording.
8. **Behavior §9: tier source inconsistency not mentioned.** `uploadCv` takes `maxStoredCvs` from the raw `subscription.tier`, while the new `createManualCv` check uses the effective tier. The spec's choice is correct and matches `getUsageStatus`. But the two backend checks can now disagree for e.g. a `PAST_DUE`/`CANCELED` paid subscription. The spec should state this inconsistency, even if fixing `uploadCv` stays out of scope.
9. **Behavior §9: concurrency not covered.** The count-then-consume sequence in `createManualCv` is not transactional, so two simultaneous creates at limit − 1 could both pass the stored-CV check. This follows the existing `uploadCv` pattern. The Edge Cases section should note it as an accepted limitation.

#### Unclear or Ambiguous Sections

- **Behavior §2:** the fallback to show "only the count `cvStore.cvList().length`" doesn't say whether the format changes (e.g. `3` vs `3 / –`). It also doesn't say whether `cvStore.cvList()` is guaranteed to be loaded at that point.
- **Behavior §6:** "e.g. via `aria-describedby` … or the wrapper's `aria-label`" gives two different accessibility approaches without choosing one. They behave differently for screen readers: one replaces the accessible name, the other describes the control.
- **Behavior §7:** "instead of the form, toolbar actions and preview" doesn't say whether the page header, title or back navigation stay visible.
- **Acceptance (DEV):** "Any tests or fixtures that hardcode 5/10 for these are updated" is open-ended. The known instance is `pricing.spec.ts:120,122` (`'5 CV uploads stored'`, `'10 CV uploads stored'`) and should be named explicitly.

#### Invented or Unsupported Requirements

None that are unsupported. Notes on items that go beyond the raw task text:

- **Backend `maxStoredCvs` check in `createManualCv` and stored-CV blocking in the UI:** not in the raw task, but explicitly approved in clarification #2.
- **Tooltip on the disabled button:** not in the raw task, approved in clarification #3.
- **New PostHog event places** (`usage_meter_cv_builder`, `cv_builder_limit_prompt`): not in the task. They follow existing conventions in `dashboard.ts` / `upload-cv.ts` and are listed under Assumptions.
- **Fail-open behavior when usage fails to load:** not in the task. A reasonable design choice, listed under Assumptions.
- **`planUsageStore.reload()` after a successful create (§8):** not in the task and currently hedged (see Non-Critical #4).

### Assumptions Detected

| # | Assumption | Explicitly stated? |
|---|------------|--------------------|
| 1 | "CVs stored" count means the server-side active count (`storedCvs.used`), not `cvStore.cvList().length` | Yes |
| 2 | CV_BUILDER meter label is "CVs built" | Yes |
| 3 | Heading rename is limited to the dashboard and settings pages | Yes |
| 4 | New PostHog places `usage_meter_cv_builder` and `cv_builder_limit_prompt` | Yes |
| 5 | Fail-open when usage status fails to load | Yes |
| 6 | Edit mode `/cv-builder/:id` is not limit-checked | Yes (Out of scope + §7) |
| 7 | CV_BUILDER messaging wins when both limits are reached | Yes (Edge Cases) |
| 8 | `features.CV_BUILDER` quota values stay the same | Yes (Scope) |
| 9 | Stats card falls back to `cvStore.cvList().length` while usage loads | **No**: only in Behavior §2, not in Assumptions |
| 10 | The button stays enabled while usage is loading | **No**: only in Behavior §6, not in Assumptions |
| 11 | The backend check uses the effective tier (unlike `uploadCv`) | **No**: implied in §9, the inconsistency isn't stated |
| 12 | `unsavedChangesGuard` never fires in blocked/loading states because `markAsSaved()` runs in create mode | Partially: stated as fact in §7, not listed as an assumption |
| 13 | The existing `CV_LIMIT_EXCEEDED` dialog copy ("Delete one or upgrade to add more") suits the builder context | **No**: implicit in §8 |
| 14 | `cvStore` / dashboard data is refreshed after create via the existing `syncCvStore()` + dashboard `ngOnInit` | **No**: implicit in §8 |

### Recommendation

- **Revise specification.** These are small, targeted revisions, mainly Non-Critical #1–#3, which affect how §7 is implemented. Settle the hedged statements in §3 and §8, choose one accessibility approach in §6, and move the implicit assumptions (#9–#14) into the Assumptions section. After that, implementation can proceed.
