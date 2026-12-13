import {
  and,
  asc,
  count,
  desc,
  eq,
  inArray,
  isNull,
  ne,
  or,
  sql,
} from 'drizzle-orm';

import { db } from '@/core/db';
import { atomic, AtomicGuardError, guard } from '@/core/db/atomic';
import { EVO_MODELS, evoCostCredits } from '@/config/ai-pricing';
import { aiTask, user } from '@/config/db/schema';
import { getBalance, planConsume, planRevoke } from '@/modules/credits/service';
import { jsonObject } from '@/lib/generation-delivery';
import { getUuid } from '@/lib/hash';

export enum AITaskStatus {
  PENDING = 'pending',
  PROCESSING = 'processing',
  SUCCESS = 'success',
  FAILED = 'failed',
  CANCELED = 'canceled',
}

export class ImagePreviewUsedError extends Error {
  constructor() {
    super('Image preview already used');
    this.name = 'ImagePreviewUsedError';
  }
}

/**
 * Create an AI task with optional credit consumption.
 */
export async function createTask(params: {
  userId: string;
  mediaType: string;
  provider: string;
  model: string;
  prompt: string;
  costCredits?: number;
  options?: any;
  scene?: string;
  previewOnly?: boolean;
  initialTaskInfo?: Record<string, unknown>;
}): Promise<any> {
  const { userId, mediaType, provider, model, prompt, costCredits, options } =
    params;
  const previewOnly = params.previewOnly === true;

  for (let attempt = 0; attempt < 3; attempt++) {
    const taskData: typeof aiTask.$inferInsert = {
      id: getUuid(),
      userId,
      mediaType,
      provider,
      model,
      prompt,
      status: AITaskStatus.PENDING,
      costCredits: costCredits || 0,
      options: options ? JSON.stringify(options) : null,
      scene: params.scene || '',
      taskInfo: params.initialTaskInfo
        ? JSON.stringify(params.initialTaskInfo)
        : null,
    };

    // Plan the credit charge first, then write the task and the charge in one
    // atomic step (D1-safe) — never a task without its charge or vice versa.
    const plan =
      costCredits && costCredits > 0
        ? await planConsume({
            userId,
            credits: costCredits,
            scene: 'ai_task',
            description: `AI ${mediaType} generation`,
            metadata: JSON.stringify({ taskId: taskData.id }),
          })
        : undefined;
    if (plan === null) throw new Error('Insufficient credits');
    if (plan) {
      // Stored for revocation if the task fails.
      taskData.taskInfo = JSON.stringify({
        ...params.initialTaskInfo,
        creditId: plan.consumedCredit.id,
      });
    }

    try {
      await atomic((q) => [
        previewOnly &&
          guard({
            table: user,
            column: 'id',
            where: eq(user.id, userId),
            require: sql`not exists (
              select 1
              from ${aiTask}
              where ${aiTask.userId} = ${userId}
                and ${aiTask.scene} = 'image_preview'
                and ${aiTask.status} <> 'failed'
                and ${aiTask.deletedAt} is null
            )`,
            message: 'Image preview already used',
          }),
        q.insert(aiTask).values(taskData),
        ...(plan ? plan.steps(q) : []),
      ]);
    } catch (error) {
      if (previewOnly && error instanceof AtomicGuardError)
        throw new ImagePreviewUsedError();
      // A concurrent spend drained the grants we planned on: re-plan.
      if (error instanceof AtomicGuardError) continue;
      throw error;
    }

    const [task] = await db()
      .select()
      .from(aiTask)
      .where(eq(aiTask.id, taskData.id))
      .limit(1);
    return task;
  }
  throw new Error('Insufficient credits');
}

/** Whether this user's next image can be the one free preview. */
export async function hasFreePreview(userId: string) {
  if ((await getBalance(userId)) > 0) return false;
  const [used] = await db()
    .select({ id: aiTask.id })
    .from(aiTask)
    .where(
      and(
        eq(aiTask.userId, userId),
        eq(aiTask.scene, 'image_preview'),
        ne(aiTask.status, 'failed'),
        isNull(aiTask.deletedAt)
      )
    )
    .limit(1);
  return !used;
}

/**
 * Update task status. Revokes credits on failure.
 */
