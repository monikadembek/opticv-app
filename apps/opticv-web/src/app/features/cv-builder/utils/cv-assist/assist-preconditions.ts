import { CV_ASSIST_LIMITS, type CvStructuredData } from '@opticv/datatypes';
import { isBlank, wordCount } from '../cv-health/text-utils';

export function canImproveBullet(text: string | null | undefined): boolean {
  return wordCount(text) >= CV_ASSIST_LIMITS.minBulletWords;
}

export function canWriteSummary(cv: CvStructuredData): boolean {
  return (
    cv.experience.some((item) => !isBlank(item.title)) ||
    cv.skills.some((skill) => !isBlank(skill))
  );
}

export function canSuggestSkills(cv: CvStructuredData): boolean {
  return cv.experience.some((item) =>
    (item.bullets ?? []).some((bullet) => !isBlank(bullet)),
  );
}
