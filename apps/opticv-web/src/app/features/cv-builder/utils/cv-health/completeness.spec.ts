import {
  completenessRatio,
  isContactFilled,
  isExperienceFilled,
  isSkillsFilled,
  isSummaryFilled,
} from './completeness';
import { emptyCv, experienceItem, perfectCv } from './cv-health.fixtures';

describe('isContactFilled', () => {
  it('requires both name and email', () => {
    const cv = emptyCv();
    cv.contact.name = 'Jane Doe';
    expect(isContactFilled(cv)).toBe(false);
    cv.contact.email = 'jane@example.com';
    expect(isContactFilled(cv)).toBe(true);
  });

  it('is not filled with an email but no name', () => {
    const cv = emptyCv();
    cv.contact.email = 'jane@example.com';
    expect(isContactFilled(cv)).toBe(false);
  });

  it('counts an invalid email as filled', () => {
    const cv = emptyCv();
    cv.contact.name = 'Jane Doe';
    cv.contact.email = 'jane@';
    expect(isContactFilled(cv)).toBe(true);
  });

  it('ignores the other contact fields', () => {
    const cv = emptyCv();
    cv.contact.phone = '+48 123 456 789';
    cv.contact.location = 'Warsaw';
    cv.contact.linkedin = 'linkedin.com/in/janedoe';
    expect(isContactFilled(cv)).toBe(false);
  });

  it('treats whitespace-only values as blank', () => {
    const cv = emptyCv();
    cv.contact.name = '  ';
    cv.contact.email = 'jane@example.com';
    expect(isContactFilled(cv)).toBe(false);
  });
});

describe('isSummaryFilled', () => {
  it('is filled with any non-blank summary', () => {
    const cv = emptyCv();
    expect(isSummaryFilled(cv)).toBe(false);
    cv.summary = '   ';
    expect(isSummaryFilled(cv)).toBe(false);
    cv.summary = 'Engineer';
    expect(isSummaryFilled(cv)).toBe(true);
  });
});

describe('isExperienceFilled', () => {
  it('is not filled without entries', () => {
    expect(isExperienceFilled(emptyCv())).toBe(false);
  });

  it('is filled when an entry has a title', () => {
    const cv = emptyCv();
    cv.experience = [experienceItem({ company: null })];
    expect(isExperienceFilled(cv)).toBe(true);
  });

  it('is filled when an entry has bullets but no title', () => {
    const cv = emptyCv();
    cv.experience = [
      experienceItem({ title: null, company: null, bullets: ['Built things'] }),
    ];
    expect(isExperienceFilled(cv)).toBe(true);
  });

  it('is not filled by company, location or dates alone', () => {
    const cv = emptyCv();
    cv.experience = [
      experienceItem({
        title: null,
        location: 'Warsaw',
        startDate: '2020-01',
        endDate: '2021-01',
      }),
    ];
    expect(isExperienceFilled(cv)).toBe(false);
  });

  it('treats whitespace-only titles and bullets as blank', () => {
    const cv = emptyCv();
    cv.experience = [experienceItem({ title: '  ', bullets: ['', ' '] })];
    expect(isExperienceFilled(cv)).toBe(false);
  });

  it('is filled when only one of several entries has content', () => {
    const cv = emptyCv();
    cv.experience = [
      experienceItem({ title: null, company: null }),
      experienceItem({ title: 'Engineer' }),
    ];
    expect(isExperienceFilled(cv)).toBe(true);
  });
});

describe('isSkillsFilled', () => {
  it('requires at least one non-blank skill', () => {
    const cv = emptyCv();
    expect(isSkillsFilled(cv)).toBe(false);
    cv.skills = ['', '  '];
    expect(isSkillsFilled(cv)).toBe(false);
    cv.skills = ['Angular'];
    expect(isSkillsFilled(cv)).toBe(true);
  });

  it('counts duplicate skills as filled', () => {
    const cv = emptyCv();
    cv.skills = ['Angular', 'angular'];
    expect(isSkillsFilled(cv)).toBe(true);
  });
});

describe('completenessRatio', () => {
  it('returns 0 for an empty CV', () => {
    expect(completenessRatio(emptyCv())).toBe(0);
  });

  it('returns 0.25 per filled key section', () => {
    const cv = emptyCv();
    cv.contact.name = 'Jane Doe';
    cv.contact.email = 'jane@example.com';
    expect(completenessRatio(cv)).toBe(0.25);
    cv.summary = 'Engineer';
    expect(completenessRatio(cv)).toBe(0.5);
    cv.skills = ['Angular'];
    expect(completenessRatio(cv)).toBe(0.75);
    cv.experience = [experienceItem()];
    expect(completenessRatio(cv)).toBe(1);
  });

  it('returns 1 for a perfect CV', () => {
    expect(completenessRatio(perfectCv())).toBe(1);
  });

  it('ignores non-key sections', () => {
    const cv = emptyCv();
    cv.other = 'Volunteering';
    cv.languages = [{ language: 'English', proficiency: 'C1' }];
    expect(completenessRatio(cv)).toBe(0);
  });
});
