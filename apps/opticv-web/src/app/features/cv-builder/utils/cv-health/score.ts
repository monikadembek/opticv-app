import {
  GOOD_START_MAX_SCORE,
  MAX_PENALTY_PER_RULE,
  NEEDS_WORK_MAX_SCORE,
  SEVERITY_PENALTY,
} from './cv-health.constants';
import type { CvHealthBand, CvHealthIssue } from './cv-health.types';

export function calculateScore(issues: readonly CvHealthIssue[]): number {
  const penaltyByRule = new Map<string, number>();
  for (const issue of issues) {
    const current = penaltyByRule.get(issue.ruleId) ?? 0;
    penaltyByRule.set(
      issue.ruleId,
      Math.min(
        MAX_PENALTY_PER_RULE,
        current + SEVERITY_PENALTY[issue.severity],
      ),
    );
  }
  let total = 0;
  for (const penalty of penaltyByRule.values()) total += penalty;
  return Math.round(Math.min(100, Math.max(0, 100 - total)));
}

export function scoreBand(score: number): CvHealthBand {
  if (score <= NEEDS_WORK_MAX_SCORE) return 'needs-work';
  if (score <= GOOD_START_MAX_SCORE) return 'good-start';
  return 'strong';
}

export function ringCircumference(radius: number): number {
  return 2 * Math.PI * radius;
}

export function ringDash(score: number, radius: number): number {
  const ratio = Math.min(100, Math.max(0, score)) / 100;
  return ratio * ringCircumference(radius);
}
