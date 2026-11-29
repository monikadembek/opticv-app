import type { CvStructuredData } from '@opticv/datatypes';
import { MAX_PAGES } from '../cv-health.constants';
import type {
  BuilderSectionId,
  CvHealthIssue,
  CvHealthRule,
} from '../cv-health.types';
import {
  OTHER_FIELD_ID,
  SKILLS_FIELD_ID,
  SUMMARY_FIELD_ID,
  bulletFieldId,
  certificationFieldId,
  contactFieldId,
  educationFieldId,
  experienceFieldId,
  languageFieldId,
  projectFieldId,
} from '../field-ids';
import { DECORATIVE_SYMBOLS } from '../word-lists';
import { createIssue } from './create-issue';

interface TextField {
  value: string | null | undefined;
  fieldId: string;
  focusSection: BuilderSectionId;
}

export function collectTextFields(cv: CvStructuredData): TextField[] {
  const contact = cv.contact;
  const fields: TextField[] = [
    ...(
      [
        'name',
        'position',
        'email',
        'phone',
        'location',
        'linkedin',
        'website',
      ] as const
    ).map((field) => ({
      value: contact[field],
      fieldId: contactFieldId(field),
      focusSection: 'contact' as const,
    })),
    { value: cv.summary, fieldId: SUMMARY_FIELD_ID, focusSection: 'summary' },
  ];

  cv.experience.forEach((item, i) => {
    fields.push(
      {
        value: item.title,
        fieldId: experienceFieldId('title', i),
        focusSection: 'experience',
      },
      {
        value: item.company,
        fieldId: experienceFieldId('company', i),
        focusSection: 'experience',
      },
      {
        value: item.location,
        fieldId: experienceFieldId('location', i),
        focusSection: 'experience',
      },
      {
        value: item.startDate,
        fieldId: experienceFieldId('start', i),
        focusSection: 'experience',
      },
      {
        value: item.endDate,
        fieldId: experienceFieldId('end', i),
        focusSection: 'experience',
      },
      ...(item.bullets ?? []).map((bullet, bi) => ({
        value: bullet,
        fieldId: bulletFieldId(i, bi),
        focusSection: 'experience' as const,
      })),
    );
  });

  cv.education.forEach((item, i) => {
    fields.push(
      {
        value: item.degree,
        fieldId: educationFieldId('degree', i),
        focusSection: 'education',
      },
      {
        value: item.institution,
        fieldId: educationFieldId('institution', i),
        focusSection: 'education',
      },
      {
        value: item.field,
        fieldId: educationFieldId('field', i),
        focusSection: 'education',
      },
      {
        value: item.location,
        fieldId: educationFieldId('location', i),
        focusSection: 'education',
      },
      {
        value: item.startDate,
        fieldId: educationFieldId('start', i),
        focusSection: 'education',
      },
      {
        value: item.endDate,
        fieldId: educationFieldId('end', i),
        focusSection: 'education',
      },
    );
  });

  fields.push({
    value: cv.skills.join(', '),
    fieldId: SKILLS_FIELD_ID,
    focusSection: 'skills',
  });

  cv.certifications.forEach((item, i) => {
    fields.push(
      {
        value: item.name,
        fieldId: certificationFieldId('name', i),
        focusSection: 'certifications',
      },
      {
        value: item.issuer,
        fieldId: certificationFieldId('issuer', i),
        focusSection: 'certifications',
      },
      {
        value: item.date,
        fieldId: certificationFieldId('date', i),
        focusSection: 'certifications',
      },
    );
  });

  cv.projects.forEach((item, i) => {
    fields.push(
      {
        value: item.name,
        fieldId: projectFieldId('name', i),
        focusSection: 'projects',
      },
      {
        value: item.url,
        fieldId: projectFieldId('url', i),
        focusSection: 'projects',
      },
      {
        value: (item.technologies ?? []).join(', '),
        fieldId: projectFieldId('tech', i),
        focusSection: 'projects',
      },
      {
        value: item.description,
        fieldId: projectFieldId('description', i),
        focusSection: 'projects',
      },
    );
  });

  cv.languages.forEach((item, i) => {
    fields.push(
      {
        value: item.language,
        fieldId: languageFieldId('name', i),
        focusSection: 'languages',
      },
      {
        value: item.proficiency,
        fieldId: languageFieldId('proficiency', i),
        focusSection: 'languages',
      },
    );
  });

  fields.push({
    value: cv.other,
    fieldId: OTHER_FIELD_ID,
    focusSection: 'other',
  });

  return fields;
}

export const formatRules: CvHealthRule = ({ cv, options }) => {
  const issues: CvHealthIssue[] = [];

  if (options.pageCount !== null && options.pageCount > MAX_PAGES) {
    issues.push(
      createIssue({
        ruleId: 'format.too-long',
        severity: 'warning',
        section: 'format',
        focusSection: null,
        fieldId: null,
        message: `Your CV is ${options.pageCount} pages; aim for 1–${MAX_PAGES} pages.`,
        path: 'cv',
      }),
    );
  }

  for (const field of collectTextFields(cv)) {
    if (!field.value || !DECORATIVE_SYMBOLS.test(field.value)) continue;
    issues.push(
      createIssue({
        ruleId: 'format.special-characters',
        severity: 'tip',
        section: 'format',
        focusSection: field.focusSection,
        fieldId: field.fieldId,
        message: 'Remove symbols or emoji; ATS systems may not read them.',
        path: field.fieldId,
      }),
    );
  }

  return issues;
};
