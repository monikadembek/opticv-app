import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Location } from '@angular/common';
import { signal, type ResourceStatus } from '@angular/core';
import { ActivatedRoute, convertToParamMap, Router } from '@angular/router';
import { MessageService } from 'primeng/api';
import { of } from 'rxjs';
import type { CvStructuredData, UsageStatus } from '@opticv/datatypes';
import { CvBuilder } from './cv-builder';
import { CvApiService } from '../../core/services/cv-api.service';
import { UserSettingsApiService } from '../../core/services/user-settings-api.service';
import { CvExportService } from '../cv-optimization/services/cv-export.service';
import type { CvHealthIssue } from './utils/cv-health';

const storedCv: CvStructuredData = {
  contact: {
    name: 'Jane Doe',
    position: 'Engineer',
    email: 'jane@example.com',
    phone: null,
    location: null,
    linkedin: null,
    website: null,
  },
  summary: 'Experienced engineer',
  experience: [],
  education: [],
  skills: ['TypeScript', 'Angular'],
  certifications: [],
  projects: [],
  languages: [],
  other: null,
  gdprClause: null,
};

const usage: UsageStatus = {
  quotas: [
    {
      feature: 'CV_BUILDER',
      used: 0,
      limit: 5,
      remaining: 5,
      resetsAt: null,
    },
  ],
  storedCvs: { used: 0, limit: 30 },
};

function issue(overrides: Partial<CvHealthIssue>): CvHealthIssue {
  return {
    ruleId: 'contact.email-missing',
    key: 'contact.email-missing:contact.email',
    severity: 'critical',
    section: 'contact',
    focusSection: 'contact',
    fieldId: 'contact-email',
    message: 'Add an email address so recruiters can contact you.',
    ...overrides,
  };
}

