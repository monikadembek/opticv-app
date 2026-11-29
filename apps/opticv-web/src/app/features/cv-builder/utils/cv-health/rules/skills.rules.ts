import { SKILLS_MAX, SKILLS_MIN } from '../cv-health.constants';
import type {
  CvHealthIssue,
  CvHealthRule,
  CvHealthSeverity,
} from '../cv-health.types';
import { SKILLS_FIELD_ID } from '../field-ids';
import { isBlank } from '../text-utils';
import { createIssue } from './create-issue';

function skillsIssue(
  ruleId: string,
  severity: CvHealthSeverity,
  message: string,
  path = 'skills',
): CvHealthIssue {
  return createIssue({
    ruleId,
    severity,
    section: 'skills',
    focusSection: 'skills',
    fieldId: SKILLS_FIELD_ID,
    message,
    path,
  });
}

export const skillsRules: CvHealthRule = ({ cv }) => {
  const skills = cv.skills
    .map((skill) => skill.trim())
    .filter((skill) => !isBlank(skill));

  if (skills.length === 0) {
    return [skillsIssue('skills.missing', 'warning', 'Add your key skills.')];
  }

  const issues: CvHealthIssue[] = [];
  if (skills.length < SKILLS_MIN) {
    issues.push(
      skillsIssue(
        'skills.too-few',
        'tip',
        `Add more skills; ${SKILLS_MIN}–${SKILLS_MAX} works well for ATS.`,
      ),
    );
  } else if (skills.length > SKILLS_MAX) {
    issues.push(
      skillsIssue(
        'skills.too-many',
        'tip',
        `Trim your skills list to the ${SKILLS_MAX} most relevant.`,
      ),
    );
  }

  const seen = new Map<string, string>();
  const reported = new Set<string>();
  for (const skill of skills) {
    const normalized = skill.toLowerCase();
    const first = seen.get(normalized);
    if (first === undefined) {
      seen.set(normalized, skill);
    } else if (!reported.has(normalized)) {
      reported.add(normalized);
      issues.push(
        skillsIssue(
          'skills.duplicate',
          'warning',
          `"${first}" is listed more than once.`,
          `skills.${normalized}`,
        ),
      );
    }
  }

  return issues;
};
