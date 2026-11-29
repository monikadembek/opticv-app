import type { CvContactInfo } from '@opticv/datatypes';
import type {
  CvHealthIssue,
  CvHealthRule,
  CvHealthSeverity,
} from '../cv-health.types';
import { contactFieldId } from '../field-ids';
import { isBlank } from '../text-utils';
import { createIssue } from './create-issue';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function contactIssue(
  ruleId: string,
  severity: CvHealthSeverity,
  field: keyof CvContactInfo,
  message: string,
): CvHealthIssue {
  return createIssue({
    ruleId,
    severity,
    section: 'contact',
    focusSection: 'contact',
    fieldId: contactFieldId(field),
    message,
    path: `contact.${field}`,
  });
}

export const contactRules: CvHealthRule = ({ cv }) => {
  const contact = cv.contact;
  const issues: CvHealthIssue[] = [];

  if (isBlank(contact.name)) {
    issues.push(
      contactIssue(
        'contact.name-missing',
        'critical',
        'name',
        'Add your full name.',
      ),
    );
  }

  const email = contact.email?.trim() ?? '';
  if (email.length === 0) {
    issues.push(
      contactIssue(
        'contact.email-missing',
        'critical',
        'email',
        'Add an email address so recruiters can contact you.',
      ),
    );
  } else if (!EMAIL_PATTERN.test(email)) {
    issues.push(
      contactIssue(
        'contact.email-invalid',
        'warning',
        'email',
        "This email address doesn't look valid.",
      ),
    );
  }

  if (isBlank(contact.phone)) {
    issues.push(
      contactIssue(
        'contact.phone-missing',
        'warning',
        'phone',
        'Add a phone number.',
      ),
    );
  }

  if (isBlank(contact.location)) {
    issues.push(
      contactIssue(
        'contact.location-missing',
        'tip',
        'location',
        'Add your location (city, country).',
      ),
    );
  }

  if (isBlank(contact.linkedin)) {
    issues.push(
      contactIssue(
        'contact.linkedin-missing',
        'tip',
        'linkedin',
        'Add your LinkedIn profile URL.',
      ),
    );
  }

  return issues;
};
