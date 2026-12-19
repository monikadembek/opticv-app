import type { CvStructuredData } from '@opticv/datatypes';
import { isBlank } from './text-utils';

type TextValue = string | null | undefined;

function textValues(cv: CvStructuredData): TextValue[] {
  const { contact } = cv;
  return [
    contact.name,
    contact.position,
    contact.email,
    contact.phone,
    contact.location,
    contact.linkedin,
    contact.website,
    cv.summary,
    cv.other,
    ...cv.experience.flatMap((item) => [
      item.title,
      item.company,
      item.location,
      item.startDate,
      item.endDate,
      ...(item.bullets ?? []),
    ]),
    ...cv.education.flatMap((item) => [
      item.degree,
      item.institution,
      item.field,
      item.location,
      item.startDate,
      item.endDate,
    ]),
    ...cv.skills,
    ...cv.certifications.flatMap((item) => [item.name, item.issuer, item.date]),
    ...cv.projects.flatMap((item) => [
      item.name,
      item.description,
      item.url,
      ...(item.technologies ?? []),
    ]),
    ...cv.languages.flatMap((item) => [item.language, item.proficiency]),
  ];
}

export function isCvEmpty(cv: CvStructuredData): boolean {
  return textValues(cv).every(isBlank);
}
