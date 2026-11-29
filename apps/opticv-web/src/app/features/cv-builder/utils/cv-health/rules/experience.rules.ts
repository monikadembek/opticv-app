import type { CvExperienceItem } from '@opticv/datatypes';
import {
  BULLET_MAX_WORDS,
  BULLET_MIN_WORDS,
  OLDER_ROLE_MAX_BULLETS,
  RECENT_ROLE_COUNT,
  RECENT_ROLE_MAX_BULLETS,
  RECENT_ROLE_MIN_BULLETS,
} from '../cv-health.constants';
import type { CvHealthIssue, CvHealthRule } from '../cv-health.types';
import { bulletFieldId, experienceFieldId } from '../field-ids';
import { firstWord, isBlank } from '../text-utils';
import { analyzeBullet } from './bullet-analysis';
import { createIssue, type IssueInput } from './create-issue';

type ExperienceIssueInput = Omit<IssueInput, 'section' | 'focusSection'>;

function experienceIssue(input: ExperienceIssueInput): CvHealthIssue {
  return createIssue({
    ...input,
    section: 'experience',
    focusSection: 'experience',
  });
}

function hasBulletCountIssue(index: number, filledCount: number): boolean {
  if (index < RECENT_ROLE_COUNT) {
    return (
      filledCount < RECENT_ROLE_MIN_BULLETS ||
      filledCount > RECENT_ROLE_MAX_BULLETS
    );
  }
  return filledCount > OLDER_ROLE_MAX_BULLETS;
}

function itemIssues(
  item: CvExperienceItem,
  index: number,
  english: boolean,
): CvHealthIssue[] {
  const issues: CvHealthIssue[] = [];
  const number = index + 1;
  const path = `experience[${index}]`;
  const titleFieldId = experienceFieldId('title', index);

  if (isBlank(item.title)) {
    issues.push(
      experienceIssue({
        ruleId: 'experience.title-missing',
        severity: 'warning',
        fieldId: titleFieldId,
        message: `Add a job title to experience ${number}.`,
        path,
      }),
    );
  }

  if (isBlank(item.company)) {
    issues.push(
      experienceIssue({
        ruleId: 'experience.company-missing',
        severity: 'warning',
        fieldId: experienceFieldId('company', index),
        message: `Add a company to experience ${number}.`,
        path,
      }),
    );
  }

  const bullets = item.bullets ?? [];
  const filled = bullets.filter((bullet) => !isBlank(bullet));

  if (filled.length === 0) {
    issues.push(
      experienceIssue({
        ruleId: 'experience.no-bullets',
        severity: 'warning',
        fieldId: titleFieldId,
        message: 'Add bullet points describing your achievements.',
        path,
      }),
    );
  } else if (hasBulletCountIssue(index, filled.length)) {
    issues.push(
      experienceIssue({
        ruleId: 'experience.bullet-count',
        severity: 'tip',
        fieldId: titleFieldId,
        message: `Recent roles work best with ${RECENT_ROLE_MIN_BULLETS}–${RECENT_ROLE_MAX_BULLETS} bullets; older roles with up to ${OLDER_ROLE_MAX_BULLETS}.`,
        path,
      }),
    );
  }

  if (english) {
    const openings = new Map<string, number>();
    for (const bullet of filled) {
      const word = firstWord(bullet);
      if (word.length > 0) openings.set(word, (openings.get(word) ?? 0) + 1);
    }
    for (const [word, count] of openings) {
      if (count < 2) continue;
      issues.push(
        experienceIssue({
          ruleId: 'experience.repeated-verb',
          severity: 'tip',
          fieldId: titleFieldId,
          message: `Vary how your bullets start; "${word}" is used ${count} times.`,
          path: `${path}.opening.${word}`,
        }),
      );
    }
  }

  bullets.forEach((bullet, bulletIndex) => {
    issues.push(...bulletIssues(bullet, index, bulletIndex, english));
  });

  return issues;
}

function bulletIssues(
  bullet: string,
  index: number,
  bulletIndex: number,
  english: boolean,
): CvHealthIssue[] {
  const fieldId = bulletFieldId(index, bulletIndex);
  const path = `experience[${index}].bullets[${bulletIndex}]`;

  if (isBlank(bullet)) {
    return [
      experienceIssue({
        ruleId: 'bullet.empty',
        severity: 'tip',
        fieldId,
        message: 'Fill in or remove the empty bullet point.',
        path,
      }),
    ];
  }

  const analysis = analyzeBullet(bullet, english);
  const issues: CvHealthIssue[] = [];

  if (analysis.noMetric) {
    issues.push(
      experienceIssue({
        ruleId: 'bullet.no-metric',
        severity: 'warning',
        fieldId,
        message: 'Add a number to show impact (%, time, money, scale).',
        path,
      }),
    );
  }
  if (analysis.tooShort) {
    issues.push(
      experienceIssue({
        ruleId: 'bullet.too-short',
        severity: 'tip',
        fieldId,
        message: `This bullet is very short (under ${BULLET_MIN_WORDS} words); add context or results.`,
        path,
      }),
    );
  }
  if (analysis.tooLong) {
    issues.push(
      experienceIssue({
        ruleId: 'bullet.too-long',
        severity: 'warning',
        fieldId,
        message: `This bullet is long (over ${BULLET_MAX_WORDS} words); keep it to 1–2 lines.`,
        path,
      }),
    );
  }
  if (analysis.weakPhrase !== null) {
    issues.push(
      experienceIssue({
        ruleId: 'bullet.weak-phrase',
        severity: 'warning',
        fieldId,
        message: `Replace "${analysis.weakPhrase}" with a strong action verb.`,
        path,
      }),
    );
  }
  if (analysis.noActionVerb) {
    issues.push(
      experienceIssue({
        ruleId: 'bullet.no-action-verb',
        severity: 'tip',
        fieldId,
        message: 'Start with an action verb (e.g. Led, Built, Reduced).',
        path,
      }),
    );
  }

  return issues;
}

function endingIssue(items: readonly CvExperienceItem[]): CvHealthIssue[] {
  const filled = items
    .flatMap((item) => item.bullets ?? [])
    .filter((bullet) => !isBlank(bullet))
    .map((bullet) => bullet.trim());
  const withPeriod = filled.some((bullet) => bullet.endsWith('.'));
  const withoutPeriod = filled.some((bullet) => !bullet.endsWith('.'));
  if (!withPeriod || !withoutPeriod) return [];
  return [
    createIssue({
      ruleId: 'bullet.ending-inconsistent',
      severity: 'tip',
      section: 'experience',
      focusSection: null,
      fieldId: null,
      message:
        'End all bullets the same way (all with or all without a period).',
      path: 'cv',
    }),
  ];
}

export const experienceRules: CvHealthRule = ({ cv, english }) => {
  if (cv.experience.length === 0) {
    return [
      experienceIssue({
        ruleId: 'experience.missing',
        severity: 'critical',
        fieldId: null,
        message: 'Add at least one work experience entry.',
        path: 'experience',
      }),
    ];
  }

  return [
    ...cv.experience.flatMap((item, index) => itemIssues(item, index, english)),
    ...endingIssue(cv.experience),
  ];
};
