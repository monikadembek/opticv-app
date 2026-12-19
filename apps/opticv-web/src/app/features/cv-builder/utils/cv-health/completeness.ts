import type { CvStructuredData } from '@opticv/datatypes';
import { isBlank } from './text-utils';

type SectionPredicate = (cv: CvStructuredData) => boolean;

export function isContactFilled(cv: CvStructuredData): boolean {
  return !isBlank(cv.contact.name) && !isBlank(cv.contact.email);
}

export function isSummaryFilled(cv: CvStructuredData): boolean {
  return !isBlank(cv.summary);
}

export function isExperienceFilled(cv: CvStructuredData): boolean {
  return cv.experience.some(
    (item) =>
      !isBlank(item.title) ||
      (item.bullets ?? []).some((bullet) => !isBlank(bullet)),
  );
}

export function isSkillsFilled(cv: CvStructuredData): boolean {
  return cv.skills.some((skill) => !isBlank(skill));
}

const KEY_SECTIONS: readonly SectionPredicate[] = [
  isContactFilled,
  isSummaryFilled,
  isExperienceFilled,
  isSkillsFilled,
];

export function completenessRatio(cv: CvStructuredData): number {
  const filled = KEY_SECTIONS.filter((isFilled) => isFilled(cv)).length;
  return filled / KEY_SECTIONS.length;
}
