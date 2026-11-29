import type { CvHealthSection, CvHealthSeverity } from './cv-health.types';

export const SUMMARY_MIN_WORDS = 40;
export const SUMMARY_MAX_WORDS = 90;

export const BULLET_MIN_WORDS = 8;
export const BULLET_MAX_WORDS = 35;

export const RECENT_ROLE_COUNT = 2;
export const RECENT_ROLE_MIN_BULLETS = 3;
export const RECENT_ROLE_MAX_BULLETS = 6;
export const OLDER_ROLE_MAX_BULLETS = 4;

export const SKILLS_MIN = 6;
export const SKILLS_MAX = 25;

export const MAX_GAP_MONTHS = 6;

export const MAX_PAGES = 2;

export const LANGUAGE_DETECTION_MIN_WORDS = 20;
export const ENGLISH_STOPWORD_RATIO_THRESHOLD = 0.06;

export const SEVERITY_PENALTY: Record<CvHealthSeverity, number> = {
  critical: 15,
  warning: 5,
  tip: 2,
};
export const MAX_PENALTY_PER_RULE = 15;

export const NEEDS_WORK_MAX_SCORE = 49;
export const GOOD_START_MAX_SCORE = 79;

export const SECTION_ORDER: readonly CvHealthSection[] = [
  'contact',
  'summary',
  'experience',
  'education',
  'skills',
  'format',
];

export const SEVERITY_ORDER: readonly CvHealthSeverity[] = [
  'critical',
  'warning',
  'tip',
];
