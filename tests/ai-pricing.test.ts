import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';
import { eq } from 'drizzle-orm';

import {
  AI_CREDITS_PER_USD,
  AI_PRICE_MULTIPLIER,
  budgetVideoOption,
  CHINA_VIDEO_MODELS,
  defaultVideoOffer,
  EVO_MODELS,
  evoAspect,
  evoCostCredits,
  evoDuration,
  evoDurationOptions,
  fallbackVideoClips,
  generationCredits,
  purchasedCredits,
} from '../src/config/ai-pricing';
import {
  advertisedVideos,
  CREDIT_PACK_TIERS,
  pricingCatalog,
} from '../src/config/pricing';
import { evoCreateTask } from '../src/core/ai/evolink';

// Isolated SQLite DB: never load the application DB before setting test env.
const directory = await mkdtemp(join(tmpdir(), 'pavo-ai-pricing-test-'));
Object.assign(process.env, {
  DATABASE_PROVIDER: 'sqlite',
  DATABASE_URL: `file:${directory}/test.db`,
  AUTH_SECRET: 'isolated-pricing-test-secret-not-a-real-credential',
  NODE_ENV: 'test',
  VITE_APP_URL: 'http://localhost:3000',
});
execFileSync(
  process.execPath,
  [
    'node_modules/drizzle-kit/bin.cjs',
    'push',
    '--dialect=sqlite',
    '--schema=./src/config/db/schema.sqlite.ts',
    `--url=${process.env.DATABASE_URL}`,
    '--force',
  ],
  { stdio: 'pipe', env: process.env }
);
const { db } = await import('../src/core/db');
const { aiTask, credit, user } = await import('../src/config/db/schema');
const { createTask, updateTask, AITaskStatus } =
  await import('../src/modules/ai-tasks/service');
const { getBalance } = await import('../src/modules/credits/service');
after(async () => rm(directory, { recursive: true, force: true }));

test('every model charges 8× the verified base fee for one image or its default clip', () => {
  const rates: [string, string, number][] = [
    ['nano-banana-2', '1K', 504],
    ['nano-banana-2', '2K', 752],
    ['nano-banana-2', '4K', 1128],
    ['seedream-4', '1K', 180],
    ['seedream-4', '2K', 180],
    ['seedream-4', '4K', 180],
    ['wan-2-7', '720p', 5120],
    ['wan-2-7', '1080p', 7680],
    ['seedance-2-0', '720p', 12736],
    ['seedance-2-0', '1080p', 31808],
    ['grok-imagine-video-1-5-lite', '480p', 896],
    ['grok-imagine-video-1-5-lite', '720p', 1344],
    ['grok-imagine-video-1-5-lite', '1080p', 6272],
    ['minimax-h3-max-turbo', '480p', 1520],
    ['minimax-h3-max-turbo', '768p', 2432],
    ['veo-3-1-lite', '720p', 1824],
  ];
  for (const [id, quality, expected] of rates) {
    assert.equal(evoCostCredits(EVO_MODELS[id], quality), expected);
  }
  assert.equal(evoCostCredits(EVO_MODELS['seedance-2-0'], '720p', true), 10304);
});

test('unsupported quality and unsupported Fast resolution cannot undercharge', () => {
  const model = EVO_MODELS['seedance-2-0'];
  assert.equal(evoCostCredits(model, '1080p', true), 31808);
  assert.equal(evoCostCredits(model, 'untrusted'), 12736);
  assert.equal(evoCostCredits(model, 'untrusted', true), 10304);
  assert.equal(evoCostCredits(EVO_MODELS['nano-banana-2'], '1k'), 504);
  assert.equal(evoCostCredits(EVO_MODELS['nano-banana-2'], '4k'), 1128);
  assert.equal(generationCredits(22_501), 181);
  for (const invalid of [0, -1, NaN, Infinity, 0.1]) {
    assert.throws(() => generationCredits(invalid), /Invalid upstream/);
  }
});

