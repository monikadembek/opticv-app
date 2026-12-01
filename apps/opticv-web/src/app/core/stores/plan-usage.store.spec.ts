import { signal, type ResourceStatus } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import type { QuotaStatus, UsageStatus, UserProfile } from '@opticv/datatypes';
import { PlanUsageStore } from './plan-usage.store';
import { UserSettingsApiService } from '../services/user-settings-api.service';

type Subscription = NonNullable<UserProfile['subscription']>;

function profileWith(subscription: Partial<Subscription> | null): UserProfile {
  return {
    id: 'user-1',
    email: 'user@example.com',
    displayName: null,
    avatarUrl: null,
    subscription: subscription
      ? {
          tier: 'FREE',
          status: 'ACTIVE',
          cancelAtPeriodEnd: false,
          currentPeriodEnd: null,
          ...subscription,
        }
      : null,
    notifications: { productUpdatesEnabled: false, weeklyTipsEnabled: false },
  };
}

const usage: UsageStatus = {
  quotas: [
    {
      feature: 'CV_OPTIMIZATION',
      used: 2,
      limit: 10,
      remaining: 8,
      resetsAt: '2026-12-01T00:00:00.000Z',
    },
    {
      feature: 'COVER_LETTER',
      used: 0,
      limit: 10,
      remaining: 10,
      resetsAt: '2026-12-01T00:00:00.000Z',
    },
  ],
  storedCvs: { used: 3, limit: 5 },
};

const cvBuilderQuota = (used: number, limit = 5): QuotaStatus => ({
  feature: 'CV_BUILDER',
  used,
  limit,
  remaining: Math.max(0, limit - used),
  resetsAt: '2026-12-01T00:00:00.000Z',
});

