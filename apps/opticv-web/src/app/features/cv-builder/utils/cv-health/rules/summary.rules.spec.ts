import { perfectCv, ruleContext } from '../cv-health.fixtures';
import { summaryRules, usesFirstPerson } from './summary.rules';

function withSummary(summary: string | null) {
  return { ...perfectCv(), summary };
}

function wordsOf(count: number): string {
  return Array.from({ length: count }, () => 'word').join(' ');
}

describe('summaryRules', () => {
  it('returns no issues for a 40–90 word summary', () => {
    expect(summaryRules(ruleContext(perfectCv()))).toEqual([]);
  });

  it('reports a missing summary as a warning', () => {
    const issues = summaryRules(ruleContext(withSummary('  ')));
    expect(issues.map((i) => [i.ruleId, i.severity, i.fieldId])).toEqual([
      ['summary.missing', 'warning', 'summary-text'],
    ]);
  });

  it('reports a short summary as a tip', () => {
    const issues = summaryRules(ruleContext(withSummary(wordsOf(39))));
    expect(issues.map((i) => [i.ruleId, i.severity])).toEqual([
      ['summary.too-short', 'tip'],
    ]);
  });

  it('reports a long summary as a warning', () => {
    expect(summaryRules(ruleContext(withSummary(wordsOf(90))))).toEqual([]);
    const issues = summaryRules(ruleContext(withSummary(wordsOf(91))));
    expect(issues.map((i) => [i.ruleId, i.severity])).toEqual([
      ['summary.too-long', 'warning'],
    ]);
  });

  it('flags first-person wording only when English rules apply', () => {
    const summary = `I'm an engineer. ${wordsOf(45)}`;
    expect(
      summaryRules(ruleContext(withSummary(summary))).map((i) => i.ruleId),
    ).toEqual(['summary.first-person']);
    expect(
      summaryRules(ruleContext(withSummary(summary), { english: false })),
    ).toEqual([]);
  });
});

describe('usesFirstPerson', () => {
  it.each([
    'I build apps',
    "I'm a developer",
    'Passionate about my craft',
    'Contact me',
    'My focus',
  ])('detects "%s"', (text) => expect(usesFirstPerson(text)).toBe(true));

  it.each([
    'Interface design',
    'measurable impact',
    'mentoring teams',
    'i build apps',
    'IT specialist',
  ])('ignores "%s"', (text) => expect(usesFirstPerson(text)).toBe(false));
});
