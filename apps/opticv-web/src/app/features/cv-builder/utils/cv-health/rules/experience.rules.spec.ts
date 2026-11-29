import {
  emptyCv,
  experienceItem,
  perfectCv,
  ruleContext,
} from '../cv-health.fixtures';
import { analyzeBullet, findWeakPhrase, isActionVerb } from './bullet-analysis';
import { experienceRules } from './experience.rules';

const GOOD_BULLETS = [
  'Led a team of 6 engineers delivering a new payments platform',
  'Reduced page load time by 45% by introducing server-side rendering',
  'Built 12 reusable UI components adopted across 4 product teams',
];

function cvWith(...items: ReturnType<typeof experienceItem>[]) {
  return { ...perfectCv(), experience: items };
}

function ruleIds(cv: ReturnType<typeof perfectCv>, english = true): string[] {
  return experienceRules(ruleContext(cv, { english })).map((i) => i.ruleId);
}

describe('experienceRules', () => {
  it('returns no issues for well-written experience', () => {
    expect(experienceRules(ruleContext(perfectCv()))).toEqual([]);
  });

  it('reports missing experience as critical with no field to focus', () => {
    const [issue] = experienceRules(ruleContext(emptyCv()));
    expect(issue).toMatchObject({
      ruleId: 'experience.missing',
      severity: 'critical',
      section: 'experience',
      focusSection: 'experience',
      fieldId: null,
    });
  });

  it('reports a missing title and company', () => {
    const issues = experienceRules(
      ruleContext(
        cvWith(
          experienceItem({ title: null, company: ' ', bullets: GOOD_BULLETS }),
        ),
      ),
    );
    expect(issues.map((i) => [i.ruleId, i.fieldId])).toEqual([
      ['experience.title-missing', 'exp-title-0'],
      ['experience.company-missing', 'exp-company-0'],
    ]);
  });

  it('reports no bullets without also reporting the bullet count', () => {
    expect(ruleIds(cvWith(experienceItem({ bullets: [] })))).toEqual([
      'experience.no-bullets',
    ]);
  });

  it('checks bullet counts for recent and older roles', () => {
    const tooFewRecent = cvWith(
      experienceItem({ bullets: GOOD_BULLETS.slice(0, 2) }),
    );
    expect(ruleIds(tooFewRecent)).toContain('experience.bullet-count');

    const older = experienceItem({
      bullets: [...GOOD_BULLETS, ...GOOD_BULLETS.slice(0, 2)].map(
        (b, n) => `${b} ${n}`,
      ),
    });
    const threeRoles = cvWith(
      experienceItem({ bullets: GOOD_BULLETS }),
      experienceItem({ bullets: GOOD_BULLETS }),
      older,
    );
    const countIssues = experienceRules(ruleContext(threeRoles)).filter(
      (i) => i.ruleId === 'experience.bullet-count',
    );
    expect(countIssues.map((i) => i.fieldId)).toEqual(['exp-title-2']);
  });

  it('reports repeated opening verbs only for English CVs', () => {
    const cv = cvWith(
      experienceItem({
        bullets: [
          'Led a team of 6 engineers delivering a new payments platform',
          'Led the migration of 40 services to a new cloud provider',
          'Built 12 reusable UI components adopted across 4 product teams',
        ],
      }),
    );
    const issue = experienceRules(ruleContext(cv)).find(
      (i) => i.ruleId === 'experience.repeated-verb',
    );
    expect(issue?.message).toBe(
      'Vary how your bullets start; "led" is used 2 times.',
    );
    expect(ruleIds(cv, false)).not.toContain('experience.repeated-verb');
  });

  it('reports empty bullets', () => {
    const issues = experienceRules(
      ruleContext(cvWith(experienceItem({ bullets: [...GOOD_BULLETS, '  '] }))),
    );
    expect(issues.map((i) => [i.ruleId, i.fieldId, i.key])).toEqual([
      [
        'bullet.empty',
        'exp-0-bullet-3',
        'bullet.empty:experience[0].bullets[3]',
      ],
    ]);
  });

  it('reports bullet quality issues on the bullet field', () => {
    const cv = cvWith(
      experienceItem({
        bullets: [...GOOD_BULLETS, 'Responsible for the frontend'],
      }),
    );
    const issues = experienceRules(ruleContext(cv));
    expect(issues.map((i) => [i.ruleId, i.severity, i.fieldId])).toEqual([
      ['bullet.no-metric', 'warning', 'exp-0-bullet-3'],
      ['bullet.too-short', 'tip', 'exp-0-bullet-3'],
      ['bullet.weak-phrase', 'warning', 'exp-0-bullet-3'],
    ]);
    expect(issues[2].message).toBe(
      'Replace "responsible for" with a strong action verb.',
    );
  });

  it('reports long bullets and missing action verbs', () => {
    const long = `Successfully ${Array.from({ length: 35 }, (_, n) => `word${n}`).join(' ')} 5`;
    const cv = cvWith(
      experienceItem({ bullets: [...GOOD_BULLETS.slice(0, 2), long] }),
    );
    expect(ruleIds(cv)).toEqual(['bullet.too-long', 'bullet.no-action-verb']);
  });

  it('skips English-only bullet rules for non-English CVs', () => {
    const cv = cvWith(
      experienceItem({
        bullets: [
          ...GOOD_BULLETS,
          'Responsible for the frontend of 3 apps today',
        ],
      }),
    );
    expect(ruleIds(cv, false)).toEqual([]);
  });

  it('reports inconsistent bullet endings once at CV level', () => {
    const cv = cvWith(
      experienceItem({
        bullets: [`${GOOD_BULLETS[0]}.`, ...GOOD_BULLETS.slice(1)],
      }),
    );
    const issues = experienceRules(ruleContext(cv));
    expect(issues).toHaveLength(1);
    expect(issues[0]).toMatchObject({
      ruleId: 'bullet.ending-inconsistent',
      focusSection: null,
      fieldId: null,
      key: 'bullet.ending-inconsistent:cv',
    });
  });
});

describe('bullet analysis', () => {
  it('matches weak phrases on word boundaries anywhere in the text', () => {
    expect(findWeakPhrase('Was RESPONSIBLE FOR testing')).toBe(
      'responsible for',
    );
    expect(findWeakPhrase('Irresponsible formatting')).toBeNull();
  });

  it('accepts common verb forms', () => {
    expect(isActionVerb('led')).toBe(true);
    expect(isActionVerb('leads')).toBe(true);
    expect(isActionVerb('develop')).toBe(true);
    expect(isActionVerb('improve')).toBe(true);
    expect(isActionVerb('simplify')).toBe(true);
    expect(isActionVerb('frontend')).toBe(false);
    expect(isActionVerb('')).toBe(false);
  });

  it('describes a bullet', () => {
    expect(analyzeBullet('Worked on stuff', true)).toEqual({
      wordCount: 3,
      noMetric: true,
      tooShort: true,
      tooLong: false,
      weakPhrase: 'worked on',
      noActionVerb: false,
    });
    expect(analyzeBullet('Worked on stuff', false)).toMatchObject({
      weakPhrase: null,
      noActionVerb: false,
    });
  });
});
