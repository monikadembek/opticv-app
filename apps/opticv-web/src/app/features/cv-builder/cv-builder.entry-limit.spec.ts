import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Location } from '@angular/common';
import { signal, type ResourceStatus } from '@angular/core';
import { ActivatedRoute, convertToParamMap, Router } from '@angular/router';
import { MessageService } from 'primeng/api';
import { of } from 'rxjs';
import posthog from 'posthog-js';
import type {
  CvStructuredData,
  QuotaStatus,
  UsageStatus,
} from '@opticv/datatypes';
import { CvBuilder } from './cv-builder';
import { CvApiService } from '../../core/services/cv-api.service';
import { UserSettingsApiService } from '../../core/services/user-settings-api.service';
import { CvExportService } from '../cv-optimization/services/cv-export.service';

const mockStructuredData: CvStructuredData = {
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
  gdprClause: 'Custom clause text',
};

function makeUsage(
  builderUsed: number,
  storedUsed = 0,
  resetsAt: string | null = '2026-12-01T12:00:00.000Z',
): UsageStatus {
  const builderQuota: QuotaStatus = {
    feature: 'CV_BUILDER',
    used: builderUsed,
    limit: 5,
    remaining: Math.max(0, 5 - builderUsed),
    resetsAt,
  };
  return {
    quotas: [builderQuota],
    storedCvs: { used: storedUsed, limit: 30 },
  };
}

