import { DEFAULT_OPTIONS, perfectCv, ruleContext } from '../cv-health.fixtures';
import { formatRules } from './format.rules';

function withPages(pageCount: number | null) {
  return ruleContext(perfectCv(), {
    options: { ...DEFAULT_OPTIONS, pageCount },
  });
}

describe('formatRules', () => {
  it('returns no issues for a clean 1-page CV', () => {
    expect(formatRules(ruleContext(perfectCv()))).toEqual([]);
  });

  it('reports CVs longer than 2 pages', () => {
    expect(formatRules(withPages(2))).toEqual([]);
    expect(formatRules(withPages(null))).toEqual([]);
    const [issue] = formatRules(withPages(3));
    expect(issue).toMatchObject({
      ruleId: 'format.too-long',
      severity: 'warning',
      section: 'format',
      focusSection: null,
      fieldId: null,
      message: 'Your CV is 3 pages; aim for 1–2 pages.',
    });
  });

  it('reports emoji and decorative symbols once per field with the owning section', () => {
    const cv = perfectCv();
    cv.contact.name = 'Jane Doe ★';
    cv.experience[0].bullets[1] =
      '🚀 Reduced page load time by 45% with caching and SSR';
    cv.certifications = [{ name: '✔ AWS Certified', issuer: null, date: null }];
    cv.projects = [
      {
        name: 'App',
        description: null,
        technologies: ['Angular', '• RxJS'],
        url: null,
      },
    ];
    cv.languages = [{ language: 'English ►', proficiency: null }];
    cv.other = 'Hobbies → chess';

    const issues = formatRules(ruleContext(cv));
    expect(
      issues.map((i) => [i.ruleId, i.section, i.focusSection, i.fieldId]),
    ).toEqual([
      ['format.special-characters', 'format', 'contact', 'contact-name'],
      ['format.special-characters', 'format', 'experience', 'exp-0-bullet-1'],
      ['format.special-characters', 'format', 'certifications', 'cert-name-0'],
      ['format.special-characters', 'format', 'projects', 'project-tech-0'],
      ['format.special-characters', 'format', 'languages', 'lang-name-0'],
      ['format.special-characters', 'format', 'other', 'other-text'],
    ]);
  });

  it('does not flag ordinary punctuation', () => {
    const cv = perfectCv();
    cv.summary = `${cv.summary} C#, C++ & .NET — 100% (approx.) "quoted" 3/4`;
    expect(formatRules(ruleContext(cv))).toEqual([]);
  });
});
