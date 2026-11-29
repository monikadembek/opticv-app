import type { CvHealthIssue, CvHealthSeverity } from './cv-health.types';
import {
  calculateScore,
  ringCircumference,
  ringDash,
  scoreBand,
} from './score';

function issue(
  ruleId: string,
  severity: CvHealthSeverity,
  n = 0,
): CvHealthIssue {
  return {
    ruleId,
    key: `${ruleId}:${n}`,
    severity,
    section: 'contact',
    focusSection: null,
    fieldId: null,
    message: '',
  };
}

describe('calculateScore', () => {
  it('returns 100 with no issues', () => {
    expect(calculateScore([])).toBe(100);
  });

  it('subtracts 15 / 5 / 2 per critical / warning / tip', () => {
    expect(
      calculateScore([
        issue('a', 'critical'),
        issue('b', 'warning'),
        issue('c', 'tip'),
      ]),
    ).toBe(78);
  });

  it('caps the penalty of one rule at 15', () => {
    const many = Array.from({ length: 10 }, (_, n) =>
      issue('bullet.no-metric', 'warning', n),
    );
    expect(calculateScore(many)).toBe(85);
  });

  it('clamps at 0', () => {
    const issues = Array.from({ length: 10 }, (_, n) =>
      issue(`rule-${n}`, 'critical'),
    );
    expect(calculateScore(issues)).toBe(0);
  });
});

describe('scoreBand', () => {
  it.each([
    [0, 'needs-work'],
    [49, 'needs-work'],
    [50, 'good-start'],
    [79, 'good-start'],
    [80, 'strong'],
    [100, 'strong'],
  ] as const)('maps %i to %s', (score, band) => {
    expect(scoreBand(score)).toBe(band);
  });
});

describe('ring helpers', () => {
  it('computes the circumference and dash length', () => {
    expect(ringCircumference(22)).toBeCloseTo(2 * Math.PI * 22);
    expect(ringDash(50, 22)).toBeCloseTo(Math.PI * 22);
    expect(ringDash(0, 22)).toBe(0);
    expect(ringDash(150, 22)).toBeCloseTo(ringCircumference(22));
  });
});
