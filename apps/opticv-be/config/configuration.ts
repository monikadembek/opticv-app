export const configuration = () => ({
  nodeEnv: process.env.NODE_ENV,
  port: parseInt(process.env.PORT || '3000', 10),
  databaseUrl: process.env.DATABASE_URL,
  directUrl: process.env.DIRECT_URL,
  supabase: {
    url: process.env.SUPABASE_URL,
    publishableKey: process.env.SUPABASE_PUBLISHABLE_KEY,
    webhookSecret: process.env.SUPABASE_WEBHOOK_SECRET,
    serviceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY,
  },
  r2: {
    accountId: process.env.R2_ACCOUNT_ID,
    accessKeyId: process.env.R2_ACCESS_KEY_ID,
    secretAccessKey: process.env.R2_SECRET_ACCESS_KEY,
    bucketName: process.env.R2_BUCKET_NAME,
    publicUrl: process.env.R2_PUBLIC_URL,
  },
  openai: {
    apiKey: process.env.OPENAI_API_KEY,
  },
  redis: {
    host: process.env.REDIS_HOST,
    port: parseInt(process.env.REDIS_PORT || '6379', 10),
    password: process.env.REDIS_PASSWORD,
    tls: process.env.REDIS_TLS === 'true',
  },
  bullmq: {
    concurrency: parseInt(process.env.BULLMQ_CONCURRENCY || '5', 10),
    stalledInterval: parseInt(
      process.env.BULLMQ_STALLED_INTERVAL || '300000',
      10,
    ),
    drainDelay: parseInt(process.env.BULLMQ_DRAIN_DELAY || '60', 10),
    removeOnCompleteAge: parseInt(
      process.env.BULLMQ_REMOVE_ON_COMPLETE_AGE || '3600',
      10,
    ),
    removeOnCompleteCount: parseInt(
      process.env.BULLMQ_REMOVE_ON_COMPLETE_COUNT || '100',
      10,
    ),
    removeOnFailAge: parseInt(
      process.env.BULLMQ_REMOVE_ON_FAIL_AGE || '604800',
      10,
    ),
  },
  frontendUrl: process.env.FRONTEND_URL,
  stripe: {
    secretKey: process.env.STRIPE_SECRET_KEY,
    webhookSecret: process.env.STRIPE_WEBHOOK_SECRET,
    priceBasic: process.env.STRIPE_PRICE_BASIC,
    pricePro: process.env.STRIPE_PRICE_PRO,
  },
  throttler: {
    apiIpTtl: parseInt(process.env.THROTTLER_API_IP_TTL || '900', 10),
    apiIpLimit: parseInt(process.env.THROTTLER_API_IP_LIMIT || '300', 10),
    apiUserTtl: parseInt(process.env.THROTTLER_API_USER_TTL || '900', 10),
    apiUserLimit: parseInt(process.env.THROTTLER_API_USER_LIMIT || '100', 10),
    aiIpTtl: parseInt(process.env.THROTTLER_AI_IP_TTL || '3600', 10),
    aiIpLimit: parseInt(process.env.THROTTLER_AI_IP_LIMIT || '50', 10),
    aiUserTtl: parseInt(process.env.THROTTLER_AI_USER_TTL || '3600', 10),
    aiUserLimit: parseInt(process.env.THROTTLER_AI_USER_LIMIT || '10', 10),
    assistIpTtl: parseInt(process.env.THROTTLER_ASSIST_IP_TTL || '3600', 10),
    assistIpLimit: parseInt(process.env.THROTTLER_ASSIST_IP_LIMIT || '200', 10),
    assistUserTtl: parseInt(
      process.env.THROTTLER_ASSIST_USER_TTL || '3600',
      10,
    ),
    assistUserLimit: parseInt(
      process.env.THROTTLER_ASSIST_USER_LIMIT || '60',
      10,
    ),
    storage:
      process.env.THROTTLER_STORAGE === 'redis'
        ? ('redis' as const)
        : ('memory' as const),
  },
});
