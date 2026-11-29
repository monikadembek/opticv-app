import { emptyCv, perfectCv, ruleContext } from '../cv-health.fixtures';
import { contactRules } from './contact.rules';

describe('contactRules', () => {
  it('returns no issues for a complete contact', () => {
    expect(contactRules(ruleContext(perfectCv()))).toEqual([]);
  });

  it('reports every missing field with the right severity and field id', () => {
    const issues = contactRules(ruleContext(emptyCv()));
    expect(issues.map((i) => [i.ruleId, i.severity, i.fieldId])).toEqual([
      ['contact.name-missing', 'critical', 'contact-name'],
      ['contact.email-missing', 'critical', 'contact-email'],
      ['contact.phone-missing', 'warning', 'contact-phone'],
      ['contact.location-missing', 'tip', 'contact-location'],
      ['contact.linkedin-missing', 'tip', 'contact-linkedin'],
    ]);
    expect(
      issues.every(
        (i) => i.section === 'contact' && i.focusSection === 'contact',
      ),
    ).toBe(true);
    expect(issues[0].key).toBe('contact.name-missing:contact.name');
  });

  it('treats whitespace-only values as missing', () => {
    const cv = perfectCv();
    cv.contact.name = '   ';
    expect(contactRules(ruleContext(cv)).map((i) => i.ruleId)).toEqual([
      'contact.name-missing',
    ]);
  });

  it('flags an invalid email as a warning instead of missing', () => {
    const cv = perfectCv();
    cv.contact.email = 'jane.example.com';
    expect(
      contactRules(ruleContext(cv)).map((i) => [i.ruleId, i.severity]),
    ).toEqual([['contact.email-invalid', 'warning']]);
  });
});
