Task 147. CV Builder health score should reflect how complete the CV is

Description:

The CV health score in CV Builder only counts problems (it starts at 100 and subtracts penalties), so it doesn't show how complete the CV is. A CV with only name, email and phone filled in scores 71/100 ("Good start"), even though summary, experience and skills are all missing. A missing section costs the same as a single small mistake: summary and skills missing are only warnings (-5 each), and experience missing is critical but capped at -15 per rule.

Task 146 only special-cased a completely empty CV (score 0). This task changes how partly filled CVs are scored.

- Change the scoring so that completeness affects it: multiply the current penalty-based score by the share of key sections that are filled (contact, summary, experience, skills).
  - e.g. contact filled and the other three empty: 71 × ¼ ≈ 18/100
  - the score should rise steadily as sections are filled; a complete CV with no issues still scores 100/100
  - an empty CV stays at 0/100 (task 146)
- The existing checks, issues list and severities stay as they are; only the score calculation changes
- To decide in the spec: what counts as a "filled" section (e.g. contact = name + email? experience = at least one entry with a title or bullets?) and whether sections are weighted equally
- Scores for partly filled CVs will change; band thresholds (Needs work ≤ 49, Good start ≤ 79, Strong) may need to be reviewed
- Update the unit tests in `utils/cv-health` and the CV Builder health tests