describe('CvBuilder health checks', () => {
  let fixture: ComponentFixture<CvBuilder>;
  let component: CvBuilder;
  let scrollIntoView: ReturnType<
    typeof vi.fn<(arg?: boolean | ScrollIntoViewOptions) => void>
  >;

  const element = () => fixture.nativeElement as HTMLElement;
  const ruleIds = () => component.healthReport().issues.map((i) => i.ruleId);

  function setup(routeId: string | null = null): void {
    vi.stubGlobal(
      'ResizeObserver',
      vi.fn(function () {
        return { observe: vi.fn(), unobserve: vi.fn(), disconnect: vi.fn() };
      }),
    );
    scrollIntoView = vi.fn<(arg?: boolean | ScrollIntoViewOptions) => void>();
    HTMLElement.prototype.scrollIntoView = scrollIntoView;
    TestBed.resetTestingModule();

    TestBed.configureTestingModule({
      imports: [CvBuilder],
      providers: [
        {
          provide: CvApiService,
          useValue: {
            getStructuredData: vi
              .fn()
              .mockReturnValue(of({ data: storedCv, name: 'My CV' })),
            createManualCv: vi.fn(),
            updateStructuredData: vi.fn(),
            renameCv: vi.fn(),
          },
        },
        { provide: MessageService, useValue: { add: vi.fn() } },
        {
          provide: Router,
          useValue: {
            navigate: vi.fn(),
            lastSuccessfulNavigation: signal(null),
          },
        },
        { provide: Location, useValue: { back: vi.fn() } },
        {
          provide: UserSettingsApiService,
          useValue: {
            userProfile: { value: signal(null) },
            usageStatus: {
              value: signal<UsageStatus | null>(usage),
              status: signal<ResourceStatus>('resolved'),
            },
            reloadUsageStatus: vi.fn(),
          },
        },
        {
          provide: CvExportService,
          useValue: { exportToPdf: vi.fn(), exportToDocx: vi.fn() },
        },
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              paramMap: convertToParamMap(routeId ? { id: routeId } : {}),
            },
          },
        },
      ],
    });
    TestBed.compileComponents();

    fixture = TestBed.createComponent(CvBuilder);
    component = fixture.componentInstance;
    fixture.detectChanges();
  }

  function flushDebounce(): void {
    fixture.detectChanges();
    vi.advanceTimersByTime(300);
    fixture.detectChanges();
  }

  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  describe('side tabs', () => {
    beforeEach(() => setup());

    it('shows Preview and Checks tabs with Preview selected by default', () => {
      const tabs = Array.from(element().querySelectorAll('[role="tab"]'));
      expect(
        tabs.map((tab) => tab.textContent?.trim().split(/\s+/)[0]),
      ).toEqual(['Preview', 'Checks']);
      expect(tabs[0].getAttribute('aria-selected')).toBe('true');
      expect(component.activeSideTab()).toBe('preview');
    });

    it('labels the Checks tab with the score and issue count', () => {
      const report = component.healthReport();
      const checksTab = element().querySelectorAll('[role="tab"]')[1];
      expect(checksTab.getAttribute('aria-label')).toBe(
        `Checks, score ${report.score} out of 100, ${report.issues.length} issues`,
      );
    });

    it('labels the Checks tab with a score of 0 for a new empty CV', () => {
      const issues = component.healthReport().issues.length;
      const checksTab = element().querySelectorAll('[role="tab"]')[1];
      expect(checksTab.getAttribute('aria-label')).toBe(
        `Checks, score 0 out of 100, ${issues} issues`,
      );
    });

    it('keeps the preview mounted while the Checks tab is active', () => {
      component.onSideTabChange('checks');
      fixture.detectChanges();
      expect(component.activeSideTab()).toBe('checks');
      const previewPanel = element().querySelector('.builder-preview-panel');
      expect(previewPanel?.querySelector('app-cv-a4-preview')).not.toBeNull();
      expect(element().querySelector('app-cv-health-panel')).not.toBeNull();
    });

    it('falls back to the preview tab for unknown values', () => {
      component.onSideTabChange(undefined);
      expect(component.activeSideTab()).toBe('preview');
    });
  });

  describe('report', () => {
    it('updates only after the debounce', () => {
      setup();
      expect(ruleIds()).toContain('contact.name-missing');

      component.updateContactField('name', 'Jane Doe');
      fixture.detectChanges();
      vi.advanceTimersByTime(299);
      fixture.detectChanges();
      expect(ruleIds()).toContain('contact.name-missing');

      vi.advanceTimersByTime(1);
      fixture.detectChanges();
      expect(ruleIds()).not.toContain('contact.name-missing');
    });

    it('includes the page count reported by the preview', () => {
      setup();
      expect(ruleIds()).not.toContain('format.too-long');
      component.pageCount.set(3);
      expect(ruleIds()).toContain('format.too-long');
    });

    it('scales the score of a loaded CV by its completeness', () => {
      setup('doc-id');
      flushDebounce();
      const report = component.healthReport();
      expect(report.score).toBe(54);
      const checksTab = element().querySelectorAll('[role="tab"]')[1];
      expect(checksTab.getAttribute('aria-label')).toBe(
        `Checks, score 54 out of 100, ${report.issues.length} issues`,
      );
    });

    it('scores a new CV with contact details only at a quarter', () => {
      setup();
      component.updateContactField('name', 'Jane Doe');
      component.updateContactField('email', 'jane@example.com');
      component.updateContactField('phone', '+48 123 456 789');
      flushDebounce();
      expect(component.healthReport().score).toBe(18);
      expect(
        element()
          .querySelectorAll('[role="tab"]')[1]
          .getAttribute('aria-label'),
      ).toContain('score 18 out of 100');
    });

    it('analyses the loaded CV in edit mode', () => {
      setup('doc-id');
      flushDebounce();
      expect(ruleIds()).not.toContain('contact.name-missing');
      expect(ruleIds()).toContain('skills.too-few');
    });

    it('shows the summary word count hint linked to the textarea', () => {
      setup('doc-id');
      flushDebounce();
      const textarea = element().querySelector('#summary-text');
      expect(textarea?.getAttribute('aria-describedby')).toBe(
        'summary-text-hint',
      );
      expect(
        element()
          .querySelector('#summary-text-hint')
          ?.textContent?.replace(/\s+/g, ' ')
          .trim(),
      ).toBe('2 words · recommended 40–90');
    });

    it('does not affect unsaved changes', () => {
      setup('doc-id');
      flushDebounce();
      component.pageCount.set(4);
      fixture.detectChanges();
      expect(component.hasUnsavedChanges()).toBe(false);
    });
  });

  describe('selecting an issue', () => {
    beforeEach(() => setup());

    it('expands a collapsed section and focuses the field', () => {
      component.setCollapsed('contact', true);
      fixture.detectChanges();

      component.onIssueSelected(issue({}));
      fixture.detectChanges();
      TestBed.tick();

      expect(component.isCollapsed('contact')).toBe(false);
      expect(document.activeElement?.id).toBe('contact-email');
      expect(scrollIntoView).toHaveBeenCalledWith({
        behavior: 'smooth',
        block: 'center',
      });
    });

    it('focuses the field when the issue is clicked in the Checks panel', () => {
      component.onSideTabChange('checks');
      fixture.detectChanges();

      const button = Array.from(
        element().querySelectorAll<HTMLButtonElement>(
          'app-cv-health-panel button',
        ),
      ).find((b) => b.textContent?.includes('Add an email address'));
      button?.click();
      fixture.detectChanges();
      TestBed.tick();

      expect(document.activeElement?.id).toBe('contact-email');
    });

    it('does nothing when the field no longer exists', () => {
      expect(() => {
        component.onIssueSelected(
          issue({ fieldId: 'exp-9-bullet-9', focusSection: 'experience' }),
        );
        fixture.detectChanges();
        TestBed.tick();
      }).not.toThrow();
      expect(scrollIntoView).not.toHaveBeenCalled();
    });

    it('ignores issues without a field', () => {
      component.setCollapsed('experience', true);
      component.onIssueSelected(
        issue({ fieldId: null, focusSection: 'experience' }),
      );
      expect(component.isCollapsed('experience')).toBe(true);
    });
  });
});