describe('CvBuilder entry limit check', () => {
  let fixture: ComponentFixture<CvBuilder>;
  let component: CvBuilder;
  let userSettingsApiService: {
    userProfile: {
      value: ReturnType<
        typeof signal<{
          subscription: { tier: string; status: string } | null;
        } | null>
      >;
    };
    usageStatus: {
      value: ReturnType<typeof signal<UsageStatus | null>>;
      status: ReturnType<typeof signal<ResourceStatus>>;
    };
    reloadUsageStatus: ReturnType<typeof vi.fn>;
  };

  const text = () => fixture.nativeElement.textContent as string;
  const nameInput = () => fixture.nativeElement.querySelector('#cv-name');

  function setUsage(usage: UsageStatus | null, status: ResourceStatus) {
    userSettingsApiService.usageStatus.value.set(usage);
    userSettingsApiService.usageStatus.status.set(status);
  }

  function setTier(tier: 'FREE' | 'BASIC' | 'PRO') {
    userSettingsApiService.userProfile.value.set({
      subscription: { tier, status: 'ACTIVE' },
    });
  }

  function setup(routeId: string | null, configureUsage?: () => void) {
    vi.stubGlobal(
      'ResizeObserver',
      vi.fn(function () {
        return { observe: vi.fn(), unobserve: vi.fn(), disconnect: vi.fn() };
      }),
    );
    TestBed.resetTestingModule();

    userSettingsApiService = {
      userProfile: {
        value: signal<{
          subscription: { tier: string; status: string } | null;
        } | null>(null),
      },
      usageStatus: {
        value: signal<UsageStatus | null>(makeUsage(0)),
        status: signal<ResourceStatus>('resolved'),
      },
      reloadUsageStatus: vi.fn(),
    };

    TestBed.configureTestingModule({
      imports: [CvBuilder],
      providers: [
        {
          provide: CvApiService,
          useValue: {
            getStructuredData: vi
              .fn()
              .mockReturnValue(of({ data: mockStructuredData, name: 'My CV' })),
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
        { provide: UserSettingsApiService, useValue: userSettingsApiService },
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
    configureUsage?.();
    TestBed.compileComponents();

    fixture = TestBed.createComponent(CvBuilder);
    component = fixture.componentInstance;
    fixture.detectChanges();
  }

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('reloads usage on entry in create mode', () => {
    setup(null);
    expect(userSettingsApiService.reloadUsageStatus).toHaveBeenCalledOnce();
  });

  it.each<ResourceStatus>(['loading', 'reloading', 'idle'])(
    'shows a checking state and no form while usage status is %s',
    (status) => {
      setup(null, () => setUsage(makeUsage(0), status));

      expect(component.entryLimitCheck()).toBe('checking');
      expect(text()).toContain('Checking your plan limits');
      expect(nameInput()).toBeNull();
    },
  );

  it('shows the form when usage resolves below the limits', () => {
    setup(null);

    expect(component.entryLimitCheck()).toBe('allowed');
    expect(nameInput()).toBeTruthy();
  });

  it('shows the CV builder limit panel when the quota is reached', () => {
    setup(null, () => {
      setTier('BASIC');
      setUsage(makeUsage(5), 'resolved');
    });

    expect(component.entryLimitCheck()).toBe('blocked');
    expect(component.blockReason()).toBe('CV_BUILDER');
    expect(nameInput()).toBeNull();
    expect(text()).toContain('5 of 5 CVs built');
    expect(text()).toContain('CVs built in the current billing period.');
    expect(text()).toContain('Your limit resets on Dec 1, 2026.');
    expect(text()).toContain('Upgrade your plan to build more.');
    expect(text()).toContain('Go to dashboard');
    expect(text()).toContain('View plans');
  });

  it('omits the reset date when the quota has no reset date', () => {
    setup(null, () => setUsage(makeUsage(5, 0, null), 'resolved'));

    expect(text()).not.toContain('Your limit resets on');
  });

  it('shows the stored CV limit panel when only the stored limit is reached', () => {
    setup(null, () => setUsage(makeUsage(1, 30), 'resolved'));

    expect(component.blockReason()).toBe('STORED_CVS');
    expect(nameInput()).toBeNull();
    expect(text()).toContain('30 of 30 CVs stored');
    expect(text()).toContain('Delete a CV from your dashboard');
    expect(text()).toContain('or upgrade your plan');
  });

  it('hides upgrade options for PRO users', () => {
    setup(null, () => {
      setTier('PRO');
      setUsage(makeUsage(5), 'resolved');
    });

    expect(text()).not.toContain('View plans');
    expect(text()).not.toContain('Upgrade your plan');
  });

  it('fails open and shows the form when usage fails to load', () => {
    setup(null, () => setUsage(null, 'error'));

    expect(component.entryLimitCheck()).toBe('allowed');
    expect(nameInput()).toBeTruthy();
  });

  it('keeps the entry decision when usage changes later', () => {
    setup(null);
    expect(component.entryLimitCheck()).toBe('allowed');

    setUsage(makeUsage(5), 'resolved');
    fixture.detectChanges();

    expect(component.entryLimitCheck()).toBe('allowed');
    expect(nameInput()).toBeTruthy();
  });

  it('decides once usage resolves after loading', () => {
    setup(null, () => setUsage(null, 'loading'));
    expect(component.entryLimitCheck()).toBe('checking');

    setUsage(makeUsage(5), 'resolved');
    fixture.detectChanges();

    expect(component.entryLimitCheck()).toBe('blocked');
  });

  it('keeps the CV builder panel content when usage is cleared after the decision', () => {
    setup(null, () => setUsage(makeUsage(5), 'resolved'));

    setUsage(null, 'reloading');
    fixture.detectChanges();

    expect(component.entryLimitCheck()).toBe('blocked');
    expect(text()).toContain('5 of 5 CVs built');
    expect(text()).toContain('CVs built in the current billing period.');
    expect(text()).toContain('Your limit resets on Dec 1, 2026.');
  });

  it('keeps the stored CV panel figures when usage changes after the decision', () => {
    setup(null, () => setUsage(makeUsage(1, 30), 'resolved'));

    setUsage(makeUsage(1, 12), 'resolved');
    fixture.detectChanges();

    expect(component.blockReason()).toBe('STORED_CVS');
    expect(text()).toContain('30 of 30 CVs stored');
    expect(text()).toContain('Delete a CV from your dashboard');
  });

  it('tracks the View plans click', () => {
    const captureSpy = vi.spyOn(posthog, 'capture');
    setup(null, () => setUsage(makeUsage(5), 'resolved'));

    const buttons = Array.from(
      fixture.nativeElement.querySelectorAll('button'),
    ) as HTMLButtonElement[];
    buttons.find((b) => b.textContent?.includes('View plans'))?.click();

    expect(captureSpy).toHaveBeenCalledWith('upgrade_cta_clicked', {
      page: 'cv_builder',
      place: 'cv_builder_limit_prompt',
    });
  });

  it('does not check limits in edit mode', () => {
    setup('doc-id', () => setUsage(makeUsage(5, 30), 'resolved'));

    expect(userSettingsApiService.reloadUsageStatus).not.toHaveBeenCalled();
    expect(component.entryLimitCheck()).toBe('allowed');
    expect(nameInput()).toBeTruthy();
  });
});
