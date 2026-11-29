import type { CvEducationItem } from '@opticv/datatypes';
import { experienceItem, perfectCv, ruleContext } from '../cv-health.fixtures';
import { dateRules } from './dates.rules';

function cvWith(
  experience: ReturnType<typeof experienceItem>[],
  education: CvEducationItem[] = [],
) {
  return { ...perfectCv(), experience, education };
}

function issuesFor(cv: ReturnType<typeof cvWith>) {
  return dateRules(ruleContext(cv));
}

describe('dateRules', () => {
  it('returns no issues for ordered roles without gaps', () => {
    expect(dateRules(ruleContext(perfectCv()))).toEqual([]);
  });

  it('reports an end date before the start date', () => {
    const issues = issuesFor(
      cvWith([experienceItem({ startDate: '2022-05', endDate: '2021-01' })]),
    );
    expect(issues.map((i) => [i.ruleId, i.severity, i.fieldId])).toEqual([
      ['dates.end-before-start', 'warning', 'exp-end-0'],
    ]);
  });

  it('reports an end date before the start date in education', () => {
    const issues = issuesFor(
      cvWith(
        [],
        [
          {
            degree: 'BSc',
            institution: 'Uni',
            location: null,
            startDate: '2016',
            endDate: '2012',
            field: null,
          },
        ],
      ),
    );
    expect(
      issues.map((i) => [i.ruleId, i.section, i.focusSection, i.fieldId]),
    ).toEqual([
      ['dates.end-before-start', 'education', 'education', 'edu-end-0'],
    ]);
  });

  it('reports a current role that has an end date', () => {
    const issues = issuesFor(
      cvWith([
        experienceItem({
          startDate: '2022-05',
          endDate: '2023-01',
          current: true,
        }),
      ]),
    );
    expect(issues.map((i) => [i.ruleId, i.severity, i.fieldId])).toEqual([
      ['dates.current-with-end-date', 'tip', 'exp-current-0'],
    ]);
  });

  it('does not report end-before-start for a current role with a stale end date', () => {
    const issues = issuesFor(
      cvWith([
        experienceItem({
          startDate: '2022-05',
          endDate: '2021-01',
          current: true,
        }),
      ]),
    );
    expect(issues.map((i) => [i.ruleId, i.fieldId])).toEqual([
      ['dates.current-with-end-date', 'exp-current-0'],
    ]);
  });

  it('reports roles that are not in reverse-chronological order once', () => {
    const issues = issuesFor(
      cvWith([
        experienceItem({ startDate: '2015-01', endDate: '2017-12' }),
        experienceItem({ startDate: '2018-01', endDate: '2020-12' }),
        experienceItem({ startDate: '2021-01', current: true }),
      ]),
    );
    expect(issues.map((i) => [i.ruleId, i.fieldId])).toEqual([
      ['dates.not-reverse-chronological', 'exp-start-0'],
    ]);
  });

  it('reports gaps longer than 6 months between roles', () => {
    const issues = issuesFor(
      cvWith([
        experienceItem({
          title: 'Lead',
          company: 'B',
          startDate: '2021-01',
          current: true,
        }),
        experienceItem({
          title: 'Dev',
          company: 'A',
          startDate: '2017-01',
          endDate: '2020-03',
        }),
      ]),
    );
    expect(issues.map((i) => [i.ruleId, i.fieldId, i.message])).toEqual([
      [
        'dates.gap',
        'exp-start-0',
        'There is a 9-month gap between Dev at A and Lead at B.',
      ],
    ]);
  });

  it('does not report gaps of 6 months or less, or overlapping roles', () => {
    expect(
      issuesFor(
        cvWith([
          experienceItem({ startDate: '2020-10', current: true }),
          experienceItem({ startDate: '2017-01', endDate: '2020-03' }),
        ]),
      ),
    ).toEqual([]);
    expect(
      issuesFor(
        cvWith([
          experienceItem({ startDate: '2023-01', current: true }),
          experienceItem({ startDate: '2019-01', endDate: '2023-06' }),
          experienceItem({ startDate: '2016-01', endDate: '2019-12' }),
        ]),
      ),
    ).toEqual([]);
  });

  it('measures gaps from the latest end date among earlier roles', () => {
    const issues = issuesFor(
      cvWith([
        experienceItem({ startDate: '2023-01', current: true }),
        experienceItem({ startDate: '2016-01', endDate: '2016-06' }),
        experienceItem({ startDate: '2015-01', endDate: '2022-10' }),
      ]),
    );
    expect(issues.map((i) => i.ruleId)).not.toContain('dates.gap');
  });

  it('skips the gap when the older role has no usable end date', () => {
    const issues = issuesFor(
      cvWith([
        experienceItem({ startDate: '2022-01', current: true }),
        experienceItem({ startDate: '2015-01', endDate: 'unknown' }),
      ]),
    );
    expect(issues).toEqual([]);
  });

  it('skips order and gap checks with fewer than 2 parseable start dates', () => {
    const issues = issuesFor(
      cvWith([
        experienceItem({ startDate: 'a while ago', current: true }),
        experienceItem({ startDate: '2010-01', endDate: '2011-01' }),
      ]),
    );
    expect(issues).toEqual([]);
  });
});
