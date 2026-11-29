import { ComponentFixture, TestBed } from '@angular/core/testing';
import type { CvHealthIssue, CvHealthReport } from '../../utils/cv-health';
import { CvHealthPanel } from './cv-health-panel';

function issue(overrides: Partial<CvHealthIssue>): CvHealthIssue {
  return {
    ruleId: 'rule',
    key: `rule:${Math.random()}`,
    severity: 'warning',
    section: 'contact',
    focusSection: 'contact',
    fieldId: 'contact-name',
    message: 'Message',
    ...overrides,
  };
}

function report(overrides: Partial<CvHealthReport> = {}): CvHealthReport {
  return {
    score: 72,
    band: 'good-start',
    issues: [],
    counts: { critical: 0, warning: 0, tip: 0 },
    englishRulesApplied: true,
    summaryWordCount: 0,
    bulletHints: {},
    ...overrides,
  };
}

describe('CvHealthPanel', () => {
  let fixture: ComponentFixture<CvHealthPanel>;
  let element: HTMLElement;

  function render(value: CvHealthReport): void {
    fixture.componentRef.setInput('report', value);
    fixture.detectChanges();
  }

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CvHealthPanel],
    }).compileComponents();
    fixture = TestBed.createComponent(CvHealthPanel);
    element = fixture.nativeElement;
  });

  it('shows the score, band and counts in a polite live region', () => {
    render(report({ counts: { critical: 1, warning: 1, tip: 2 } }));
    const status = element.querySelector('[role="status"]');
    expect(status?.getAttribute('aria-live')).toBe('polite');
    expect(status?.textContent).toContain('Health score 72/100');
    expect(status?.textContent).toContain('Good start');
    expect(status?.textContent?.replace(/\s+/g, ' ')).toContain(
      '1 critical · 1 warning · 2 tips',
    );
    expect(element.querySelector('svg')?.getAttribute('aria-hidden')).toBe(
      'true',
    );
  });

  it('shows the empty state when there are no issues', () => {
    render(report({ score: 100, band: 'strong' }));
    expect(element.textContent).toContain('Looks great — no issues found.');
    expect(element.querySelectorAll('h3')).toHaveLength(0);
  });

  it('groups issues under section headings in a fixed order', () => {
    render(
      report({
        issues: [
          issue({
            key: 'a',
            section: 'format',
            fieldId: null,
            message: 'Too long',
          }),
          issue({ key: 'b', section: 'contact', message: 'Add name' }),
          issue({ key: 'c', section: 'skills', message: 'Add skills' }),
        ],
      }),
    );
    const headings = Array.from(element.querySelectorAll('h3')).map((h) =>
      h.textContent?.trim(),
    );
    expect(headings).toEqual(['Contact', 'Skills', 'Format']);
  });

  it('renders issues with a field as buttons that emit the issue', () => {
    const selectable = issue({ key: 'a', message: 'Add name' });
    render(
      report({
        issues: [
          selectable,
          issue({ key: 'b', fieldId: null, message: 'No field' }),
        ],
      }),
    );
    const emitted: CvHealthIssue[] = [];
    fixture.componentInstance.issueSelected.subscribe((value) =>
      emitted.push(value),
    );

    const buttons = element.querySelectorAll<HTMLButtonElement>(
      'button.health-issue',
    );
    expect(buttons).toHaveLength(1);
    expect(buttons[0].type).toBe('button');
    buttons[0].click();
    expect(emitted).toEqual([selectable]);
    expect(element.querySelectorAll('div.health-issue')).toHaveLength(1);
  });

  it('gives each issue a text alternative for its severity', () => {
    render(
      report({
        issues: [
          issue({ key: 'a', severity: 'critical' }),
          issue({ key: 'b', severity: 'tip' }),
        ],
      }),
    );
    const labels = Array.from(
      element.querySelectorAll('.health-issue .sr-only'),
    ).map((label) => label.textContent?.trim());
    expect(labels).toEqual(['Critical:', 'Tip:']);
  });

  it('shows the language note only when English rules were skipped', () => {
    render(report());
    expect(element.textContent).not.toContain(
      "doesn't appear to be in English",
    );
    render(report({ englishRulesApplied: false }));
    expect(element.textContent?.replace(/\s+/g, ' ')).toContain(
      "Your CV doesn't appear to be in English, so writing-style checks (action verbs, weak phrases, first-person) are skipped.",
    );
  });
});
