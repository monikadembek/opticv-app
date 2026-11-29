import type { CvEducationItem, CvExperienceItem } from '@opticv/datatypes';
import { MAX_GAP_MONTHS } from '../cv-health.constants';
import type {
  CvHealthIssue,
  CvHealthRule,
  YearMonth,
} from '../cv-health.types';
import { compareYearMonth, monthsBetween, parseCvDate } from '../date-parsing';
import { educationFieldId, experienceFieldId } from '../field-ids';
import { isBlank } from '../text-utils';
import { createIssue } from './create-issue';

interface DatedRole {
  item: CvExperienceItem;
  index: number;
  start: YearMonth;
  end: YearMonth | null;
}

function roleLabel(role: DatedRole): string {
  const title = role.item.title?.trim();
  const company = role.item.company?.trim();
  if (title && company) return `${title} at ${company}`;
  return title || company || `experience ${role.index + 1}`;
}

function experienceDateIssues(
  items: readonly CvExperienceItem[],
  today: YearMonth,
): CvHealthIssue[] {
  const issues: CvHealthIssue[] = [];

  items.forEach((item, index) => {
    const start = parseCvDate(item.startDate, 'start', today);
    const end = parseCvDate(item.endDate, 'end', today);
    const path = `experience[${index}]`;

    if (!item.current && start && end && compareYearMonth(end, start) < 0) {
      issues.push(
        createIssue({
          ruleId: 'dates.end-before-start',
          severity: 'warning',
          section: 'experience',
          focusSection: 'experience',
          fieldId: experienceFieldId('end', index),
          message: 'End date is before start date.',
          path,
        }),
      );
    }

    if (item.current && !isBlank(item.endDate)) {
      issues.push(
        createIssue({
          ruleId: 'dates.current-with-end-date',
          severity: 'tip',
          section: 'experience',
          focusSection: 'experience',
          // The end-date input is disabled while the role is current, so focus the checkbox instead.
          fieldId: experienceFieldId('current', index),
          message: 'This role is marked as current but has an end date.',
          path,
        }),
      );
    }
  });

  return issues;
}

function educationDateIssues(
  items: readonly CvEducationItem[],
  today: YearMonth,
): CvHealthIssue[] {
  return items.flatMap((item, index) => {
    const start = parseCvDate(item.startDate, 'start', today);
    const end = parseCvDate(item.endDate, 'end', today);
    if (!start || !end || compareYearMonth(end, start) >= 0) return [];
    return [
      createIssue({
        ruleId: 'dates.end-before-start',
        severity: 'warning',
        section: 'education',
        focusSection: 'education',
        fieldId: educationFieldId('end', index),
        message: 'End date is before start date.',
        path: `education[${index}]`,
      }),
    ];
  });
}

function datedRoles(
  items: readonly CvExperienceItem[],
  today: YearMonth,
): DatedRole[] {
  return items.flatMap((item, index) => {
    const start = parseCvDate(item.startDate, 'start', today);
    if (!start) return [];
    const end = item.current ? today : parseCvDate(item.endDate, 'end', today);
    return [{ item, index, start, end }];
  });
}

function orderIssues(roles: readonly DatedRole[]): CvHealthIssue[] {
  const outOfOrder = roles.some(
    (role, k) => k > 0 && compareYearMonth(roles[k - 1].start, role.start) < 0,
  );
  if (!outOfOrder) return [];
  return [
    createIssue({
      ruleId: 'dates.not-reverse-chronological',
      severity: 'warning',
      section: 'experience',
      focusSection: 'experience',
      fieldId: experienceFieldId('start', 0),
      message: 'List your experience from most recent to oldest.',
      path: 'experience',
    }),
  ];
}

function gapIssues(roles: readonly DatedRole[]): CvHealthIssue[] {
  const sorted = [...roles].sort((a, b) => compareYearMonth(a.start, b.start));
  const issues: CvHealthIssue[] = [];
  let latest: DatedRole | null = null;

  for (const [k, role] of sorted.entries()) {
    const previous = k > 0 ? sorted[k - 1] : null;
    if (previous?.end && latest?.end) {
      const gap = monthsBetween(latest.end, role.start) - 1;
      if (gap > MAX_GAP_MONTHS) {
        issues.push(
          createIssue({
            ruleId: 'dates.gap',
            severity: 'tip',
            section: 'experience',
            focusSection: 'experience',
            fieldId: experienceFieldId('start', role.index),
            message: `There is a ${gap}-month gap between ${roleLabel(latest)} and ${roleLabel(role)}.`,
            path: `experience[${latest.index}]-experience[${role.index}]`,
          }),
        );
      }
    }
    if (
      role.end &&
      (!latest?.end || compareYearMonth(role.end, latest.end) > 0)
    ) {
      latest = role;
    }
  }

  return issues;
}

export const dateRules: CvHealthRule = ({ cv, options }) => {
  const roles = datedRoles(cv.experience, options.today);
  const chronologyIssues =
    roles.length >= 2 ? [...orderIssues(roles), ...gapIssues(roles)] : [];

  return [
    ...experienceDateIssues(cv.experience, options.today),
    ...chronologyIssues,
    ...educationDateIssues(cv.education, options.today),
  ];
};
