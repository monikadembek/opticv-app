import { ConfigService } from '@nestjs/config';
import { seconds, ThrottlerOptions } from '@nestjs/throttler';

type BucketConfig = {
  name: string;
  ttlKey: string;
  limitKey: string;
  defaultTtlSeconds: number;
  defaultLimit: number;
};

const BUCKETS: BucketConfig[] = [
  {
    name: 'api-ip',
    ttlKey: 'throttler.apiIpTtl',
    limitKey: 'throttler.apiIpLimit',
    defaultTtlSeconds: 900,
    defaultLimit: 300,
  },
  {
    name: 'api-user',
    ttlKey: 'throttler.apiUserTtl',
    limitKey: 'throttler.apiUserLimit',
    defaultTtlSeconds: 900,
    defaultLimit: 100,
  },
  {
    name: 'ai-ip',
    ttlKey: 'throttler.aiIpTtl',
    limitKey: 'throttler.aiIpLimit',
    defaultTtlSeconds: 3600,
    defaultLimit: 50,
  },
  {
    name: 'ai-user',
    ttlKey: 'throttler.aiUserTtl',
    limitKey: 'throttler.aiUserLimit',
    defaultTtlSeconds: 3600,
    defaultLimit: 10,
  },
  {
    name: 'assist-ip',
    ttlKey: 'throttler.assistIpTtl',
    limitKey: 'throttler.assistIpLimit',
    defaultTtlSeconds: 3600,
    defaultLimit: 200,
  },
  {
    name: 'assist-user',
    ttlKey: 'throttler.assistUserTtl',
    limitKey: 'throttler.assistUserLimit',
    defaultTtlSeconds: 3600,
    defaultLimit: 60,
  },
];

/**
 * @nestjs/throttler v6 expects `ttl` in milliseconds; configuration values are
 * kept in seconds and converted here.
 */
export function buildThrottlers(config: ConfigService): ThrottlerOptions[] {
  return BUCKETS.map((bucket) => ({
    name: bucket.name,
    ttl: seconds(config.get<number>(bucket.ttlKey) ?? bucket.defaultTtlSeconds),
    limit: config.get<number>(bucket.limitKey) ?? bucket.defaultLimit,
  }));
}
