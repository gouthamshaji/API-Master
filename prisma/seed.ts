/**
 * APIMaster Database Seed
 *
 * Creates:
 *  - 5 API categories
 *  - 8 sample published APIs with realistic mock responses
 *  - 1 admin user
 *  - 2 regular users (demo + test)
 *  - 4 active subscriptions
 *  - 4 API keys (1 per subscription) — raw keys printed at end
 *  - ~30 historical request logs (success + failed mix)
 *  - Quota transactions matching the log history
 *
 * Usage:  npx prisma db seed
 */

import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';

// ── Prisma client (Prisma 7 requires adapter) ─────────────────────────────────
const adapter = new PrismaPg({
  connectionString: process.env.DATABASE_URL!,
});
const prisma = new PrismaClient({ adapter });

// ── Helpers ───────────────────────────────────────────────────────────────────
function generateKey() {
  const hex = crypto.randomBytes(32).toString('hex');
  const raw = `amk_${hex}`;
  const hash = crypto.createHash('sha256').update(raw).digest('hex');
  return { raw, hash, prefix: raw.substring(0, 10), lastFour: raw.slice(-4) };
}

function daysAgo(n: number) {
  return new Date(Date.now() - n * 24 * 60 * 60 * 1000);
}

function hoursAgo(n: number) {
  return new Date(Date.now() - n * 60 * 60 * 1000);
}

// ─────────────────────────────────────────────────────────────────────────────

