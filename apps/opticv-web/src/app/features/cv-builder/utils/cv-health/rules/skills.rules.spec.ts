import { perfectCv, ruleContext } from '../cv-health.fixtures';
import { skillsRules } from './skills.rules';

function withSkills(skills: string[]) {
  return ruleContext({ ...perfectCv(), skills });
}

describe('skillsRules', () => {
  it('returns no issues for 6–25 unique skills', () => {
    expect(skillsRules(ruleContext(perfectCv()))).toEqual([]);
  });

  it('reports missing skills as a warning on the skills field', () => {
    expect(
      skillsRules(withSkills([' ', ''])).map((i) => [
        i.ruleId,
        i.severity,
        i.fieldId,
      ]),
    ).toEqual([['skills.missing', 'warning', 'skills-text']]);
  });

  it('reports too few and too many skills', () => {
    expect(
      skillsRules(withSkills(['A', 'B', 'C', 'D', 'E'])).map((i) => i.ruleId),
    ).toEqual(['skills.too-few']);
    const many = Array.from({ length: 26 }, (_, n) => `Skill ${n}`);
    expect(skillsRules(withSkills(many)).map((i) => i.ruleId)).toEqual([
      'skills.too-many',
    ]);
    expect(skillsRules(withSkills(many.slice(0, 25)))).toEqual([]);
  });

  it('reports each duplicated skill once, ignoring case and spacing', () => {
    const issues = skillsRules(
      withSkills([
        'Angular',
        'TypeScript',
        ' angular',
        'ANGULAR',
        'RxJS',
        'NgRx',
        'Testing',
        'typescript',
      ]),
    );
    expect(issues.map((i) => [i.ruleId, i.message])).toEqual([
      ['skills.duplicate', '"Angular" is listed more than once.'],
      ['skills.duplicate', '"TypeScript" is listed more than once.'],
    ]);
    expect(new Set(issues.map((i) => i.key)).size).toBe(2);
  });
});
