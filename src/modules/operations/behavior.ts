import {
  and,
  count,
  countDistinct,
  desc,
  eq,
  gte,
  inArray,
  isNull,
  lt,
  ne,
  sql,
} from 'drizzle-orm';

import { db } from '@/core/db';
import {
  opsAction,
  opsCheckout,
  opsEvent,
  opsVisitor,
  order,
  user,
  userEvent,
} from '@/config/db/schema';
import {
  operationsEventSchema,
  type BehaviorEvent,
  type BehaviorStage,
  type BehaviorSummary,
  type VisitorRow,
  type VisitorTimeline,
} from '@/lib/operations';
import { operationsHash as hash } from '@/lib/operations-crypto';

import { getControl, insertOnce, recordBrowserEvent } from './service';

const DAY = 86400000;
export const BEHAVIOR_RETENTION_DAYS = 90;
const DAILY_LIMIT = 1000;
const TIMELINE_LIMIT = 1000;
const paid = ['paid', 'refunding', 'refunded'];

/** Append a batch of actions. Retried batches insert nothing twice. */
export async function recordBehavior(
  visitorId: string,
  events: BehaviorEvent[],
  now = new Date()
) {
  const [visitor] = await db()
    .select({ id: opsVisitor.id, excluded: opsVisitor.excluded })
    .from(opsVisitor)
    .where(eq(opsVisitor.id, visitorId));
  if (!visitor || visitor.excluded || !(await getControl()).enabled) return;
  const [today] = await db()
    .select({ total: count() })
    .from(opsAction)
    .where(
      and(
        eq(opsAction.visitorId, visitorId),
        gte(opsAction.createdAt, new Date(now.getTime() - DAY))
      )
    );
  if (Number(today.total) + events.length > DAILY_LIMIT) return;

  const rows = events.map((event) => ({
    id: hash(`${visitorId}:${event.id}`),
    visitorId,
    kind: event.kind,
    path: event.path.split(/[?#]/)[0],
    detail: JSON.stringify(event.detail ?? {}),
    activeSeconds: event.seconds ?? null,
    scrollPercent: event.scroll ?? null,
    createdAt: new Date(now.getTime() - event.age),
  }));
  // 8 columns a row, and D1 allows 100 bound parameters a statement.
  for (let i = 0; i < rows.length; i += 10)
    await insertOnce(db(), opsAction, rows.slice(i, i + 10));
  await db()
    .update(opsVisitor)
    .set({ lastSeenAt: now })
    .where(eq(opsVisitor.id, visitorId));

  // Keep feeding the existing hourly funnel and pricing experiments.
  for (const kind of new Set(events.map((event) => event.kind))) {
    const funnel = operationsEventSchema.safeParse(kind);
    if (funnel.success) await recordBrowserEvent(visitorId, funnel.data);
  }
  if (Math.random() < 0.01) await pruneBehavior(now);
}

export async function pruneBehavior(now = new Date()) {
  await db()
    .delete(opsAction)
    .where(
      lt(
        opsAction.createdAt,
        new Date(now.getTime() - BEHAVIOR_RETENTION_DAYS * DAY)
      )
    );
}

const reachedEvent = (kinds: string[]) =>
  sql`exists (select 1 from ${opsEvent} where ${opsEvent.visitorId} = ${opsVisitor.id} and ${inArray(opsEvent.kind, kinds)})`;

function reached(stage: BehaviorStage) {
  switch (stage) {
    case 'browsed':
      return undefined;
    case 'generate_clicked':
      return reachedEvent(['generate_clicked']);
    case 'generated':
      return sql`exists (select 1 from ${opsAction} where ${opsAction.visitorId} = ${opsVisitor.id} and ${opsAction.kind} = 'generation_completed')`;
    case 'price_seen':
      return reachedEvent(['pricing_viewed', 'paywall_viewed']);
    case 'plan_selected':
      return reachedEvent(['plan_selected']);
    case 'provider_selected':
      return reachedEvent(['provider_selected']);
    case 'checkout':
      return sql`exists (select 1 from ${opsCheckout} where ${opsCheckout.visitorId} = ${opsVisitor.id})`;
    case 'paid':
      return sql`exists (select 1 from ${opsCheckout} inner join ${order} on ${order.orderNo} = ${opsCheckout.id} where ${opsCheckout.visitorId} = ${opsVisitor.id} and ${inArray(order.status, paid)})`;
  }
}

async function describe(
  visitors: (typeof opsVisitor.$inferSelect)[]
): Promise<VisitorRow[]> {
  if (!visitors.length) return [];
  const ids = visitors.map((visitor) => visitor.id);
  const [events, totals, pages, checkouts] = await Promise.all([
    db()
      .selectDistinct({ visitorId: opsEvent.visitorId, kind: opsEvent.kind })
      .from(opsEvent)
      .where(inArray(opsEvent.visitorId, ids)),
    db()
      .select({
        visitorId: opsAction.visitorId,
        actions: count(),
        seconds: sql<number>`coalesce(sum(${opsAction.activeSeconds}), 0)`,
        generated: sql<number>`sum(case when ${opsAction.kind} = 'generation_completed' then 1 else 0 end)`,
      })
      .from(opsAction)
      .where(inArray(opsAction.visitorId, ids))
      .groupBy(opsAction.visitorId),
    db()
      .select({
        visitorId: opsAction.visitorId,
        path: opsAction.path,
        at: opsAction.createdAt,
      })
      .from(opsAction)
      .where(
        and(
          inArray(opsAction.visitorId, ids),
          eq(opsAction.kind, 'page_view'),
          isLastPage
        )
      ),
    db()
      .select({ visitorId: opsCheckout.visitorId, status: order.status })
      .from(opsCheckout)
      .innerJoin(order, eq(order.orderNo, opsCheckout.id))
      .where(inArray(opsCheckout.visitorId, ids)),
  ]);
  return visitors.map((visitor) => {
    const kinds = new Set(
      events
        .filter((row: any) => row.visitorId === visitor.id)
        .map((row: any) => row.kind)
    );
    const total = totals.find((row: any) => row.visitorId === visitor.id);
    const orders = checkouts.filter((row: any) => row.visitorId === visitor.id);
    const stage: BehaviorStage = orders.some((row: any) =>
      paid.includes(row.status)
    )
      ? 'paid'
      : orders.length
        ? 'checkout'
        : kinds.has('provider_selected')
          ? 'provider_selected'
          : kinds.has('plan_selected')
            ? 'plan_selected'
            : kinds.has('pricing_viewed') || kinds.has('paywall_viewed')
              ? 'price_seen'
              : Number(total?.generated ?? 0) > 0
                ? 'generated'
                : kinds.has('generate_clicked')
                  ? 'generate_clicked'
                  : 'browsed';
    return {
      id: visitor.id,
      userId: visitor.userId,
      source: visitor.source,
      country: visitor.country,
      landingPath: visitor.landingPath,
      lastPath:
        pages.find((row: any) => row.visitorId === visitor.id)?.path ?? '',
      stage,
      actions: Number(total?.actions ?? 0),
      activeSeconds: Number(total?.seconds ?? 0),
      createdAt: new Date(visitor.createdAt).toISOString(),
      lastSeenAt: new Date(visitor.lastSeenAt).toISOString(),
    };
  });
}

// No later page view by the same visitor: this is where they were last.
const isLastPage = sql`not exists (select 1 from ${opsAction} as later where later.visitor_id = ${opsAction.visitorId} and later.kind = 'page_view' and later.created_at > ${opsAction.createdAt})`;

export async function listVisitors(
  input: {
    days: number;
    page: number;
    pageSize: number;
    stage?: BehaviorStage;
    search?: string;
  },
  now = new Date()
) {
  const term = input.search?.trim();
  const where = and(
    gte(opsVisitor.lastSeenAt, new Date(now.getTime() - input.days * DAY)),
    eq(opsVisitor.excluded, false),
    input.stage ? reached(input.stage) : undefined,
    term
      ? sql`(${opsVisitor.id} = ${term} or ${opsVisitor.userId} = ${term} or ${opsVisitor.source} = ${term} or ${opsVisitor.country} = ${term.toUpperCase()} or ${opsVisitor.landingPath} = ${term})`
      : undefined
  );
  const [rows, [total]] = await Promise.all([
    db()
      .select()
      .from(opsVisitor)
      .where(where)
      .orderBy(desc(opsVisitor.lastSeenAt))
      .limit(input.pageSize)
      .offset((input.page - 1) * input.pageSize),
    db().select({ total: count() }).from(opsVisitor).where(where),
  ]);
  return { items: await describe(rows), total: Number(total.total) };
}

export async function behaviorSummary(
  days: number,
  now = new Date()
): Promise<Omit<BehaviorSummary, 'installed'>> {
  const window = and(
    gte(opsAction.createdAt, new Date(now.getTime() - days * DAY)),
    eq(opsVisitor.excluded, false)
  );
  const visitorsCount = countDistinct(opsAction.visitorId);
  const from = () =>
    db()
      .select({ visitors: visitorsCount })
      .from(opsAction)
      .innerJoin(opsVisitor, eq(opsVisitor.id, opsAction.visitorId));
  const [totals, exits, pages, kinds, sections] = await Promise.all([
    from().where(window),
    db()
      .select({ path: opsAction.path, exits: visitorsCount })
      .from(opsAction)
      .innerJoin(opsVisitor, eq(opsVisitor.id, opsAction.visitorId))
      .where(and(window, eq(opsAction.kind, 'page_view'), isLastPage))
      .groupBy(opsAction.path),
    db()
      .select({
        path: opsAction.path,
        visitors: visitorsCount,
        seconds: sql<number>`coalesce(sum(${opsAction.activeSeconds}), 0)`,
        scroll: sql<number | null>`avg(${opsAction.scrollPercent})`,
      })
      .from(opsAction)
      .innerJoin(opsVisitor, eq(opsVisitor.id, opsAction.visitorId))
      .where(window)
      .groupBy(opsAction.path),
    db()
      .select({
        kind: opsAction.kind,
        visitors: visitorsCount,
        events: count(),
      })
      .from(opsAction)
      .innerJoin(opsVisitor, eq(opsVisitor.id, opsAction.visitorId))
      .where(window)
      .groupBy(opsAction.kind),
    db()
      .select({ detail: opsAction.detail, visitors: visitorsCount })
      .from(opsAction)
      .innerJoin(opsVisitor, eq(opsVisitor.id, opsAction.visitorId))
      .where(and(window, eq(opsAction.kind, 'section_viewed')))
      .groupBy(opsAction.detail),
  ]);
  return {
    visitors: Number(totals[0]?.visitors ?? 0),
    exits: pages
      .map((row: any) => ({
        path: row.path,
        exits: Number(
          exits.find((exit: any) => exit.path === row.path)?.exits ?? 0
        ),
        visitors: Number(row.visitors),
        seconds: Math.round(Number(row.seconds) / Number(row.visitors)),
        scroll: row.scroll === null ? null : Math.round(Number(row.scroll)),
      }))
      .sort((a: any, b: any) => b.exits - a.exits || b.visitors - a.visitors)
      .slice(0, 20),
    kinds: kinds
      .map((row: any) => ({
        kind: row.kind,
        visitors: Number(row.visitors),
        events: Number(row.events),
      }))
      .sort((a: any, b: any) => b.visitors - a.visitors),
    sections: sections
      .map((row: any) => ({
        section: parseDetail(row.detail).section ?? '',
        visitors: Number(row.visitors),
      }))
      .filter((row: any) => row.section)
      .sort((a: any, b: any) => b.visitors - a.visitors),
  };
}

function parseDetail(value: string): Record<string, string> {
  try {
    return JSON.parse(value) as Record<string, string>;
  } catch {
    return {};
  }
}

/** One visitor, oldest first, with server-confirmed registration and orders. */
export async function visitorTimeline(
  id: string
): Promise<VisitorTimeline | null> {
  const [visitor] = await db()
    .select()
    .from(opsVisitor)
    .where(eq(opsVisitor.id, id));
  if (!visitor) return null;
  const [[described], actions, orders, accounts, diagnostics] =
    await Promise.all([
      describe([visitor]),
      db()
        .select()
        .from(opsAction)
        .where(eq(opsAction.visitorId, id))
        .orderBy(desc(opsAction.createdAt))
        .limit(TIMELINE_LIMIT + 1),
      db()
        .select({
          id: order.id,
          product: order.productId,
          provider: order.paymentProvider,
          status: order.status,
          createdAt: order.createdAt,
          paidAt: order.paidAt,
          refundedAt: order.refundedAt,
        })
        .from(opsCheckout)
        .innerJoin(order, eq(order.orderNo, opsCheckout.id))
        .where(
          and(
            eq(opsCheckout.visitorId, id),
            isNull(order.deletedAt),
            ne(order.status, 'deleted')
          )
        ),
      visitor.userId
        ? db()
            .select({ id: user.id, createdAt: user.createdAt })
            .from(user)
            .where(
              and(eq(user.id, visitor.userId), eq(user.isAnonymous, false))
            )
        : [],
      // Guest visitors have no userId on ops_visitor. Resolve by linked order
      // and below restrict to this visitor's order IDs (one account can span visits).
      db()
        .select({
          id: userEvent.id,
          kind: userEvent.kind,
          at: userEvent.createdAt,
          detail: userEvent.detail,
        })
        .from(userEvent)
        .where(
          and(
            eq(userEvent.source, 'server'),
            inArray(userEvent.kind, ['payment_issue', 'payment_approved']),
            inArray(
              userEvent.userId,
              db()
                .select({ userId: order.userId })
                .from(order)
                .innerJoin(opsCheckout, eq(order.orderNo, opsCheckout.id))
                .where(eq(opsCheckout.visitorId, id))
            )
          )
        )
        .orderBy(desc(userEvent.createdAt))
        .limit(TIMELINE_LIMIT),
    ]);
  const server = (
    entryId: string,
    kind: string,
    at: Date | null,
    detail: Record<string, string> = {}
  ) =>
    at
      ? [
          {
            id: entryId,
            at: new Date(at).toISOString(),
            kind,
            path: '',
            detail,
            seconds: null,
            scroll: null,
          },
        ]
      : [];
  const orderIds = new Set(orders.map((row: { id: string }) => row.id));
  const entries = [
    ...diagnostics.flatMap((row: any) => {
      const { orderId, ...detail } = parseDetail(row.detail ?? '{}');
      return orderIds.has(orderId)
        ? server(`diagnostic:${row.id}`, row.kind, row.at, detail)
        : [];
    }),
    ...actions.slice(0, TIMELINE_LIMIT).map((row: any) => ({
      id: row.id,
      at: new Date(row.createdAt).toISOString(),
      kind: row.kind,
      path: row.path,
      detail: parseDetail(row.detail),
      seconds: row.activeSeconds,
      scroll: row.scrollPercent,
    })),
    ...accounts.flatMap((row: any) =>
      server(`registered:${row.id}`, 'registered', row.createdAt)
    ),
    ...orders.flatMap((row: any) => {
      const detail = {
        plan: String(row.product ?? ''),
        provider: String(row.provider ?? ''),
      };
      return [
        ...server(`created:${row.id}`, 'order_created', row.createdAt, detail),
        ...server(`paid:${row.id}`, 'order_paid', row.paidAt, detail),
        ...server(
          `refunded:${row.id}`,
          'order_refunded',
          row.refundedAt,
          detail
        ),
      ];
    }),
  ].sort((a, b) => a.at.localeCompare(b.at));
  return {
    visitor: described,
    truncated: actions.length > TIMELINE_LIMIT,
    entries,
  };
}