test('8, 10 and 15 seconds are offered at the provider per-second rate; older lengths stay payable', () => {
  for (const [id, rate720, rate1080] of [
    ['seedance-2-0', 1592, 3976],
    ['wan-2-7', 640, 960],
  ] as const) {
    const model = EVO_MODELS[id];
    assert.deepEqual(evoDurationOptions(model), [8, 10, 15]);
    assert.equal(evoDuration(model), 8);
    // A checkout started before the change keeps its quoted length.
    assert.equal(evoDuration(model, 5), 5);
    assert.equal(evoCostCredits(model, '720p', false, 5), rate720 * 5);
    for (const duration of evoDurationOptions(model)) {
      assert.equal(evoDuration(model, duration), duration);
      assert.equal(
        evoCostCredits(model, '720p', false, duration),
        rate720 * duration
      );
      assert.equal(
        evoCostCredits(model, '1080p', true, duration),
        rate1080 * duration
      );
      if (id === 'seedance-2-0')
        assert.equal(
          evoCostCredits(model, '720p', true, duration),
          1288 * duration
        );
    }
    for (const invalid of [
      null,
      1,
      2,
      3,
      4,
      16,
      5.5,
      '10',
      false,
      {},
      NaN,
      Infinity,
    ]) {
      assert.throws(
        () => evoDuration(model, invalid),
        /duration must be one of/
      );
      assert.throws(
        () => evoCostCredits(model, '720p', false, invalid as number),
        /duration must be one of/
      );
    }
  }
  assert.deepEqual(evoDurationOptions(EVO_MODELS['seedream-4']), []);
  assert.equal(evoDuration(EVO_MODELS['seedream-4'], 15), undefined);
  assert.equal(evoCostCredits(EVO_MODELS['seedream-4'], '2K', false, 15), 180);
});

test('models with their own limits reject or replace what they do not support', () => {
  const veo = EVO_MODELS['veo-3-1-lite'];
  const minimax = EVO_MODELS['minimax-h3-max-turbo'];
  assert.deepEqual(evoDurationOptions(veo), [8]);
  assert.equal(evoDuration(veo), 8);
  assert.equal(evoCostCredits(veo, '720p', false, 8), 1824);
  for (const invalid of [4, 5, 7, 10, 15, '8', null, NaN])
    assert.throws(() => evoDuration(veo, invalid), /must be one of: 8 seconds/);
  // An unknown resolution is charged and requested at the model's default.
  assert.equal(evoCostCredits(minimax, '1080p'), 2432);
  assert.equal(evoAspect(veo, '1:1'), '16:9');
  assert.equal(evoAspect(veo, '9:16'), '9:16');
  assert.equal(evoAspect(minimax, '1:1'), '1:1');
  assert.equal(evoAspect(minimax, 'untrusted'), '16:9');
  // No Fast route exists, so the flag must not change the price.
  for (const id of [
    'grok-imagine-video-1-5-lite',
    'minimax-h3-max-turbo',
    'veo-3-1-lite',
  ])
    for (const quality of EVO_MODELS[id].qualities)
      assert.equal(
        evoCostCredits(EVO_MODELS[id], quality, true),
        evoCostCredits(EVO_MODELS[id], quality)
      );
});

