import {
  emailDownloadToken,
  newGenerationAccess,
} from '@/server/generation-access';

import {
  EVO_MODELS,
  evoCreateTask,
  evoQueryTask,
  type EvoConfigs,
} from '@/core/ai/evolink';
import { getEmailProvider } from '@/core/auth';
import { storeWork } from '@/core/storage/works';
import { envConfigs } from '@/config';
import { fallbackVideoClips, videoModelId } from '@/config/ai-pricing';
import {
  AITaskStatus,
  attachTaskInfo,
  changeTaskInfo,
  findTask,
  finishTaskDelivery,
  pendingDeliveries,
  updateTask,
} from '@/modules/ai-tasks/service';
import { getAllConfigs } from '@/modules/config/service';
import { taskResultUrl } from '@/lib/ai-task-result';
import { deliveryOptions, jsonObject } from '@/lib/generation-delivery';

/** A model that hasn't finished by then is given up on for the next one. */
const UPSTREAM_TIMEOUT_MS = 10 * 60_000;
/** After this, no further model is tried: the task fails and refunds. */
const TOTAL_TIMEOUT_MS = 20 * 60_000;
/** A submission that never recorded its upstream id. */
const SUBMISSION_TIMEOUT_MS = 5 * 60_000;

function evoConfigs(configs: Record<string, string>): EvoConfigs {
  return {
    apiKey: configs.evolink_api_key || '',
    baseUrl: configs.evolink_base_url || 'https://api.evolink.ai/v1',
  };
}

/**
 * Submits a failed video to the next model that can make the same clip, at
 * the price already charged. False once every candidate has been tried; the
 * caller then fails the task, which returns the credits.
 */
export async function retryOnAnotherModel(
  taskId: string,
  configs: EvoConfigs
): Promise<boolean> {
  for (;;) {
    const task = await findTask(taskId);
    if (
      !task ||
      task.mediaType !== 'video' ||
      task.status === AITaskStatus.SUCCESS ||
      task.status === AITaskStatus.FAILED
    )
      return false;
    if (Date.now() - Number(task.createdAt) > TOTAL_TIMEOUT_MS) return false;
    const info = jsonObject(task.taskInfo);
    const saved = jsonObject(task.options);
    const current = info.modelId || videoModelId(task.model);
    const tried: string[] = [
      ...new Set([...(info.triedModels ?? []), current].filter(Boolean)),
    ];
    const next = fallbackVideoClips(
      {
        modelId: current,
        quality: String(saved.quality ?? ''),
        aspect: String(saved.aspect ?? '16:9'),
        duration: saved.duration,
        fast: saved.fast === true,
      },
      Number(task.costCredits) || 0,
      tried
    )[0];
    if (!next) return false;
    const model = EVO_MODELS[next.modelId];
    // Claim the switch first: of two workers, only one submits.
    const claimed = await changeTaskInfo(
      taskId,
      (now) =>
        now.evoTaskId === info.evoTaskId && now.modelId === info.modelId
          ? {
              ...now,
              modelId: next.modelId,
              triedModels: [...tried, next.modelId],
              evoTaskId: '',
              progress: 0,
              submissionStartedAt: Date.now(),
            }
          : null,
      { model: model.model }
    );
    if (!claimed) return true; // another worker moved it on
    try {
      const upstream = await evoCreateTask(configs, {
        model,
        prompt: task.prompt,
        aspect: next.aspect,
        quality: next.quality,
        fast: false,
        duration: next.duration,
      });
      await attachTaskInfo(taskId, {
        evoTaskId: upstream.taskId,
        submittedAt: Date.now(),
        submissionStartedAt: 0,
      });
      console.info('[generation] moved to another model', taskId, model.label);
      return true;
    } catch {
      // Try the next one.
    }
  }
}

/** Retries on another model, or fails and refunds once none is left. */
async function failOver(taskId: string, configs: EvoConfigs) {
  if (await retryOnAnotherModel(taskId, configs)) {
    await updateTask({ taskId, status: AITaskStatus.PROCESSING });
    return;
  }
  await updateTask({ taskId, status: AITaskStatus.FAILED });
  await finishTaskDelivery(taskId);
}

