import { ConfigService } from '@nestjs/config';
import { buildThrottlers } from './throttler-config';

const makeConfig = (values: Record<string, number>): ConfigService =>
  ({
    get: <T>(key: string) => values[key] as T | undefined,
  }) as unknown as ConfigService;

describe('buildThrottlers', () => {
  it('returns all six buckets with default limits and ttl in milliseconds', () => {
    const throttlers = buildThrottlers(makeConfig({}));

    expect(throttlers).toEqual([
      { name: 'api-ip', ttl: 900_000, limit: 300 },
      { name: 'api-user', ttl: 900_000, limit: 100 },
      { name: 'ai-ip', ttl: 3_600_000, limit: 50 },
      { name: 'ai-user', ttl: 3_600_000, limit: 10 },
      { name: 'assist-ip', ttl: 3_600_000, limit: 200 },
      { name: 'assist-user', ttl: 3_600_000, limit: 60 },
    ]);
  });

  it('converts configured seconds to milliseconds', () => {
    const throttlers = buildThrottlers(
      makeConfig({
        'throttler.assistUserTtl': 120,
        'throttler.assistUserLimit': 5,
        'throttler.aiUserTtl': 60,
      }),
    );

    expect(throttlers.find((t) => t.name === 'assist-user')).toEqual({
      name: 'assist-user',
      ttl: 120_000,
      limit: 5,
    });
    expect(throttlers.find((t) => t.name === 'ai-user')?.ttl).toBe(60_000);
  });
});
