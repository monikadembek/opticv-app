import { analyzeCv } from './cv-health';
import {
  DEFAULT_OPTIONS,
  emptyCv,
  experienceItem,
  perfectCv,
} from './cv-health.fixtures';
import { calculateScore } from './score';

const POLISH_BULLETS = [
  'Odpowiadałem za rozwój aplikacji webowej w Angularze dla klientów z branży finansowej',
  'Prowadziłem zespół pięciu programistów i wdrożyłem nowe procesy wytwarzania oprogramowania',
  'Współpracowałem z działem produktu nad nowymi funkcjami, co zwiększyło sprzedaż',
];

describe('analyzeCv', () => {
  it('gives a perfect CV a score of 100 with no issues', () => {
    const report = analyzeCv(perfectCv(), DEFAULT_OPTIONS);
    expect(report.issues).toEqual([]);
    expect(report.score).toBe(100);
    expect(report.band).toBe('strong');
    expect(report.counts).toEqual({ critical: 0, warning: 0, tip: 0 });
    expect(report.englishRulesApplied).toBe(true);
    expect(report.summaryWordCount).toBeGreaterThanOrEqual(40);
  });

  it('reports critical issues for an empty CV', () => {
    const report = analyzeCv(emptyCv(), DEFAULT_OPTIONS);
    expect(
      report.issues
        .filter((i) => i.severity === 'critical')
        .map((i) => i.ruleId),
    ).toEqual([
      'contact.name-missing',
      'contact.email-missing',
      'experience.missing',
    ]);
    expect(report.score).toBe(0);
    expect(report.band).toBe('needs-work');
    expect(report.summaryWordCount).toBe(0);
    expect(report.bulletHints).toEqual({});
  });

  it('scores 0 when only a GDPR clause and a blank experience entry exist', () => {
    const cv = emptyCv();
    cv.gdprClause = 'I agree to the processing of my personal data.';
    cv.experience = [experienceItem({ title: null, company: null })];
    const report = analyzeCv(cv, DEFAULT_OPTIONS);
    expect(report.score).toBe(0);
    expect(report.band).toBe('needs-work');
  });

  it('scores 0 for a CV with only a name, as no key section is filled', () => {
    const cv = emptyCv();
    cv.contact.name = 'Jane Doe';
    const report = analyzeCv(cv, DEFAULT_OPTIONS);
    expect(report.score).toBe(0);
    expect(report.band).toBe('needs-work');
  });

  it('scales the penalty score by the share of filled key sections', () => {
    const cv = emptyCv();
    cv.contact.name = 'Jane Doe';
    cv.contact.email = 'jane@example.com';
    expect(analyzeCv(cv, DEFAULT_OPTIONS).score).toBe(17);

    cv.contact.phone = '+48 123 456 789';
    const report = analyzeCv(cv, DEFAULT_OPTIONS);
    expect(report.score).toBe(18);
    expect(report.band).toBe('needs-work');
  });

  it('scores a CV without experience at three quarters of its penalty score', () => {
    const cv = perfectCv();
    cv.experience = [];
    const report = analyzeCv(cv, DEFAULT_OPTIONS);
    expect(report.score).toBe(Math.round(calculateScore(report.issues) * 0.75));
    expect(report.score).toBeLessThanOrEqual(75);
  });

  it('sorts issues by section, then severity', () => {
    const cv = perfectCv();
    cv.contact.linkedin = null;
    cv.contact.name = null;
    cv.skills = [];
    const report = analyzeCv(cv, { ...DEFAULT_OPTIONS, pageCount: 3 });
    expect(report.issues.map((i) => i.ruleId)).toEqual([
      'contact.name-missing',
      'contact.linkedin-missing',
      'skills.missing',
      'format.too-long',
    ]);
  });

  it('includes the page-count check only when the page count is known', () => {
    expect(
      analyzeCv(perfectCv(), { ...DEFAULT_OPTIONS, pageCount: 3 }).issues.map(
        (i) => i.ruleId,
      ),
    ).toEqual(['format.too-long']);
    expect(
      analyzeCv(perfectCv(), { ...DEFAULT_OPTIONS, pageCount: null }).issues,
    ).toEqual([]);
  });

  it('builds bullet hints for non-empty bullets only', () => {
    const cv = perfectCv();
    cv.experience[0].bullets = ['Responsible for the frontend', ''];
    const report = analyzeCv(cv, DEFAULT_OPTIONS);
    expect(report.bulletHints).toMatchObject({
      'exp-0-bullet-0': {
        wordCount: 4,
        badges: ['no-metric', 'weak-opening', 'too-short'],
      },
      'exp-1-bullet-0': { badges: [] },
    });
    expect(report.bulletHints['exp-0-bullet-1']).toBeUndefined();
  });

  it('skips English writing rules and weak-opening badges for a non-English CV', () => {
    const cv = perfectCv();
    cv.summary =
      'Doświadczony programista frontend z ośmioletnim doświadczeniem w tworzeniu skalowalnych aplikacji internetowych.';
    cv.experience = [
      experienceItem({
        startDate: '2021-03',
        current: true,
        bullets: POLISH_BULLETS,
      }),
    ];
    const report = analyzeCv(cv, DEFAULT_OPTIONS);
    expect(report.englishRulesApplied).toBe(false);
    const ruleIds = report.issues.map((i) => i.ruleId);
    expect(ruleIds).not.toContain('bullet.weak-phrase');
    expect(ruleIds).not.toContain('bullet.no-action-verb');
    expect(ruleIds).not.toContain('summary.first-person');
    expect(ruleIds).toContain('bullet.no-metric');
    expect(
      Object.values(report.bulletHints).some((hint) =>
        hint.badges.includes('weak-opening'),
      ),
    ).toBe(false);
  });
});