export async function processGeneration(taskId: string) {
  const initial = await findTask(taskId);
  if (!initial || Number(jsonObject(initial.taskInfo).queueUntil) > Date.now())
    return;
  const leaseId = newGenerationAccess();
  const claimed = await changeTaskInfo(taskId, (info) => {
    if (
      Number(info.leaseUntil) > Date.now() ||
      Number(info.retryAt) > Date.now()
    )
      return null;
    return { ...info, leaseId, leaseUntil: Date.now() + 180_000 };
  });
  if (!claimed) return;
  try {
    let task = await findTask(taskId);
    if (!task || task.provider !== 'evolink') return;
    let info = jsonObject(task.taskInfo);
    let options = deliveryOptions(task.options);
    const configs = await getAllConfigs();
    if (task.status === AITaskStatus.FAILED) {
      await updateTask({ taskId, status: AITaskStatus.FAILED });
      await finishTaskDelivery(taskId);
      return;
    }
    if (task.status !== AITaskStatus.SUCCESS) {
      // Only free image previews queued before images were removed land here.
      if (!info.evoTaskId && info.queuedModelId) {
        // A worker can stop after dispatch began but before its provider id
        // was saved. Fail/refund an abandoned claim rather than submit again.
        if (
          info.submissionStartedAt &&
          Date.now() - Number(info.submissionStartedAt) > 180_000
        ) {
          await updateTask({ taskId, status: AITaskStatus.FAILED });
          return;
        }
        // A durable dispatch marker and the CAS contend with upgrades on the
        // same metadata. Expired processing leases cannot submit twice.
        const dispatch = await changeTaskInfo(taskId, (current) => {
          if (
            current.evoTaskId ||
            current.submissionStartedAt ||
            Number(current.queueUntil) > Date.now()
          )
            return null;
          return { ...current, submissionStartedAt: Date.now() };
        });
        if (!dispatch) return;
        task = (await findTask(taskId))!;
        info = jsonObject(task.taskInfo);
        options = deliveryOptions(task.options);
        const saved = jsonObject(task.options);
        const model = Object.hasOwn(EVO_MODELS, info.queuedModelId)
          ? EVO_MODELS[info.queuedModelId]
          : undefined;
        try {
          if (!model || model.kind !== 'image' || model.model !== task.model)
            throw new Error('Invalid queued image');
          const upstream = await evoCreateTask(
            {
              apiKey: configs.evolink_api_key,
              baseUrl: configs.evolink_base_url || 'https://api.evolink.ai/v1',
            },
            {
              model,
              prompt: task.prompt,
              aspect: saved.aspect,
              quality: saved.quality,
              fast: saved.fast === true,
            }
          );
          await attachTaskInfo(taskId, { evoTaskId: upstream.taskId });
          info = { ...info, evoTaskId: upstream.taskId };
        } catch {
          await updateTask({ taskId, status: AITaskStatus.FAILED });
          return;
        }
      }
      if (!info.evoTaskId) {
        // The submission stopped before its upstream id was saved.
        const started =
          Number(info.submissionStartedAt) || Number(task.createdAt);
        if (
          task.mediaType === 'video' &&
          !info.queuedModelId &&
          Date.now() - started > SUBMISSION_TIMEOUT_MS
        )
          await failOver(taskId, evoConfigs(configs));
        return;
      }
      if (!configs.evolink_api_key)
        throw new Error('Generation provider is not configured');
      const result = await evoQueryTask(
        {
          apiKey: configs.evolink_api_key,
          baseUrl: configs.evolink_base_url || 'https://api.evolink.ai/v1',
        },
        info.evoTaskId
      );
      const timedOut =
        result.status !== 'completed' &&
        (Date.now() - (Number(info.submittedAt) || Number(task.createdAt)) >
          UPSTREAM_TIMEOUT_MS ||
          Date.now() - Number(task.createdAt) > TOTAL_TIMEOUT_MS);
      if (
        result.status === 'failed' ||
        (result.status === 'completed' && !result.urls[0]) ||
        timedOut
      ) {
        if (task.mediaType === 'video')
          await failOver(taskId, evoConfigs(configs));
        else {
          await updateTask({ taskId, status: AITaskStatus.FAILED });
          await finishTaskDelivery(taskId);
        }
        return;
      }
      if (result.status !== 'completed') {
        await attachTaskInfo(taskId, { progress: result.progress });
        await updateTask({ taskId, status: AITaskStatus.PROCESSING });
        return;
      }
      await updateTask({
        taskId,
        status: AITaskStatus.SUCCESS,
        taskResult: { url: result.urls[0], urls: result.urls },
      });
      task = (await findTask(taskId))!;
    }
    // Keep registered/email-delivered media in our private bucket before
    // advertising durable downloads. Temporary guest results stay upstream.
    if (options.delivery !== 'temporary' && !info.storageKey) {
      const url = taskResultUrl(task.taskResult);
      if (!url) throw new Error('Generation returned no media');
      const stored = await storeWork(task.id, url, task.mediaType);
      await attachTaskInfo(taskId, stored);
      info = { ...info, ...stored };
    }
    if (options.delivery === 'email' && !info.emailSentAt) {
      const email = getEmailProvider(configs);
      if (!email || !options.email)
        throw new Error('Email delivery is not configured');
      const url = new URL(`/api/works/${task.id}/download`, envConfigs.app_url);
      url.searchParams.set('mail', emailDownloadToken(task.id));
      const zh = options.locale === 'zh';
      const result = await email.provider.sendEmail({
        to: options.email,
        subject: zh
          ? '你的 Pavo AI 作品已完成'
          : 'Your Pavo AI creation is ready',
        text: zh
          ? `你的作品已生成。点击下方链接下载：\n${url.href}\n\n请保管好此链接，拥有链接的人可以下载作品。\n— Pavo AI`
          : `Your creation is ready. Download it here:\n${url.href}\n\nKeep this link private. Anyone with the link can download your creation.\n— Pavo AI`,
        idempotencyKey: `generation-${task.id}`,
      });
      if (!result.success) throw new Error('Result email could not be sent');
      await attachTaskInfo(taskId, { emailSentAt: new Date().toISOString() });
    }
    await finishTaskDelivery(taskId);
  } catch (error) {
    // Keep the row in the retry queue. Never mark a successful generation as
    // failed/refund it simply because storage or email is temporarily down.
    await changeTaskInfo(taskId, (info) => ({
      ...info,
      deliveryAttempts: Number(info.deliveryAttempts || 0) + 1,
      retryAt:
        Date.now() +
        Math.min(
          30 * 60_000,
          30_000 * 2 ** Math.min(Number(info.deliveryAttempts || 0), 6)
        ),
      deliveryError: 'Delivery is being retried',
    }));
    console.error('[generation-delivery] retry scheduled', taskId);
  } finally {
    await changeTaskInfo(taskId, (info) =>
      info.leaseId === leaseId ? { ...info, leaseUntil: 0, leaseId: '' } : null
    );
  }
}

