import type { CvContactInfo } from '@opticv/datatypes';

export const SUMMARY_FIELD_ID = 'summary-text';
export const SUMMARY_HINT_ID = 'summary-text-hint';
export const SKILLS_FIELD_ID = 'skills-text';
export const OTHER_FIELD_ID = 'other-text';

export function contactFieldId(field: keyof CvContactInfo): string {
  return `contact-${field}`;
}

export function experienceFieldId(
  field: 'title' | 'company' | 'location' | 'start' | 'end' | 'current',
  index: number,
): string {
  return `exp-${field}-${index}`;
}

export function bulletFieldId(index: number, bulletIndex: number): string {
  return `exp-${index}-bullet-${bulletIndex}`;
}

export function bulletHintId(index: number, bulletIndex: number): string {
  return `${bulletFieldId(index, bulletIndex)}-hint`;
}

export function educationFieldId(
  field: 'degree' | 'institution' | 'field' | 'location' | 'start' | 'end',
  index: number,
): string {
  return `edu-${field}-${index}`;
}

export function certificationFieldId(
  field: 'name' | 'issuer' | 'date',
  index: number,
): string {
  return `cert-${field}-${index}`;
}

export function projectFieldId(
  field: 'name' | 'url' | 'tech' | 'description',
  index: number,
): string {
  return `project-${field}-${index}`;
}

export function languageFieldId(
  field: 'name' | 'proficiency',
  index: number,
): string {
  return `lang-${field}-${index}`;
}