export async function updateTask(params: {
  taskId: string;
  status: AITaskStatus;
  taskResult?: any;
}) {
  const { taskId, status, taskResult } = params;
  for (let attempt = 0; attempt < 5; attempt++) {
    const task = await findTask(taskId);
    if (!task) throw new Error('Task not found');
    if (
      task.status === AITaskStatus.SUCCESS ||
      task.status === AITaskStatus.CANCELED
    )
      return;
    if (task.status === AITaskStatus.FAILED && status !== AITaskStatus.FAILED)
      return;
    const updateData: any = { status };
    if (taskResult) updateData.taskResult = JSON.stringify(taskResult);
    const info = jsonObject(task.taskInfo);
    const refund =
      status === AITaskStatus.FAILED && info.creditId
        ? await planRevoke(info.creditId)
        : undefined;
    try {
      // Claim the task and restore its charge in the same D1-safe batch.
      // A stale success/failure cannot overwrite the winning terminal state.
      await atomic((q) => [
        guard({
          table: aiTask,
          column: 'userId',
          where: eq(aiTask.id, taskId),
          require: eq(aiTask.status, task.status),
          message: 'Task state changed',
        }),
        q.update(aiTask).set(updateData).where(eq(aiTask.id, taskId)),
        ...(refund ? refund.steps(q) : []),
      ]);
      return;
    } catch (error) {
      if (error instanceof AtomicGuardError) continue;
      throw error;
    }
  }
  throw new Error('Task state changed; retry shortly');
}

/**
 * Get tasks for a user.
 */
export async function getTasks(params: {
  userId: string;
  mediaType?: string;
  status?: string;
  page?: number;
  limit?: number;
}) {
  const { userId, mediaType, status, page = 1, limit = 20 } = params;

  return db()
    .select()
    .from(aiTask)
    .where(
      and(
        eq(aiTask.userId, userId),
        mediaType ? eq(aiTask.mediaType, mediaType) : undefined,
        status ? eq(aiTask.status, status) : undefined,
        isNull(aiTask.deletedAt)
      )
    )
    .orderBy(desc(aiTask.createdAt))
    .limit(limit)
    .offset((page - 1) * limit);
}

/**
 * Find task by ID.
 */
export async function findTask(taskId: string) {
  const [result] = await db()
    .select()
    .from(aiTask)
    .where(and(eq(aiTask.id, taskId), isNull(aiTask.deletedAt)))
    .limit(1);
  return result;
}

/** Upgrade the existing queued image atomically, charging at most once. */
export async function upgradeQueuedImage(params: {
  taskId: string;
  userId: string;
  delivery: 'account' | 'email' | 'temporary';
  email?: string;
}) {
  for (let attempt = 0; attempt < 8; attempt++) {
    const task = await findTask(params.taskId);
    if (!task || task.userId !== params.userId || task.mediaType !== 'image')
      throw new Error('Image not found');
    const info = jsonObject(task.taskInfo);
    const options = jsonObject(task.options);
    // Repeated upgrade requests return the original charge, including after
    // dispatch. A provider failure follows the existing refund flow.
    if (info.priorityUpgradedAt && task.costCredits > 0) return task;
    if (
      task.status !== AITaskStatus.PENDING ||
      task.scene !== 'image_preview' ||
      options.previewOnly !== true ||
      info.evoTaskId ||
      info.submissionStartedAt ||
      !info.queuedModelId
    )
      throw new Error('Image generation has already started');
    const model = Object.hasOwn(EVO_MODELS, info.queuedModelId)
      ? EVO_MODELS[info.queuedModelId]
      : undefined;
    if (!model || model.kind !== 'image' || model.model !== task.model)
      throw new Error('Invalid queued image');
    const cost = evoCostCredits(model, options.quality, options.fast === true);
    const plan = await planConsume({
      userId: params.userId,
      credits: cost,
      scene: 'ai_task',
      description: 'Image priority generation',
      metadata: JSON.stringify({ taskId: task.id }),
    });
    if (!plan) throw new Error('Insufficient credits');
    // The unique transaction number survives status edits and backs the row
    // claim with a database uniqueness constraint.
    plan.consumedCredit.transactionNo = `image_priority_${task.id}`;
    try {
      await atomic((q) => [
        guard({
          table: aiTask,
          column: 'userId',
          where: eq(aiTask.id, task.id),
          require: and(
            eq(aiTask.userId, params.userId),
            eq(aiTask.status, AITaskStatus.PENDING),
            eq(aiTask.scene, 'image_preview'),
            eq(aiTask.costCredits, 0),
            isNull(aiTask.deletedAt),
            task.taskInfo === null
              ? isNull(aiTask.taskInfo)
              : eq(aiTask.taskInfo, task.taskInfo),
            task.options === null
              ? isNull(aiTask.options)
              : eq(aiTask.options, task.options)
          )!,
          message: 'Queued image changed',
        }),
        q
          .update(aiTask)
          .set({
            costCredits: cost,
            scene: 'generation_delivery_pending',
            options: JSON.stringify({
              ...options,
              previewOnly: false,
              delivery: params.delivery,
              email: params.email || undefined,
            }),
            taskInfo: JSON.stringify({
              ...info,
              queueUntil: 0,
              leaseId: '',
              leaseUntil: 0,
              priorityUpgradedAt: Date.now(),
              creditId: plan.consumedCredit.id,
            }),
          })
          .where(eq(aiTask.id, task.id)),
        ...plan.steps(q),
      ]);
      return (await findTask(task.id))!;
    } catch (error) {
      if (error instanceof AtomicGuardError) continue;
      throw error;
    }
  }
  throw new Error('Queued image changed; retry shortly');
}

