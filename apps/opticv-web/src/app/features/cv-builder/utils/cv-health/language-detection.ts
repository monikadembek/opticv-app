import type { CvStructuredData } from '@opticv/datatypes';
import {
  ENGLISH_STOPWORD_RATIO_THRESHOLD,
  LANGUAGE_DETECTION_MIN_WORDS,
} from './cv-health.constants';
import { normalizeWord, words } from './text-utils';
import { ENGLISH_STOPWORDS } from './word-lists';

export function collectWritingText(cv: CvStructuredData): string {
  return [
    cv.summary ?? '',
    ...cv.experience.flatMap((item) => item.bullets ?? []),
  ].join(' ');
}

export function isLikelyEnglish(text: string): boolean {
  const normalized = words(text)
    .map(normalizeWord)
    .filter((word) => word.length > 0);
  if (normalized.length < LANGUAGE_DETECTION_MIN_WORDS) return true;
  const stopwordCount = normalized.filter((word) =>
    ENGLISH_STOPWORDS.has(word),
  ).length;
  return stopwordCount / normalized.length >= ENGLISH_STOPWORD_RATIO_THRESHOLD;
}