describe('PlanUsageStore', () => {
  let profile: ReturnType<typeof signal<UserProfile | null>>;
  let usageStatus: ReturnType<typeof signal<UsageStatus | null>>;
  let usageStatusState: ReturnType<typeof signal<ResourceStatus>>;
  let reloadUsageStatus: ReturnType<typeof vi.fn>;

  function createStore() {
    return TestBed.inject(PlanUsageStore);
  }

  beforeEach(() => {
    TestBed.resetTestingModule();
    profile = signal<UserProfile | null>(null);
    usageStatus = signal<UsageStatus | null>(null);
    usageStatusState = signal<ResourceStatus>('idle');
    reloadUsageStatus = vi.fn();

    TestBed.configureTestingModule({
      providers: [
        {
          provide: UserSettingsApiService,
          useValue: {
            userProfile: { value: profile },
            usageStatus: { value: usageStatus, status: usageStatusState },
            reloadUsageStatus,
          },
        },
      ],
    });
  });

  describe('effectiveTier and canUpgrade', () => {
    it('is null and upgradable when the profile is not loaded', () => {
      const store = createStore();
      expect(store.effectiveTier()).toBeNull();
      expect(store.canUpgrade()).toBe(true);
    });

    it('is null and upgradable when the profile has no subscription', () => {
      profile.set(profileWith(null));
      const store = createStore();
      expect(store.effectiveTier()).toBeNull();
      expect(store.canUpgrade()).toBe(true);
    });

    it('is upgradable on FREE', () => {
      profile.set(profileWith({ tier: 'FREE' }));
      const store = createStore();
      expect(store.effectiveTier()).toBe('FREE');
      expect(store.canUpgrade()).toBe(true);
    });

    it('is not upgradable on an active PRO plan', () => {
      profile.set(profileWith({ tier: 'PRO', status: 'ACTIVE' }));
      const store = createStore();
      expect(store.effectiveTier()).toBe('PRO');
      expect(store.canUpgrade()).toBe(false);
    });

    it('falls back to FREE for a past-due BASIC plan', () => {
      profile.set(profileWith({ tier: 'BASIC', status: 'PAST_DUE' }));
      const store = createStore();
      expect(store.effectiveTier()).toBe('FREE');
      expect(store.canUpgrade()).toBe(true);
    });
  });

  describe('resetLabel', () => {
    it('is "Resets" by default', () => {
      expect(createStore().resetLabel()).toBe('Resets');
    });

    it('is "Access ends" when the plan is canceled at period end', () => {
      profile.set(profileWith({ tier: 'BASIC', cancelAtPeriodEnd: true }));
      expect(createStore().resetLabel()).toBe('Access ends');
    });
  });

  describe('usage', () => {
    it('is null while usage is not loaded', () => {
      const store = createStore();
      expect(store.optimizationQuota()).toBeNull();
      expect(store.storedCvs()).toBeNull();
      expect(store.isAtCvLimit()).toBe(false);
    });

    it('exposes the CV optimization quota and stored CVs', () => {
      usageStatus.set(usage);
      const store = createStore();
      expect(store.optimizationQuota()).toEqual(usage.quotas[0]);
      expect(store.storedCvs()).toEqual({ used: 3, limit: 5 });
      expect(store.isAtCvLimit()).toBe(false);
    });

    it('returns null when the CV optimization quota is missing', () => {
      usageStatus.set({ ...usage, quotas: [usage.quotas[1]] });
      expect(createStore().optimizationQuota()).toBeNull();
    });

    it('is at the CV limit when used equals the limit', () => {
      usageStatus.set({ ...usage, storedCvs: { used: 5, limit: 5 } });
      expect(createStore().isAtCvLimit()).toBe(true);
    });

    it('is at the CV limit when used exceeds the limit', () => {
      usageStatus.set({ ...usage, storedCvs: { used: 6, limit: 5 } });
      expect(createStore().isAtCvLimit()).toBe(true);
    });
  });

  describe('CV builder limits', () => {
    it('exposes the usage resource status', () => {
      const store = createStore();
      expect(store.usageStatusState()).toBe('idle');
      usageStatusState.set('resolved');
      expect(store.usageStatusState()).toBe('resolved');
    });

    it('is not blocked while usage is not loaded', () => {
      const store = createStore();
      expect(store.cvBuilderQuota()).toBeNull();
      expect(store.isAtCvBuilderLimit()).toBe(false);
      expect(store.cvBuilderBlockReason()).toBeNull();
      expect(store.isCvBuilderBlocked()).toBe(false);
    });

    it('returns null when the CV builder quota is missing', () => {
      usageStatus.set(usage);
      expect(createStore().cvBuilderQuota()).toBeNull();
    });

    it('exposes the CV builder quota and is not blocked below limits', () => {
      const quota = cvBuilderQuota(2);
      usageStatus.set({ ...usage, quotas: [...usage.quotas, quota] });
      const store = createStore();
      expect(store.cvBuilderQuota()).toEqual(quota);
      expect(store.isAtCvBuilderLimit()).toBe(false);
      expect(store.cvBuilderBlockReason()).toBeNull();
      expect(store.isCvBuilderBlocked()).toBe(false);
    });

    it.each([5, 6])(
      'is blocked by the CV builder quota when used is %i of 5',
      (used) => {
        usageStatus.set({
          ...usage,
          quotas: [...usage.quotas, cvBuilderQuota(used)],
        });
        const store = createStore();
        expect(store.isAtCvBuilderLimit()).toBe(true);
        expect(store.cvBuilderBlockReason()).toBe('CV_BUILDER');
        expect(store.isCvBuilderBlocked()).toBe(true);
      },
    );

    it('is blocked by stored CVs when only the stored CV limit is reached', () => {
      usageStatus.set({
        quotas: [...usage.quotas, cvBuilderQuota(1)],
        storedCvs: { used: 5, limit: 5 },
      });
      const store = createStore();
      expect(store.cvBuilderBlockReason()).toBe('STORED_CVS');
      expect(store.isCvBuilderBlocked()).toBe(true);
    });

    it('reports the CV builder reason when both limits are reached', () => {
      usageStatus.set({
        quotas: [...usage.quotas, cvBuilderQuota(5)],
        storedCvs: { used: 5, limit: 5 },
      });
      expect(createStore().cvBuilderBlockReason()).toBe('CV_BUILDER');
    });
  });

  describe('cvAssistQuota', () => {
    const assistQuota = (used: number, limit = 15): QuotaStatus => ({
      feature: 'CV_ASSIST',
      used,
      limit,
      remaining: Math.max(0, limit - used),
      resetsAt: '2026-12-01T00:00:00.000Z',
    });

    it('is null and not at the limit when the quota is missing', () => {
      usageStatus.set(usage);
      const store = createStore();
      expect(store.cvAssistQuota()).toBeNull();
      expect(store.isAtCvAssistLimit()).toBe(false);
    });

    it('returns the CV_ASSIST quota below the limit', () => {
      usageStatus.set({ ...usage, quotas: [...usage.quotas, assistQuota(3)] });
      const store = createStore();
      expect(store.cvAssistQuota()).toEqual(assistQuota(3));
      expect(store.isAtCvAssistLimit()).toBe(false);
    });

    it('is at the limit when used reaches the limit', () => {
      usageStatus.set({ ...usage, quotas: [assistQuota(15)] });
      expect(createStore().isAtCvAssistLimit()).toBe(true);
    });
  });

  it('reload delegates to reloadUsageStatus', () => {
    createStore().reload();
    expect(reloadUsageStatus).toHaveBeenCalledOnce();
  });
});
