import type { CvStructuredData } from '@opticv/datatypes';

export type CvHealthSeverity = 'critical' | 'warning' | 'tip';

export type CvHealthSection =
  | 'contact'
  | 'summary'
  | 'experience'
  | 'education'
  | 'skills'
  | 'format';

export type BuilderSectionId =
  | 'contact'
  | 'summary'
  | 'experience'
  | 'education'
  | 'skills'
  | 'certifications'
  | 'projects'
  | 'languages'
  | 'other';

export interface CvHealthIssue {
  ruleId: string;
  key: string;
  severity: CvHealthSeverity;
  section: CvHealthSection;
  focusSection: BuilderSectionId | null;
  fieldId: string | null;
  message: string;
}

export type BulletBadge =
  | 'no-metric'
  | 'weak-opening'
  | 'too-short'
  | 'too-long';

export interface BulletHint {
  wordCount: number;
  badges: BulletBadge[];
}

export type CvHealthBand = 'needs-work' | 'good-start' | 'strong';

export interface CvHealthReport {
  score: number;
  band: CvHealthBand;
  issues: CvHealthIssue[];
  counts: Record<CvHealthSeverity, number>;
  englishRulesApplied: boolean;
  summaryWordCount: number;
  bulletHints: Record<string, BulletHint>;
}

export interface YearMonth {
  year: number;
  month: number;
}

export interface AnalyzeCvOptions {
  pageCount: number | null;
  today: YearMonth;
}

export interface RuleContext {
  cv: CvStructuredData;
  options: AnalyzeCvOptions;
  english: boolean;
}

export type CvHealthRule = (ctx: RuleContext) => CvHealthIssue[];