async function main() {
  console.log('\n🌱  Seeding APIMaster database…\n');

  // ── 1. Categories ─────────────────────────────────────────────────────────
  console.log('Creating categories…');
  const [weather, finance, aiml, data, comms] = await Promise.all([
    prisma.apiCategory.upsert({
      where: { slug: 'weather' },
      update: {},
      create: { name: 'Weather', slug: 'weather', description: 'Real-time and forecast weather data', icon: 'Cloud', displayOrder: 1 },
    }),
    prisma.apiCategory.upsert({
      where: { slug: 'finance' },
      update: {},
      create: { name: 'Finance', slug: 'finance', description: 'Stock prices, forex, crypto and financial data', icon: 'TrendingUp', displayOrder: 2 },
    }),
    prisma.apiCategory.upsert({
      where: { slug: 'ai-ml' },
      update: {},
      create: { name: 'AI & ML', slug: 'ai-ml', description: 'Machine learning and AI inference APIs', icon: 'Brain', displayOrder: 3 },
    }),
    prisma.apiCategory.upsert({
      where: { slug: 'data' },
      update: {},
      create: { name: 'Data', slug: 'data', description: 'Location, demographics, and reference data', icon: 'Database', displayOrder: 4 },
    }),
    prisma.apiCategory.upsert({
      where: { slug: 'communication' },
      update: {},
      create: { name: 'Communication', slug: 'communication', description: 'SMS, email, and notification APIs', icon: 'MessageSquare', displayOrder: 5 },
    }),
  ]);
  console.log('  ✓  5 categories');

  // ── 2. APIs ───────────────────────────────────────────────────────────────
  console.log('Creating APIs…');
  const now = new Date();

  const [weatherApi, stocksApi, sentimentApi, geoApi, forexApi, imageApi, nlpApi, smsApi] =
    await Promise.all([
      prisma.api.upsert({
        where: { slug: 'weather-current' },
        update: { status: 'PUBLISHED', publishedAt: now },
        create: {
          name: 'Weather Current', slug: 'weather-current',
          description: 'Real-time weather data for any city worldwide. Returns temperature, humidity, wind speed, and conditions.',
          categoryId: weather.id, endpoint: 'https://api.example.com/v1/weather/current',
          quotaPackSize: 1000, pricingLabel: '$9.99 / pack', version: '1.0.0',
          status: 'PUBLISHED', publishedAt: now,
          mockResponse: {
            city: 'San Francisco', country: 'US', temperature: 18.5,
            feels_like: 17.2, humidity: 72, wind_speed: 14.3,
            condition: 'Partly Cloudy', icon: '02d', timestamp: '2026-05-27T07:30:00Z',
          },
        },
      }),
      prisma.api.upsert({
        where: { slug: 'stock-quotes' },
        update: { status: 'PUBLISHED', publishedAt: now },
        create: {
          name: 'Stock Quotes', slug: 'stock-quotes',
          description: 'Real-time and delayed stock price quotes for NYSE, NASDAQ, and global exchanges. Includes OHLCV data.',
          categoryId: finance.id, endpoint: 'https://api.example.com/v1/stocks/quote',
          quotaPackSize: 500, pricingLabel: '$19.99 / pack', version: '1.0.0',
          status: 'PUBLISHED', publishedAt: now,
          mockResponse: {
            symbol: 'AAPL', name: 'Apple Inc.', price: 189.45, change: 2.31,
            change_percent: 1.23, volume: 58432109, market_cap: '2.98T', pe_ratio: 29.4,
            timestamp: '2026-05-27T14:30:00Z',
          },
        },
      }),
      prisma.api.upsert({
        where: { slug: 'text-sentiment' },
        update: { status: 'PUBLISHED', publishedAt: now },
        create: {
          name: 'Text Sentiment', slug: 'text-sentiment',
          description: 'Analyze the sentiment of any text using ML. Returns positive, negative, or neutral classification with confidence score.',
          categoryId: aiml.id, endpoint: 'https://api.example.com/v1/ai/sentiment',
          quotaPackSize: 2000, pricingLabel: '$14.99 / pack', version: '1.0.0',
          status: 'PUBLISHED', publishedAt: now,
          mockResponse: {
            text: 'The product is absolutely fantastic!',
            sentiment: 'POSITIVE', confidence: 0.97,
            scores: { positive: 0.97, neutral: 0.02, negative: 0.01 },
            language: 'en', processing_time_ms: 42,
          },
        },
      }),
      prisma.api.upsert({
        where: { slug: 'ip-geolocation' },
        update: { status: 'PUBLISHED', publishedAt: now },
        create: {
          name: 'IP Geolocation', slug: 'ip-geolocation',
          description: 'Look up the geographic location of any IP address. Returns country, city, timezone, ISP, and coordinates.',
          categoryId: data.id, endpoint: 'https://api.example.com/v1/geo/ip',
          quotaPackSize: 1000, pricingLabel: '$4.99 / pack', version: '1.0.0',
          status: 'PUBLISHED', publishedAt: now,
          mockResponse: {
            ip: '8.8.8.8', country: 'United States', country_code: 'US',
            region: 'California', city: 'Mountain View',
            latitude: 37.386, longitude: -122.0838,
            timezone: 'America/Los_Angeles', isp: 'Google LLC', org: 'Google Public DNS',
          },
        },
      }),
      prisma.api.upsert({
        where: { slug: 'currency-exchange' },
        update: { status: 'PUBLISHED', publishedAt: now },
        create: {
          name: 'Currency Exchange', slug: 'currency-exchange',
          description: 'Live and historical currency exchange rates for 170+ currencies. Includes crypto pairs.',
          categoryId: finance.id, endpoint: 'https://api.example.com/v1/forex/rates',
          quotaPackSize: 1500, pricingLabel: '$12.99 / pack', version: '1.0.0',
          status: 'PUBLISHED', publishedAt: now,
          mockResponse: {
            base: 'USD', timestamp: '2026-05-27T12:00:00Z',
            rates: { EUR: 0.9234, GBP: 0.7891, JPY: 149.23, INR: 83.42, AUD: 1.5231, CAD: 1.3654, BTC: 0.000016 },
          },
        },
      }),
      prisma.api.upsert({
        where: { slug: 'image-generation' },
        update: { status: 'PUBLISHED', publishedAt: now },
        create: {
          name: 'Image Generation', slug: 'image-generation',
          description: 'Generate high-quality images from text prompts using diffusion models. Returns image URLs.',
          categoryId: aiml.id, endpoint: 'https://api.example.com/v1/ai/image/generate',
          quotaPackSize: 100, pricingLabel: '$29.99 / pack', version: '1.0.0',
          status: 'PUBLISHED', publishedAt: now,
          mockResponse: {
            prompt: 'A futuristic city skyline at sunset with neon lights',
            image_url: 'https://picsum.photos/1024/1024?random=42',
            width: 1024, height: 1024, model: 'stable-diffusion-xl',
            generation_time_ms: 3240, seed: 42,
          },
        },
      }),
      prisma.api.upsert({
        where: { slug: 'text-summarizer' },
        update: { status: 'PUBLISHED', publishedAt: now },
        create: {
          name: 'Text Summarizer', slug: 'text-summarizer',
          description: 'Summarize long articles, documents, or web pages into concise summaries using NLP.',
          categoryId: aiml.id, endpoint: 'https://api.example.com/v1/ai/summarize',
          quotaPackSize: 500, pricingLabel: '$24.99 / pack', version: '1.0.0',
          status: 'PUBLISHED', publishedAt: now,
          mockResponse: {
            original_length: 2847,
            summary: 'Researchers have developed a new machine learning approach that significantly reduces training time while improving model accuracy across multiple benchmarks.',
            summary_length: 147, compression_ratio: 0.95, language: 'en',
          },
        },
      }),
      prisma.api.upsert({
        where: { slug: 'sms-verify' },
        update: { status: 'PUBLISHED', publishedAt: now },
        create: {
          name: 'SMS Verify', slug: 'sms-verify',
          description: 'Send OTP codes via SMS for user verification. Supports 190+ countries with automatic carrier routing.',
          categoryId: comms.id, endpoint: 'https://api.example.com/v1/sms/send',
          quotaPackSize: 200, pricingLabel: '$34.99 / pack', version: '1.0.0',
          status: 'PUBLISHED', publishedAt: now,
          mockResponse: {
            to: '+14155552671', status: 'sent', message_id: 'msg_abc123xyz',
            carrier: 'AT&T', country: 'US', cost: 0.0075, sent_at: '2026-05-27T07:30:00Z',
          },
        },
      }),
    ]);
  console.log('  ✓  8 APIs');

  // ── 3. Users ──────────────────────────────────────────────────────────────
  console.log('Creating users…');

  const adminHash = await bcrypt.hash('Admin@123', 10);
  const admin = await prisma.user.upsert({
    where: { email: 'admin@apimaster.com' },
    update: {},
    create: { name: 'APIMaster Admin', email: 'admin@apimaster.com', passwordHash: adminHash, role: 'ADMIN' },
  });

  const demoHash = await bcrypt.hash('Demo@123', 10);
  const demoUser = await prisma.user.upsert({
    where: { email: 'demo@apimaster.com' },
    update: {},
    create: { name: 'Demo Developer', email: 'demo@apimaster.com', passwordHash: demoHash, role: 'USER' },
  });

  const testHash = await bcrypt.hash('Test@123', 10);
  const testUser = await prisma.user.upsert({
    where: { email: 'test@apimaster.com' },
    update: {},
    create: { name: 'Test Engineer', email: 'test@apimaster.com', passwordHash: testHash, role: 'USER' },
  });

  console.log(`  ✓  3 users (1 admin + 2 regular)`);
  void admin; // admin created for completeness

  // ── 4. Subscriptions ──────────────────────────────────────────────────────
  console.log('Creating subscriptions…');

  // Helper: find existing active subscription or create a new one
  async function findOrCreateSubscription(params: {
    userId: string; apiId: string; totalQuota: number;
    remainingQuota: number; createdAt: Date;
  }) {
    const existing = await prisma.subscription.findFirst({
      where: { userId: params.userId, apiId: params.apiId, deletedAt: null },
    });
    if (existing) return existing;
    return prisma.subscription.create({
      data: {
        userId: params.userId, apiId: params.apiId, status: 'ACTIVE',
        totalQuota: params.totalQuota, remainingQuota: params.remainingQuota,
        originalQuota: params.totalQuota, createdAt: params.createdAt,
      },
    });
  }

  // demo user: Weather (200 used out of 1000) + Text Sentiment (50 used out of 2000)
  const demoWeatherSub = await findOrCreateSubscription({
    userId: demoUser.id, apiId: weatherApi.id,
    totalQuota: 1000, remainingQuota: 800, createdAt: daysAgo(14),
  });

  const demoSentimentSub = await findOrCreateSubscription({
    userId: demoUser.id, apiId: sentimentApi.id,
    totalQuota: 2000, remainingQuota: 1950, createdAt: daysAgo(7),
  });

  // test user: Stock Quotes (50 used out of 500) + IP Geolocation (10 used out of 1000)
  const testStocksSub = await findOrCreateSubscription({
    userId: testUser.id, apiId: stocksApi.id,
    totalQuota: 500, remainingQuota: 450, createdAt: daysAgo(5),
  });

  const testGeoSub = await findOrCreateSubscription({
    userId: testUser.id, apiId: geoApi.id,
    totalQuota: 1000, remainingQuota: 990, createdAt: daysAgo(2),
  });

  console.log('  ✓  4 subscriptions');

  // ── 5. API Keys ───────────────────────────────────────────────────────────
  console.log('Generating API keys…');

  const keyDefs = [
    { name: 'demo-weather-key', userId: demoUser.id, subscriptionId: demoWeatherSub!.id, createdAt: daysAgo(14) },
    { name: 'demo-sentiment-key', userId: demoUser.id, subscriptionId: demoSentimentSub!.id, createdAt: daysAgo(7) },
    { name: 'test-stocks-key', userId: testUser.id, subscriptionId: testStocksSub!.id, createdAt: daysAgo(5) },
    { name: 'test-geo-key', userId: testUser.id, subscriptionId: testGeoSub!.id, createdAt: daysAgo(2) },
  ];

  const createdKeys: Array<{ name: string; raw: string }> = [];

  for (const def of keyDefs) {
    // Skip if a key with this name already exists for this subscription
    const existing = await prisma.apiKey.findFirst({
      where: { name: def.name, subscriptionId: def.subscriptionId, deletedAt: null },
    });
    if (existing) {
      createdKeys.push({ name: def.name, raw: '(already exists — raw key not recoverable)' });
      continue;
    }

    const { raw, hash, prefix, lastFour } = generateKey();
    await prisma.apiKey.create({
      data: {
        name: def.name, userId: def.userId, subscriptionId: def.subscriptionId,
        keyHash: hash, keyPrefix: prefix, keyLastFour: lastFour,
        isActive: true, createdAt: def.createdAt,
      },
    });
    createdKeys.push({ name: def.name, raw });
  }

  console.log('  ✓  4 API keys');

  // ── 6. Request Logs + Quota Transactions (historical demo data) ───────────
  console.log('Creating request log history…');

  interface LogEntry {
    userId: string;
    subscriptionId: string;
    apiId: string;
    endpoint: string;
    status: 'SUCCESS' | 'FAILED' | 'QUOTA_EXCEEDED' | 'UNAUTHORIZED';
    statusCode: number;
    quotaConsumed: number;
    responseTimeMs: number;
    createdAt: Date;
    errorMessage?: string;
  }

  const logs: LogEntry[] = [
    // demo user — Weather API (200 calls: 195 success, 5 failed)
    ...Array.from({ length: 15 }, (_, i) => ({
      userId: demoUser.id, subscriptionId: demoWeatherSub!.id, apiId: weatherApi.id,
      endpoint: '/v1/weather/current', status: 'SUCCESS' as const, statusCode: 200,
      quotaConsumed: 1, responseTimeMs: 80 + Math.floor(Math.random() * 120),
      createdAt: hoursAgo(i * 1.5),
    })),
    {
      userId: demoUser.id, subscriptionId: demoWeatherSub!.id, apiId: weatherApi.id,
      endpoint: '/v1/weather/current', status: 'FAILED', statusCode: 500,
      quotaConsumed: 1, responseTimeMs: 3200, errorMessage: 'Upstream provider timeout',
      createdAt: hoursAgo(25),
    },
    {
      userId: demoUser.id, subscriptionId: demoWeatherSub!.id, apiId: weatherApi.id,
      endpoint: '/v1/weather/current', status: 'FAILED', statusCode: 422,
      quotaConsumed: 1, responseTimeMs: 45, errorMessage: 'Invalid city parameter',
      createdAt: hoursAgo(48),
    },

    // demo user — Text Sentiment API (50 calls)
    ...Array.from({ length: 10 }, (_, i) => ({
      userId: demoUser.id, subscriptionId: demoSentimentSub!.id, apiId: sentimentApi.id,
      endpoint: '/v1/ai/sentiment', status: 'SUCCESS' as const, statusCode: 200,
      quotaConsumed: 1, responseTimeMs: 40 + Math.floor(Math.random() * 60),
      createdAt: hoursAgo(i * 3),
    })),

    // test user — Stock Quotes (50 calls)
    ...Array.from({ length: 8 }, (_, i) => ({
      userId: testUser.id, subscriptionId: testStocksSub!.id, apiId: stocksApi.id,
      endpoint: '/v1/stocks/quote', status: 'SUCCESS' as const, statusCode: 200,
      quotaConsumed: 1, responseTimeMs: 110 + Math.floor(Math.random() * 90),
      createdAt: hoursAgo(i * 2),
    })),
    {
      userId: testUser.id, subscriptionId: testStocksSub!.id, apiId: stocksApi.id,
      endpoint: '/v1/stocks/quote', status: 'UNAUTHORIZED', statusCode: 401,
      quotaConsumed: 0, responseTimeMs: 12, errorMessage: 'Invalid or inactive API key',
      createdAt: hoursAgo(30),
    },

    // test user — IP Geolocation (10 calls)
    ...Array.from({ length: 5 }, (_, i) => ({
      userId: testUser.id, subscriptionId: testGeoSub!.id, apiId: geoApi.id,
      endpoint: '/v1/geo/ip', status: 'SUCCESS' as const, statusCode: 200,
      quotaConsumed: 1, responseTimeMs: 30 + Math.floor(Math.random() * 40),
      createdAt: hoursAgo(i * 6),
    })),
  ];

  // Insert logs and matching quota transactions
  for (const log of logs) {
    const { userId, subscriptionId, apiId, endpoint, status, statusCode, quotaConsumed, responseTimeMs, createdAt, errorMessage } = log;
    const created = await prisma.requestLog.create({
      data: {
        userId, subscriptionId, apiId,
        endpoint, method: 'POST', statusCode, status,
        quotaConsumed, responseTimeMs, createdAt,
        ...(errorMessage ? { errorMessage } : {}),
      },
      select: { id: true },
    });

    if (quotaConsumed > 0) {
      // Find current remaining quota for this subscription
      const sub = await prisma.subscription.findUnique({
        where: { id: subscriptionId },
        select: { remainingQuota: true },
      });
      await prisma.quotaTransaction.create({
        data: {
          subscriptionId, type: 'DEBIT', amount: -quotaConsumed,
          balanceAfter: (sub?.remainingQuota ?? 0),
          requestId: created.id, createdAt,
        },
      });
    }
  }
  console.log(`  ✓  ${logs.length} request logs`);

  // ── 7. Activity Feed entries ──────────────────────────────────────────────
  await prisma.activityFeed.createMany({
    data: [
      { userId: demoUser.id, type: 'SUBSCRIPTION_CREATED', title: 'Subscribed to Weather Current', description: '1000 API calls available. Valid indefinitely.', createdAt: daysAgo(14) },
      { userId: demoUser.id, type: 'API_KEY_CREATED', title: 'New API key created', description: 'demo-weather-key generated', createdAt: daysAgo(14) },
      { userId: demoUser.id, type: 'SUBSCRIPTION_CREATED', title: 'Subscribed to Text Sentiment', description: '2000 API calls available. Valid indefinitely.', createdAt: daysAgo(7) },
      { userId: testUser.id, type: 'SUBSCRIPTION_CREATED', title: 'Subscribed to Stock Quotes', description: '500 API calls available. Valid indefinitely.', createdAt: daysAgo(5) },
      { userId: testUser.id, type: 'SUBSCRIPTION_CREATED', title: 'Subscribed to IP Geolocation', description: '1000 API calls available. Valid indefinitely.', createdAt: daysAgo(2) },
    ],
    skipDuplicates: true,
  });
  console.log('  ✓  5 activity feed entries');

  // ── 8. Mock payments ─────────────────────────────────────────────────────
  const existingPayments = await prisma.payment.count();
  if (existingPayments === 0) {
    await prisma.payment.createMany({
      data: [
        { subscriptionId: demoWeatherSub!.id, userId: demoUser.id, amount: 9.99, currency: 'USD', status: 'COMPLETED', paymentMethod: 'CREDIT_CARD', orderNumber: `SUB-${Date.now()}-DEMO1`, transactionId: `txn_demo1`, completedAt: daysAgo(14), createdAt: daysAgo(14), updatedAt: daysAgo(14) },
        { subscriptionId: demoSentimentSub!.id, userId: demoUser.id, amount: 14.99, currency: 'USD', status: 'COMPLETED', paymentMethod: 'CREDIT_CARD', orderNumber: `SUB-${Date.now() + 1}-DEMO2`, transactionId: `txn_demo2`, completedAt: daysAgo(7), createdAt: daysAgo(7), updatedAt: daysAgo(7) },
        { subscriptionId: testStocksSub!.id, userId: testUser.id, amount: 19.99, currency: 'USD', status: 'COMPLETED', paymentMethod: 'PAYPAL', orderNumber: `SUB-${Date.now() + 2}-TEST1`, transactionId: `txn_test1`, completedAt: daysAgo(5), createdAt: daysAgo(5), updatedAt: daysAgo(5) },
        { subscriptionId: testGeoSub!.id, userId: testUser.id, amount: 4.99, currency: 'USD', status: 'COMPLETED', paymentMethod: 'CREDIT_CARD', orderNumber: `SUB-${Date.now() + 3}-TEST2`, transactionId: `txn_test2`, completedAt: daysAgo(2), createdAt: daysAgo(2), updatedAt: daysAgo(2) },
      ],
    });
    console.log('  ✓  4 mock payments');
  }

  // ── Summary ───────────────────────────────────────────────────────────────
  console.log('\n──────────────────────────────────────────────────────────');
  console.log('  ✅  Seed complete!');
  console.log('──────────────────────────────────────────────────────────');
  console.log('  Admin:  admin@apimaster.com  /  Admin@123');
  console.log('  Demo:   demo@apimaster.com   /  Demo@123');
  console.log('  Test:   test@apimaster.com   /  Test@123');
  console.log('──────────────────────────────────────────────────────────');
  console.log('  API Keys (save these — raw keys cannot be recovered):');
  for (const k of createdKeys) {
    console.log(`    ${k.name.padEnd(22)}  ${k.raw}`);
  }
  console.log('──────────────────────────────────────────────────────────\n');
}

main()
  .catch((e) => {
    console.error('Seed failed:', e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
