import type { CvStructuredData } from '@opticv/datatypes';
import { completenessRatio } from './completeness';
import { SECTION_ORDER, SEVERITY_ORDER } from './cv-health.constants';
import type {
  AnalyzeCvOptions,
  BulletBadge,
  BulletHint,
  CvHealthIssue,
  CvHealthReport,
  CvHealthRule,
  RuleContext,
} from './cv-health.types';
import { bulletFieldId } from './field-ids';
import { isCvEmpty } from './is-cv-empty';
import { collectWritingText, isLikelyEnglish } from './language-detection';
import { analyzeBullet } from './rules/bullet-analysis';
import { contactRules } from './rules/contact.rules';
import { dateRules } from './rules/dates.rules';
import { experienceRules } from './rules/experience.rules';
import { formatRules } from './rules/format.rules';
import { skillsRules } from './rules/skills.rules';
import { summaryRules } from './rules/summary.rules';
import { calculateScore, scoreBand } from './score';
import { isBlank, wordCount } from './text-utils';

const RULES: readonly CvHealthRule[] = [
  contactRules,
  summaryRules,
  experienceRules,
  dateRules,
  skillsRules,
  formatRules,
];

function sortIssues(issues: CvHealthIssue[]): CvHealthIssue[] {
  return [...issues].sort(
    (a, b) =>
      SECTION_ORDER.indexOf(a.section) - SECTION_ORDER.indexOf(b.section) ||
      SEVERITY_ORDER.indexOf(a.severity) - SEVERITY_ORDER.indexOf(b.severity),
  );
}

function buildBulletHints(
  cv: CvStructuredData,
  english: boolean,
): Record<string, BulletHint> {
  const hints: Record<string, BulletHint> = {};
  cv.experience.forEach((item, index) => {
    (item.bullets ?? []).forEach((bullet, bulletIndex) => {
      if (isBlank(bullet)) return;
      const analysis = analyzeBullet(bullet, english);
      const badges: BulletBadge[] = [];
      if (analysis.noMetric) badges.push('no-metric');
      if (analysis.weakPhrase !== null) badges.push('weak-opening');
      if (analysis.tooShort) badges.push('too-short');
      if (analysis.tooLong) badges.push('too-long');
      hints[bulletFieldId(index, bulletIndex)] = {
        wordCount: analysis.wordCount,
        badges,
      };
    });
  });
  return hints;
}

export function analyzeCv(
  cv: CvStructuredData,
  options: AnalyzeCvOptions,
): CvHealthReport {
  const english = isLikelyEnglish(collectWritingText(cv));
  const context: RuleContext = { cv, options, english };
  const issues = sortIssues(RULES.flatMap((rule) => rule(context)));
  const score = isCvEmpty(cv)
    ? 0
    : Math.round(calculateScore(issues) * completenessRatio(cv));

  return {
    score,
    band: scoreBand(score),
    issues,
    counts: {
      critical: issues.filter((issue) => issue.severity === 'critical').length,
      warning: issues.filter((issue) => issue.severity === 'warning').length,
      tip: issues.filter((issue) => issue.severity === 'tip').length,
    },
    englishRulesApplied: english,
    summaryWordCount: wordCount(cv.summary),
    bulletHints: buildBulletHints(cv, english),
  };
}
