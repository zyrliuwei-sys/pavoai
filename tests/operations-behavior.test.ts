import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';
import { count, eq } from 'drizzle-orm';

import { createBehaviorQueue } from '../src/lib/behavior-queue';
import {
  behaviorBatchSchema,
  behaviorKinds,
  behaviorStages,
  type BehaviorEvent,
} from '../src/lib/operations';

const directory = await mkdtemp(join(tmpdir(), 'pavo-behavior-test-'));
Object.assign(process.env, {
  DATABASE_PROVIDER: 'sqlite',
  DATABASE_URL: `file:${directory}/test.db`,
  AUTH_SECRET: 'isolated-behavior-test-secret',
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
after(() => rm(directory, { recursive: true, force: true }));

const { db } = await import('../src/core/db');
const {
  opsAction,
  opsCheckout,
  opsControl,
  opsEvent,
  opsVisitor,
  order,
  user,
  aiTask,
} = await import('../src/config/db/schema');
const behavior = await import('../src/modules/operations/behavior');
const ops = await import('../src/modules/operations/service');

await db()
  .insert(user)
  .values([
    {
      id: 'buyer',
      name: 'Buyer',
      email: 'buyer@example.test',
      createdAt: new Date('2026-12-13T07:59:55Z'),
    },
    { id: 'owner', name: 'Owner', email: 'owner@example.test' },
  ]);
const now = new Date('2026-12-13T08:00:00Z');
const visitorId = randomUUID();
const otherId = randomUUID();
const staffId = randomUUID();
await db()
  .insert(opsVisitor)
  .values(
    [visitorId, otherId, staffId].map((id) => ({
      id,
      userId: id === visitorId ? 'buyer' : null,
      source: id === visitorId ? 'chatgpt.com' : 'direct',
      country: 'US',
      landingPath: '/',
      excluded: id === staffId,
      createdAt: now,
      lastSeenAt: now,
    }))
  );
const event = (
  kind: BehaviorEvent['kind'],
  age = 0,
  extra: Partial<BehaviorEvent> = {}
): BehaviorEvent => ({ id: randomUUID(), kind, path: '/', age, ...extra });
const total = async (id: string) =>
  Number(
    (
      await db()
        .select({ n: count() })
        .from(opsAction)
        .where(eq(opsAction.visitorId, id))
    )[0].n
  );

test('nothing is stored while tracking is off, for staff or for unknown visitors', async () => {
  await behavior.recordBehavior(visitorId, [event('page_view')], now);
  assert.equal(await total(visitorId), 0);
  await ops.configure({ enabled: true, hourly: false }, 'owner');
  assert.equal((await db().select().from(opsControl))[0].enabled, true);
  await behavior.recordBehavior(staffId, [event('page_view')], now);
  await behavior.recordBehavior(randomUUID(), [event('page_view')], now);
  assert.equal(
    Number((await db().select({ n: count() }).from(opsAction))[0].n),
    0
  );
});

test('a full batch keeps order, ignores retries and feeds the funnel once', async () => {
  const batch = [
    event('page_view', 9000),
    event('section_viewed', 8000, { detail: { section: 'pricing' } }),
    event('generate_clicked', 7000, { detail: { mode: 'video' } }),
    event('paywall_viewed', 6000),
    event('plan_selected', 5000, { detail: { plan: 'starter' } }),
    event('plan_selected', 4000, { detail: { plan: 'pro' } }),
    event('page_leave', 1000, { seconds: 42, scroll: 60 }),
    ...Array.from({ length: 13 }, () => event('link_clicked', 500)),
  ];
  await behavior.recordBehavior(visitorId, batch, now);
  await behavior.recordBehavior(visitorId, batch, now);
  assert.equal(await total(visitorId), 20);
  const funnel = await db()
    .select({ kind: opsEvent.kind })
    .from(opsEvent)
    .where(eq(opsEvent.visitorId, visitorId));
  assert.deepEqual(funnel.map((row: { kind: string }) => row.kind).sort(), [
    'generate_clicked',
    'page_view',
    'paywall_viewed',
    'plan_selected',
  ]);
  const timeline = await behavior.visitorTimeline(visitorId);
  const kinds = timeline!.entries.map((entry) => entry.kind);
  assert.ok(
    kinds.indexOf('generate_clicked') < kinds.indexOf('paywall_viewed')
  );
  assert.equal(timeline!.visitor.stage, 'plan_selected');
  assert.equal(timeline!.visitor.activeSeconds, 42);
});

test('a visitor cannot write more than the daily limit', async () => {
  const id = randomUUID();
  await db().insert(opsVisitor).values({ id, createdAt: now, lastSeenAt: now });
  for (let i = 0; i < 51; i++)
    await behavior.recordBehavior(
      id,
      Array.from({ length: 20 }, () => event('link_clicked')),
      now
    );
  assert.equal(await total(id), 1000);
  await db().delete(opsAction).where(eq(opsAction.visitorId, id));
  await db().delete(opsVisitor).where(eq(opsVisitor.id, id));
});

test('paid comes only from an order, never from the browser', async () => {
  assert.ok(!(behaviorKinds as readonly string[]).includes('order_paid'));
  await db().insert(order).values({
    id: 'o1',
    orderNo: 'NO1',
    userId: 'buyer',
    status: 'created',
    amount: 990,
    currency: 'usd',
    productId: 'starter',
    paymentProvider: 'paypal',
    checkoutInfo: '{}',
    createdAt: now,
  });
  await db()
    .insert(opsCheckout)
    .values({ id: 'NO1', visitorId, createdAt: now });
  assert.equal(
    (await behavior.visitorTimeline(visitorId))!.visitor.stage,
    'checkout'
  );
  await db()
    .update(order)
    .set({ status: 'paid', paidAt: new Date(now.getTime() + 60000) })
    .where(eq(order.id, 'o1'));
  const timeline = await behavior.visitorTimeline(visitorId);
  assert.equal(timeline!.visitor.stage, 'paid');
  assert.equal(timeline!.entries.at(-1)!.kind, 'order_paid');
});

test('list and totals filter by step and report the last page', async () => {
  await behavior.recordBehavior(
    otherId,
    [
      event('page_view', 5000),
      event('page_view', 2000, { path: '/zh/about' }),
      event('page_leave', 1000, { path: '/zh/about', seconds: 4, scroll: 80 }),
    ],
    now
  );
  for (const stage of behaviorStages) {
    const { items } = await behavior.listVisitors(
      { days: 7, page: 1, pageSize: 20, stage },
      new Date(now.getTime() + 1000)
    );
    assert.ok(items.every((row) => row.id !== staffId));
    if (stage === 'paid')
      assert.deepEqual(
        items.map((row) => row.id),
        [visitorId]
      );
  }
  const found = await behavior.listVisitors(
    { days: 7, page: 1, pageSize: 20, search: 'direct' },
    new Date(now.getTime() + 1000)
  );
  assert.equal(found.total, 1);
  assert.equal(found.items[0].lastPath, '/zh/about');
  const summary = await behavior.behaviorSummary(7, now);
  assert.equal(summary.visitors, 2);
  const about = summary.exits.find((row) => row.path === '/zh/about');
  assert.deepEqual(about, {
    path: '/zh/about',
    exits: 1,
    visitors: 1,
    seconds: 4,
    scroll: 80,
  });
  assert.equal(summary.exits.find((row) => row.path === '/')!.exits, 1);
  assert.deepEqual(summary.sections, [{ section: 'pricing', visitors: 1 }]);
});

test('old actions are pruned', async () => {
  await behavior.pruneBehavior(new Date(now.getTime() + 91 * 86400000));
  assert.equal(await total(visitorId), 0);
});

test('prompts, emails and unknown fields are rejected', () => {
  const ok = { events: [event('generate_clicked')] };
  assert.ok(behaviorBatchSchema.safeParse(ok).success);
  for (const detail of [
    { mode: 'a lighthouse on a rainy coast' },
    { reason: 'someone@example.test' },
    { prompt: 'x' },
  ])
    assert.equal(
      behaviorBatchSchema.safeParse({
        events: [{ ...event('generate_clicked'), detail }],
      }).success,
      false
    );
});

test('the queue waits for a visitor, then sends in order without query strings', async () => {
  const sent: BehaviorEvent[][] = [];
  let clock = 0;
  const queue = createBehaviorQueue({
    send: async (events) => void sent.push(events),
    now: () => clock,
    id: randomUUID,
  });
  queue.push({ kind: 'page_view', path: '/?prompt=secret' });
  clock = 3000;
  queue.push({ kind: 'generate_clicked', path: '/' });
  queue.flush();
  assert.equal(sent.length, 0);
  queue.setState('ready');
  assert.deepEqual(
    sent[0].map(({ kind, path, age }) => ({ kind, path, age })),
    [
      { kind: 'page_view', path: '/', age: 3000 },
      { kind: 'generate_clicked', path: '/', age: 0 },
    ]
  );
  queue.setState('off');
  queue.push({ kind: 'page_view', path: '/' });
  assert.equal(queue.size(), 0);
});

test('sample actions and displayed prices survive the queue without allowing fake payments', async () => {
  const events = [
    event('paywall_viewed', 80, {
      detail: {
        model: 'seedance-2-0',
        quality: '720p',
        duration: '10',
        fast: 'no',
        amount: '1990',
        currency: 'usd',
        plan: 'plus-lifetime',
      },
    }),
    event('paywall_sample_switched', 50, {
      detail: { sample: '2', method: 'arrow' },
    }),
    event('paywall_sample_played', 20, { detail: { sample: '2' } }),
  ];
  const parsed = behaviorBatchSchema.parse({ events });
  await behavior.recordBehavior(otherId, parsed.events, now);
  const entries = (await behavior.visitorTimeline(otherId))!.entries;
  assert.equal(
    entries.find((e) => e.kind === 'paywall_viewed')?.detail.amount,
    '1990'
  );
  assert.equal(
    entries.find((e) => e.kind === 'paywall_sample_switched')?.detail.method,
    'arrow'
  );
  assert.equal(
    entries.find((e) => e.kind === 'paywall_sample_played')?.detail.sample,
    '2'
  );
  for (const kind of ['payment_issue', 'payment_approved']) {
    assert.equal(
      behaviorBatchSchema.safeParse({ events: [{ ...events[0], kind }] })
        .success,
      false
    );
  }
  assert.equal(
    behaviorBatchSchema.safeParse({
      events: [{ ...events[1], detail: { sample: '4' } }],
    }).success,
    false
  );
});

test('guest payment issues only appear on the matching order timeline', async () => {
  const { recordOrderDiagnostic } =
    await import('../src/server/payment/diagnostics');
  await db().insert(order).values({
    id: 'o2',
    orderNo: 'NO2',
    userId: 'buyer',
    status: 'created',
    amount: 990,
    currency: 'usd',
    productId: 'starter',
    paymentProvider: 'stripe',
    paymentSessionId: 'cs_other',
    checkoutInfo: '{}',
    createdAt: now,
  });
  await db()
    .insert(opsCheckout)
    .values({ id: 'NO2', visitorId: otherId, createdAt: now });
  await recordOrderDiagnostic(
    { provider: 'paypal', sessionId: 'cs_other' },
    'webhook',
    'declined'
  );
  await recordOrderDiagnostic(
    { orderNo: 'NO2' },
    'callback',
    'callback_failed'
  );
  const guest = (await behavior.visitorTimeline(otherId))!.entries;
  assert.deepEqual(
    guest.filter((e) => e.kind === 'payment_issue').map((e) => e.detail.reason),
    ['callback_failed']
  );
  assert.equal(
    (await behavior.visitorTimeline(visitorId))!.entries.some(
      (e) => e.kind === 'payment_issue'
    ),
    false
  );
});

test('every step and action has a label in both languages', async () => {
  for (const locale of ['en', 'zh']) {
    const messages = JSON.parse(
      await readFile(`messages/${locale}.json`, 'utf8')
    );
    for (const kind of behaviorKinds)
      assert.ok(messages[`admin.behavior.kind_${kind}`], kind);
    for (const stage of behaviorStages)
      assert.ok(messages[`admin.behavior.stage_${stage}`], stage);
  }
});
