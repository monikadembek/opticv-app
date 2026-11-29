import type { CvExperienceItem, CvStructuredData } from '@opticv/datatypes';
import type {
  AnalyzeCvOptions,
  RuleContext,
  YearMonth,
} from './cv-health.types';

export const TODAY: YearMonth = { year: 2026, month: 11 };

export const DEFAULT_OPTIONS: AnalyzeCvOptions = { pageCount: 1, today: TODAY };

export function experienceItem(
  overrides: Partial<CvExperienceItem> = {},
): CvExperienceItem {
  return {
    title: 'Engineer',
    company: 'Acme',
    location: null,
    startDate: null,
    endDate: null,
    current: false,
    bullets: [],
    ...overrides,
  };
}

export function emptyCv(): CvStructuredData {
  return {
    contact: {
      name: null,
      position: null,
      email: null,
      phone: null,
      location: null,
      linkedin: null,
      website: null,
    },
    summary: null,
    experience: [],
    education: [],
    skills: [],
    certifications: [],
    projects: [],
    languages: [],
    other: null,
    gdprClause: null,
  };
}

export function perfectCv(): CvStructuredData {
  return {
    contact: {
      name: 'Jane Doe',
      position: 'Senior Frontend Engineer',
      email: 'jane@example.com',
      phone: '+48 123 456 789',
      location: 'Warsaw, Poland',
      linkedin: 'linkedin.com/in/janedoe',
      website: null,
    },
    summary:
      'Senior frontend engineer with 8 years of experience building scalable web applications in Angular and TypeScript. ' +
      'Known for leading cross-functional teams, improving performance and delivering accessible user interfaces for products used by millions. ' +
      'Experienced in design systems, server-side rendering, testing strategy and mentoring developers. ' +
      'Looking to bring strong product thinking and a focus on measurable results to a growing engineering team.',
    experience: [
      experienceItem({
        title: 'Senior Frontend Engineer',
        company: 'Payly',
        startDate: '2021-03',
        current: true,
        bullets: [
          'Led a team of 6 engineers delivering a new payments platform for 2M users',
          'Reduced page load time by 45% by introducing server-side rendering and caching',
          'Built 12 reusable UI components adopted across 4 product teams',
        ],
      }),
      experienceItem({
        title: 'Frontend Developer',
        company: 'Shopify Partners',
        startDate: '2017-01',
        endDate: '2021-02',
        bullets: [
          'Developed 3 internal tools that cut manual reporting effort by 20 hours weekly',
          'Migrated 40 legacy services to Node.js, lowering hosting costs by 30%',
          'Mentored 5 junior developers through structured code reviews and pairing sessions',
        ],
      }),
    ],
    education: [
      {
        degree: 'MSc',
        institution: 'Warsaw University of Technology',
        location: 'Warsaw',
        startDate: '2012',
        endDate: '2016',
        field: 'Computer Science',
      },
    ],
    skills: [
      'Angular',
      'TypeScript',
      'RxJS',
      'NgRx',
      'Node.js',
      'Accessibility',
      'Testing',
      'CI/CD',
    ],
    certifications: [],
    projects: [],
    languages: [{ language: 'English', proficiency: 'C1' }],
    other: null,
    gdprClause: null,
  };
}

export function ruleContext(
  cv: CvStructuredData,
  overrides: Partial<Omit<RuleContext, 'cv'>> = {},
): RuleContext {
  return { cv, options: DEFAULT_OPTIONS, english: true, ...overrides };
}