test('the new models send only parameters their provider accepts', async () => {
  const originalFetch = globalThis.fetch;
  const requests: Record<string, unknown>[] = [];
  globalThis.fetch = async (_url, init) => {
    requests.push(JSON.parse(String(init?.body)));
    return Response.json({ id: 'test-upstream-task' });
  };
  try {
    for (const id of [
      'grok-imagine-video-1-5-lite',
      'minimax-h3-max-turbo',
      'veo-3-1-lite',
    ])
      await evoCreateTask(
        { baseUrl: 'https://example.test/v1', apiKey: 'test-token' },
        {
          model: EVO_MODELS[id],
          prompt: 'A landscape',
          aspect: '1:1',
          quality: '1080p',
          fast: true,
        }
      );
    const prompt = 'A landscape';
    assert.deepEqual(requests, [
      {
        model: 'grok-imagine-video-1.5-lite',
        prompt,
        aspect_ratio: '1:1',
        quality: '1080p',
        duration: 8,
      },
      {
        model: 'minimax-h3-max-turbo-text-to-video',
        prompt,
        aspect_ratio: '1:1',
        quality: '768p',
        duration: 8,
      },
      {
        model: 'veo-3.1-lite-generate-preview',
        prompt,
        aspect_ratio: '16:9',
        quality: '720p',
        duration: 8,
        generate_audio: false,
        n: 1,
      },
    ]);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('plans grant 1,000 credits per dollar; larger one-time packs add bonus credits', () => {
  const packages = Object.values(pricingCatalog).filter((p) => !p.kind);
  assert.equal(packages.length, 10);
  for (const product of packages) {
    assert.equal(product.currency, 'usd');
    assert.ok(Number.isSafeInteger(product.credits));
    if (product.plan)
      assert.equal(product.credits, purchasedCredits(product.priceInCents));
  }
  for (const tier of ['starter', 'pro', 'enterprise'])
    assert.ok(
      pricingCatalog[`${tier}_yearly`].priceInCents / 12 <=
        pricingCatalog[`${tier}_monthly`].priceInCents
    );
  const packs = CREDIT_PACK_TIERS.map(
    (tier) => pricingCatalog[`${tier}_lifetime`]
  );
  assert.deepEqual(
    packs.map((p) => [p.priceInCents, p.credits]),
    [
      [990, 13000],
      [1990, 38500],
      [2990, 64000],
      [7990, 192000],
    ]
  );
  for (const [i, pack] of packs.entries()) {
    // Spending every credit must leave at least 69% after the upstream cost.
    const upstreamUsd = pack.credits / AI_CREDITS_PER_USD / AI_PRICE_MULTIPLIER;
    assert.ok(upstreamUsd <= (pack.priceInCents / 100) * 0.31);
    if (i)
      assert.ok(
        pack.priceInCents / pack.credits <
          packs[i - 1].priceInCents / packs[i - 1].credits
      );
  }
  // The largest pack must fund the most expensive single clip.
  assert.ok(
    evoCostCredits(EVO_MODELS['seedance-2-0'], '1080p', false, 15) <=
      packs[3].credits
  );
  assert.equal(purchasedCredits(499), 4990);
  for (const invalid of [-1, NaN, Infinity, 1.5]) {
    assert.throws(() => purchasedCredits(invalid), /Invalid purchase/);
  }
});

test('upstream requests match the quoted route, quality and selected duration; omitted duration uses the default', async () => {
  const originalFetch = globalThis.fetch;
  const requests: Record<string, unknown>[] = [];
  globalThis.fetch = async (_url, init) => {
    requests.push(JSON.parse(String(init?.body)));
    return Response.json({ id: 'test-upstream-task' });
  };
  try {
    for (const [id, quality, fast] of [
      ['seedance-2-0', '720p', true],
      ['seedance-2-0', '1080p', true],
      ['wan-2-7', '720p', true],
      ['seedream-4', '4k', true],
    ] as const) {
      await evoCreateTask(
        { baseUrl: 'https://example.test/v1', apiKey: 'test-token' },
        {
          model: EVO_MODELS[id],
          prompt: 'A landscape',
          aspect: '16:9',
          quality,
          fast,
        }
      );
    }
    assert.equal(requests[0].model, 'seedance-2.0-fast-text-to-video');
    assert.equal(requests[1].model, 'seedance-2.0-text-to-video');
    assert.equal(requests[1].quality, '1080p');
    assert.equal(requests[2].model, 'wan2.7-text-to-video');
    for (const request of requests.slice(0, 3))
      assert.equal(request.duration, 8);
    assert.equal(requests[3].n, 1);
    assert.equal(requests[3].quality, '4K');
    assert.equal(requests[3].prompt_priority, 'fast');
    assert.equal('duration' in requests[3], false);
    for (const [id, fast, duration] of [
      ['seedance-2-0', false, 5],
      ['seedance-2-0', true, 15],
      ['wan-2-7', false, 5],
      ['wan-2-7', true, 15],
    ] as const) {
      await evoCreateTask(
        { baseUrl: 'https://example.test/v1', apiKey: 'test-token' },
        {
          model: EVO_MODELS[id],
          prompt: 'A landscape',
          aspect: '9:16',
          quality: '720p',
          fast,
          duration,
        }
      );
      assert.equal(requests.at(-1)!.duration, duration);
    }
    const calls = requests.length;
    await assert.rejects(
      evoCreateTask(
        { baseUrl: 'https://example.test/v1', apiKey: 'test-token' },
        {
          model: EVO_MODELS['wan-2-7'],
          prompt: 'A landscape',
          aspect: '9:16',
          quality: '720p',
          fast: false,
          duration: 180,
        }
      ),
      /duration must/
    );
    assert.equal(requests.length, calls);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('concurrent generations cannot spend the same package balance twice; a failure refunds once', async () => {
  const userId = 'pricing-buyer';
  const budget = pricingCatalog.starter_monthly.credits;
  const model = EVO_MODELS['seedance-2-0'];
  const duration = 10;
  const charge = evoCostCredits(model, '720p', false, duration);
  assert.equal(charge, 15920);
  await db()
    .insert(user)
    .values({ id: userId, name: 'Buyer', email: 'pricing@example.test' });
  await db().insert(credit).values({
    id: 'pricing-grant',
    userId,
    transactionNo: 'pricing-grant',
    transactionType: 'grant',
    transactionScene: 'payment',
    credits: budget,
    remainingCredits: budget,
    status: 'active',
  });
  const results = await Promise.allSettled(
    Array.from({ length: 3 }, () =>
      createTask({
        userId,
        mediaType: 'video',
        provider: 'evolink',
        model: model.model,
        prompt: 'A landscape',
        costCredits: charge,
        options: { duration },
      })
    )
  );
  assert.equal(results.filter((r) => r.status === 'fulfilled').length, 1);
  assert.equal(await getBalance(userId), budget - charge);
  const tasks = await db()
    .select()
    .from(aiTask)
    .where(eq(aiTask.userId, userId));
  assert.equal(tasks.length, 1);
  assert.equal(tasks[0].costCredits, charge);
  assert.equal(JSON.parse(tasks[0].options!).duration, duration);
  await Promise.all([
    updateTask({ taskId: tasks[0].id, status: AITaskStatus.FAILED }),
    updateTask({ taskId: tasks[0].id, status: AITaskStatus.FAILED }),
  ]);
  assert.equal(await getBalance(userId), budget);
});

test('advertised video counts use the default model, shortest clip at 720p', () => {
  const offer = defaultVideoOffer();
  assert.deepEqual(offer, {
    label: 'Seedance 2.0',
    quality: '720p',
    duration: 8,
    credits: 12736,
  });
  // The English hero line says "video", so the smallest pack must fund one.
  const packs = CREDIT_PACK_TIERS.map(
    (tier) => pricingCatalog[`${tier}_lifetime`]
  );
  assert.deepEqual(
    packs.map((pack) => advertisedVideos(pack)),
    [1, 3, 5, 15]
  );
  for (const product of Object.values(pricingCatalog).filter((p) => !p.kind))
    assert.ok(advertisedVideos(product) * offer.credits <= product.credits);
});

test('the paywall suggests the budget model only when it is cheaper', () => {
  const clip = (modelId: string, quality: string, duration = 8) =>
    budgetVideoOption({ modelId, quality, fast: false, duration });
  const offer = clip('seedance-2-0', '720p')!;
  assert.equal(offer.credits, 1_344);
  assert.equal(
    Math.floor(pricingCatalog.starter_lifetime.credits / offer.credits),
    9
  );
  assert.equal(clip('seedance-2-0', '1080p', 15)!.quality, '1080p');
  assert.equal(clip('seedance-2-0', '1080p', 15)!.duration, 15);
  assert.equal(clip('minimax-h3-max-turbo', '768p')!.quality, '720p');
  assert.equal(clip('grok-imagine-video-1-5-lite', '720p'), null);
});

test('visitors in China are offered only low-cost models and honest clip counts', () => {
  const packs = CREDIT_PACK_TIERS.map((t) => pricingCatalog[`${t}_lifetime`]);
  assert.deepEqual(
    packs.map((pack) => advertisedVideos(pack, CHINA_VIDEO_MODELS[0])),
    [9, 28, 47, 142]
  );
  const offered = CHINA_VIDEO_MODELS.map((id) => defaultVideoOffer(id).credits);
  assert.deepEqual(
    offered,
    [...offered].sort((a, b) => a - b)
  );
  for (const credits of offered)
    assert.ok(packs[0].credits / credits >= 5, 'too few clips in a small pack');
});

test('fallback models make the same clip and keep the cost near the charge', () => {
  const ids = (clip: Parameters<typeof fallbackVideoClips>[0]) =>
    fallbackVideoClips(
      clip,
      evoCostCredits(
        EVO_MODELS[clip.modelId],
        clip.quality,
        clip.fast,
        clip.duration
      ),
      [clip.modelId]
    ).map((option) => option.modelId);
  const clip = { quality: '720p', aspect: '16:9', duration: 8, fast: false };
  // Grok is the cheapest: slightly dearer ones, never Seedance.
  assert.deepEqual(ids({ ...clip, modelId: 'grok-imagine-video-1-5-lite' }), [
    'veo-3-1-lite',
    'minimax-h3-max-turbo',
  ]);
  // The closest model the charge covers comes first.
  assert.deepEqual(ids({ ...clip, modelId: 'seedance-2-0' }), [
    'wan-2-7',
    'minimax-h3-max-turbo',
    'veo-3-1-lite',
    'grok-imagine-video-1-5-lite',
  ]);
  // Same length and frame only.
  assert.ok(
    !ids({ ...clip, modelId: 'seedance-2-0', duration: 10 }).includes(
      'veo-3-1-lite'
    )
  );
  assert.deepEqual(ids({ ...clip, modelId: 'seedance-2-0', aspect: '21:9' }), [
    'wan-2-7',
    'minimax-h3-max-turbo',
  ]);
});