/**
 * Attach provider-side info (e.g. the external task id) onto a task, merging
 * with the existing taskInfo so the creditId kept for revocation survives.
 */
export async function attachTaskInfo(
  taskId: string,
  patch: Record<string, unknown>
) {
  await changeTaskInfo(taskId, (info) => ({ ...info, ...patch }));
}

/** Compare-and-swap prevents a poll, scheduler and delivery from losing each other's metadata. */
export async function changeTaskInfo(
  taskId: string,
  mutate: (info: Record<string, any>) => Record<string, any> | null
): Promise<boolean> {
  for (let attempt = 0; attempt < 8; attempt++) {
    const task = await findTask(taskId);
    if (!task) throw new Error('Task not found');
    const next = mutate(jsonObject(task.taskInfo));
    if (!next) return false;
    const changed = await db()
      .update(aiTask)
      .set({ taskInfo: JSON.stringify(next) })
      .where(
        and(
          eq(aiTask.id, taskId),
          task.taskInfo === null
            ? isNull(aiTask.taskInfo)
            : eq(aiTask.taskInfo, task.taskInfo)
        )
      )
      .returning({ id: aiTask.id });
    if (changed.length) return true;
  }
  throw new Error('Task is being updated; retry shortly');
}

export async function finishTaskDelivery(taskId: string) {
  await db()
    .update(aiTask)
    .set({ scene: 'generation_delivered' })
    .where(and(eq(aiTask.id, taskId), sql`${aiTask.scene} <> 'image_preview'`));
}

export async function pendingDeliveries(limit = 10) {
  const candidates = await db()
    .select()
    .from(aiTask)
    .where(
      and(
        or(
          eq(aiTask.scene, 'generation_delivery_pending'),
          and(
            eq(aiTask.scene, 'image_preview'),
            inArray(aiTask.status, ['pending', 'processing'])
          )
        ),
        isNull(aiTask.deletedAt)
      )
    )
    .orderBy(asc(aiTask.updatedAt))
    .limit(200);
  return candidates
    .filter(
      (task: any) =>
        Number(jsonObject(task.taskInfo).retryAt || 0) <= Date.now() &&
        Number(jsonObject(task.taskInfo).queueUntil || 0) <= Date.now()
    )
    .slice(0, limit);
}

export async function getWorks(userId: string, page = 1, limit = 12) {
  const where = and(
    eq(aiTask.userId, userId),
    eq(aiTask.provider, 'evolink'),
    isNull(aiTask.deletedAt)
  );
  const [items, totals] = await Promise.all([
    db()
      .select()
      .from(aiTask)
      .where(where)
      .orderBy(desc(aiTask.createdAt))
      .limit(limit)
      .offset((page - 1) * limit),
    db().select({ n: count() }).from(aiTask).where(where),
  ]);
  return { items, total: Number(totals[0]?.n || 0) };
}