export async function processPendingGenerations() {
  const tasks = await pendingDeliveries();
  for (const task of tasks) {
    try {
      await processGeneration(task.id);
    } catch {
      console.error('[generation-delivery] processing deferred', task.id);
    }
  }
  return { inspected: tasks.length };
}

export function generationStatus(
  task: NonNullable<Awaited<ReturnType<typeof findTask>>>,
  access = ''
) {
  const info = jsonObject(task.taskInfo);
  const options = deliveryOptions(task.options);
  const previewOnly = jsonObject(task.options).previewOnly === true;
  const queued =
    task.status === AITaskStatus.PENDING &&
    !!info.queuedModelId &&
    !info.evoTaskId &&
    !info.submissionStartedAt;
  const ready =
    task.status === AITaskStatus.SUCCESS &&
    (options.delivery === 'temporary' || !!info.storageKey);
  const downloadUrl = new URL(
    `/api/works/${task.id}/download`,
    envConfigs.app_url
  );
  if (options.delivery !== 'account' || previewOnly)
    downloadUrl.searchParams.set('access', access);
  if (previewOnly) downloadUrl.searchParams.set('preview', '1');
  const relative = downloadUrl.pathname + downloadUrl.search;
  return {
    status:
      task.status === AITaskStatus.FAILED
        ? 'failed'
        : queued
          ? 'queued'
          : ready
            ? 'completed'
            : 'processing',
    progress: ready ? 100 : Math.min(95, Number(info.progress || 0)),
    url: ready ? `${relative}${downloadUrl.search ? '&' : '?'}inline=1` : '',
    downloadUrl: ready && !previewOnly ? relative : '',
    previewOnly,
    delivery: options.delivery,
    emailSent: !!info.emailSentAt,
    error:
      task.status === AITaskStatus.FAILED
        ? 'Generation failed; credits have been returned.'
        : '',
  };
}
