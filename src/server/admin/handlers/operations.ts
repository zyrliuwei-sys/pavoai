import * as behavior from '@/modules/operations/behavior';
import * as operations from '@/modules/operations/service';
import type { BehaviorStage } from '@/lib/operations';
import { respData, respErr } from '@/lib/resp';

import type { AdminHandlerContext } from '../types';

export async function GET({ request }: AdminHandlerContext) {
  const url = new URL(request.url);
  try {
    return respData(
      {
        installed: true,
        ...(await operations.getOperationsReport({
          days: Number(url.searchParams.get('days') ?? 7),
          build: url.searchParams.get('build') || undefined,
        })),
      },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (error) {
    if (/no such table|does not exist/i.test(String(error)))
      return respData({ installed: false });
    throw error;
  }
}
const missingTable = (error: unknown) =>
  /no such table|does not exist/i.test(String(error));

export async function BEHAVIOR({ request }: AdminHandlerContext) {
  const days = Number(new URL(request.url).searchParams.get('days') ?? 7);
  try {
    return respData({
      installed: true,
      ...(await behavior.behaviorSummary(days)),
    });
  } catch (error) {
    // The migration has not run yet.
    if (missingTable(error)) return respData({ installed: false });
    throw error;
  }
}
export async function VISITORS({ request }: AdminHandlerContext) {
  const query = new URL(request.url).searchParams;
  try {
    return respData(
      await behavior.listVisitors({
        days: Number(query.get('days') ?? 7),
        page: Number(query.get('page') ?? 1),
        pageSize: Number(query.get('pageSize') ?? 20),
        stage: (query.get('stage') as BehaviorStage) || undefined,
        search: query.get('search') || undefined,
      })
    );
  } catch (error) {
    if (missingTable(error)) return respData({ items: [], total: 0 });
    throw error;
  }
}
export async function VISITOR({ params }: AdminHandlerContext) {
  const timeline = await behavior.visitorTimeline(params.id);
  return timeline
    ? respData(timeline)
    : respErr('Visitor not found', { status: 404 });
}
export async function CONFIGURE({ request, actor }: AdminHandlerContext) {
  await operations.configure(await request.json(), actor.userId);
  return respData({ ok: true });
}
export async function CREATE({ request, actor }: AdminHandlerContext) {
  return respData(
    await operations.createExperiment(await request.json(), actor.userId)
  );
}
export async function START(ctx: AdminHandlerContext) {
  return transition(ctx, 'start');
}
export async function PAUSE(ctx: AdminHandlerContext) {
  return transition(ctx, 'pause');
}
export async function APPLY(ctx: AdminHandlerContext) {
  return transition(ctx, 'apply');
}
async function transition(
  { request, actor }: AdminHandlerContext,
  action: 'start' | 'pause' | 'apply'
) {
  try {
    return respData(
      await operations.transitionExperiment(
        (await request.json()).id,
        action,
        actor.userId
      )
    );
  } catch (e) {
    return respErr(e instanceof Error ? e.message : 'Experiment failed', {
      status: 409,
    });
  }
}
export async function EXCLUDE({ request, actor }: AdminHandlerContext) {
  const body = await request.json();
  await operations.excludeVisitor(body.id, body.excluded, actor.userId);
  return respData({ ok: true });
}
export async function INSPECT({ actor }: AdminHandlerContext) {
  return respData(await operations.inspectOperations(actor.userId));
}
