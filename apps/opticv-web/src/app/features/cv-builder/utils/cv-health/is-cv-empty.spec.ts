import type { CvStructuredData } from '@opticv/datatypes';
import { emptyCv, experienceItem, perfectCv } from './cv-health.fixtures';
import { isCvEmpty } from './is-cv-empty';

function cvWithBlankEntries(): CvStructuredData {
  return {
    ...emptyCv(),
    experience: [
      experienceItem({
        title: null,
        company: null,
        current: true,
        bullets: ['', '  '],
      }),
    ],
    education: [
      {
        degree: null,
        institution: null,
        location: null,
        startDate: null,
        endDate: null,
        field: null,
      },
    ],
    skills: ['', ' '],
    certifications: [{ name: '', issuer: null, date: null }],
    projects: [
      { name: '', description: null, url: null, technologies: ['', ' '] },
    ],
    languages: [{ language: '', proficiency: null }],
  };
}

describe('isCvEmpty', () => {
  it('treats a CV without any data as empty', () => {
    expect(isCvEmpty(emptyCv())).toBe(true);
  });

  it('treats whitespace-only values as empty', () => {
    const cv = emptyCv();
    cv.contact.name = '   ';
    cv.summary = '\n';
    cv.other = ' ';
    expect(isCvEmpty(cv)).toBe(true);
  });

  it('treats added but blank entries as empty', () => {
    expect(isCvEmpty(cvWithBlankEntries())).toBe(true);
  });

  it('ignores the GDPR clause', () => {
    const cv = emptyCv();
    cv.gdprClause = 'I agree to the processing of my personal data.';
    expect(isCvEmpty(cv)).toBe(true);
  });

  it.each<[string, (cv: CvStructuredData) => void]>([
    ['contact name', (cv) => (cv.contact.name = 'Jane')],
    ['summary', (cv) => (cv.summary = 'Engineer')],
    ['other', (cv) => (cv.other = 'Volunteering')],
    ['bullet', (cv) => (cv.experience[0].bullets[1] = 'Built things')],
    ['skill', (cv) => (cv.skills = ['', 'Angular'])],
    ['project technology', (cv) => (cv.projects[0].technologies = ['NestJS'])],
    ['language', (cv) => (cv.languages[0].language = 'English')],
  ])('is not empty when %s is filled', (_, fill) => {
    const cv = cvWithBlankEntries();
    fill(cv);
    expect(isCvEmpty(cv)).toBe(false);
  });

  it('is not empty for a complete CV', () => {
    expect(isCvEmpty(perfectCv())).toBe(false);
  });
});
