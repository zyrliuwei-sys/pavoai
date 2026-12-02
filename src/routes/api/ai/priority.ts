import { createFileRoute } from '@tanstack/react-router';
import { canReadGeneration } from '@/server/generation-access';
import {
  generationStatus,
  processGeneration,
} from '@/server/generation-processing';

import { getAuth, getEmailProvider } from '@/core/auth';
import { worksBucket } from '@/core/storage/works';
import { findTask, upgradeQueuedImage } from '@/modules/ai-tasks/service';
import { getAllConfigs } from '@/modules/config/service';
import { generationDelivery } from '@/lib/generation-delivery';
import { enforceMinIntervalRateLimit } from '@/lib/rate-limit';
import { respData, respErr, respJson } from '@/lib/resp';

async function POST({ request }: { request: Request }) {
  const limited = enforceMinIntervalRateLimit(request, {
    keyPrefix: 'image-priority-ip',
    intervalMs: 1000,
  });
  if (limited) return limited;
  const session = await getAuth().api.getSession({ headers: request.headers });
  if (!session?.user) return respJson(401, 'Please sign in');
  const userLimited = enforceMinIntervalRateLimit(request, {
    keyPrefix: 'image-priority-user',
    intervalMs: 1000,
    extraKey: session.user.id,
  });
  if (userLimited) return userLimited;
  const body = await request.json().catch(() => ({}));
  const id = typeof body.taskId === 'string' ? body.taskId : '';
  const access =
    typeof body.access === 'string' && body.access.length <= 128
      ? body.access
      : '';
  const task = /^[\w-]{1,64}$/.test(id) ? await findTask(id) : null;
  if (!task || !canReadGeneration(task, session, access))
    return respJson(404, 'Image not found');
  const email =
    session.user.isAnonymous && typeof body.email === 'string'
      ? body.email.trim()
      : '';
  if (
    email &&
    (email.length > 200 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
  )
    return respErr('Please enter a valid email address');
  const delivery = generationDelivery(session.user.isAnonymous === true, email);
  if (delivery !== 'temporary' && !worksBucket())
    return respErr('Saving creations is temporarily unavailable');
  if (delivery === 'email' && !getEmailProvider(await getAllConfigs()))
    return respErr('Email delivery is temporarily unavailable');
  try {
    await upgradeQueuedImage({
      taskId: id,
      userId: session.user.id,
      delivery,
      email,
    });
    await processGeneration(id);
    const current = (await findTask(id))!;
    return respData({
      taskId: id,
      access,
      ...generationStatus(current, access),
    });
  } catch (error) {
    const message = (error as Error).message;
    if (message === 'Insufficient credits') return respJson(402, message);
    if (message === 'Image generation has already started')
      return respJson(409, message);
    return respErr('Unable to upgrade this image. Please retry.');
  }
}

export const Route = createFileRoute('/api/ai/priority')({
  server: { handlers: { POST } },
});
