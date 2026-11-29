import { SUMMARY_MAX_WORDS, SUMMARY_MIN_WORDS } from '../cv-health.constants';
import type {
  CvHealthIssue,
  CvHealthRule,
  CvHealthSeverity,
} from '../cv-health.types';
import { SUMMARY_FIELD_ID } from '../field-ids';
import { wordCount } from '../text-utils';
import { createIssue } from './create-issue';

const FIRST_PERSON_PATTERN =
  /(?<![\p{L}'’])(?:I(?:['’]m)?|[Mm]e|[Mm]y)(?![\p{L}'’])/u;

function summaryIssue(
  ruleId: string,
  severity: CvHealthSeverity,
  message: string,
): CvHealthIssue {
  return createIssue({
    ruleId,
    severity,
    section: 'summary',
    focusSection: 'summary',
    fieldId: SUMMARY_FIELD_ID,
    message,
    path: 'summary',
  });
}

export function usesFirstPerson(text: string): boolean {
  return FIRST_PERSON_PATTERN.test(text);
}

export const summaryRules: CvHealthRule = ({ cv, english }) => {
  const summary = cv.summary ?? '';
  const count = wordCount(summary);

  if (count === 0) {
    return [
      summaryIssue(
        'summary.missing',
        'warning',
        `Add a short professional summary (${SUMMARY_MIN_WORDS}–${SUMMARY_MAX_WORDS} words).`,
      ),
    ];
  }

  const issues: CvHealthIssue[] = [];
  if (count < SUMMARY_MIN_WORDS) {
    issues.push(
      summaryIssue(
        'summary.too-short',
        'tip',
        `Your summary is short; aim for ${SUMMARY_MIN_WORDS}–${SUMMARY_MAX_WORDS} words.`,
      ),
    );
  } else if (count > SUMMARY_MAX_WORDS) {
    issues.push(
      summaryIssue(
        'summary.too-long',
        'warning',
        `Your summary is long; keep it to ${SUMMARY_MIN_WORDS}–${SUMMARY_MAX_WORDS} words.`,
      ),
    );
  }

  if (english && usesFirstPerson(summary)) {
    issues.push(
      summaryIssue(
        'summary.first-person',
        'tip',
        'Write your summary without "I" / "my".',
      ),
    );
  }

  return issues;
};
