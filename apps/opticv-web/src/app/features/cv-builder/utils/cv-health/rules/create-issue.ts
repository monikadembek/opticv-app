import type { CvHealthIssue } from '../cv-health.types';

export type IssueInput = Omit<CvHealthIssue, 'key'> & { path: string };

export function createIssue({ path, ...issue }: IssueInput): CvHealthIssue {
  return { ...issue, key: `${issue.ruleId}:${path}` };
}
