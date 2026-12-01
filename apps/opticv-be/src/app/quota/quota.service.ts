import { ForbiddenException, Injectable } from '@nestjs/common';
import type {
  LimitedFeature,
  QuotaStatus,
  SubscriptionStatus,
  SubscriptionTier,
} from '@opticv/datatypes';
import { getEffectiveTier, TIER_LIMITS } from '@opticv/datatypes';
import { Prisma } from '../../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';

const UNIQUE_CONSTRAINT_VIOLATION = 'P2002';

export type TierAndPeriod = {
  tier: SubscriptionTier;
  periodStart: Date;
  periodEnd: Date | null;
  cancelAtPeriodEnd: boolean;
};

@Injectable()
export class QuotaService {
  constructor(private readonly prisma: PrismaService) {}

  async resolveTierAndPeriod(userId: string): Promise<TierAndPeriod> {
    const subscription = await this.prisma.subscription.findUnique({
      where: { userId },
      select: {
        tier: true,
        status: true,
        currentPeriodStart: true,
        currentPeriodEnd: true,
        cancelAtPeriodEnd: true,
      },
    });
    const effectiveTier = subscription
      ? getEffectiveTier(
          subscription.tier as SubscriptionTier,
          subscription.status as SubscriptionStatus,
        )
      : 'FREE';
    return {
      tier: effectiveTier,
      periodStart: subscription?.currentPeriodStart ?? new Date(),
      periodEnd: subscription?.currentPeriodEnd ?? null,
      cancelAtPeriodEnd: subscription?.cancelAtPeriodEnd ?? false,
    };
  }

  async refund(
    userId: string,
    feature: LimitedFeature,
    periodStart: Date,
  ): Promise<void> {
    await this.prisma.usageQuota.updateMany({
      where: { userId, feature, periodStart, count: { gt: 0 } },
      data: { count: { decrement: 1 } },
    });
  }

  async checkAndConsume(
    userId: string,
    feature: LimitedFeature,
    tier: SubscriptionTier,
    periodStart: Date,
    periodEnd: Date | null,
    cancelAtPeriodEnd: boolean,
  ): Promise<void> {
    const limit = TIER_LIMITS[tier].features[feature];
    const resetsAt = periodEnd?.toISOString() ?? null;

    if (limit === 0) {
      throw new ForbiddenException({
        code: 'FEATURE_NOT_AVAILABLE',
        feature,
        limit,
        resetsAt,
        cancelAtPeriodEnd,
      });
    }

    const runAttempt = () =>
      this.prisma.$transaction(async (tx) => {
        const row = await tx.usageQuota.upsert({
          where: {
            userId_feature_periodStart: { userId, feature, periodStart },
          },
          create: { userId, feature, periodStart, count: 0 },
          update: {},
        });

        const result = await tx.usageQuota.updateMany({
          where: { id: row.id, count: { lt: limit } },
          data: { count: { increment: 1 } },
        });

        return result.count > 0;
      });

    let consumed: boolean;
    try {
      consumed = await runAttempt();
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === UNIQUE_CONSTRAINT_VIOLATION
      ) {
        consumed = await runAttempt();
      } else {
        throw error;
      }
    }

    if (!consumed) {
      throw new ForbiddenException({
        code: 'QUOTA_EXCEEDED',
        feature,
        limit,
        resetsAt,
        cancelAtPeriodEnd,
      });
    }
  }

  async getQuotaStatus(
    userId: string,
    tier: SubscriptionTier,
    periodStart: Date,
    periodEnd: Date | null,
  ): Promise<QuotaStatus[]> {
    const resetsAt = periodEnd?.toISOString() ?? null;

    const rows = await this.prisma.usageQuota.findMany({
      where: { userId, periodStart },
    });
    const usedByFeature = new Map(rows.map((row) => [row.feature, row.count]));

    return (Object.keys(TIER_LIMITS[tier].features) as LimitedFeature[]).map(
      (feature) => {
        const limit = TIER_LIMITS[tier].features[feature];
        const used = usedByFeature.get(feature) ?? 0;
        return {
          feature,
          used,
          limit,
          remaining: Math.max(0, limit - used),
          resetsAt,
        };
      },
    );
  }
}
