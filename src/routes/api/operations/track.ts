import { createFileRoute } from '@tanstack/react-router';

import { recordBehavior } from '@/modules/operations/behavior';
import { OPS_COOKIE } from '@/modules/operations/service';
import { getCookieFromHeader } from '@/lib/cookie';
import { behaviorBatchSchema } from '@/lib/operations';
import { readOperationsJson } from '@/lib/operations-request';
import { enforceMinIntervalRateLimit } from '@/lib/rate-limit';
import { respErr, respOk } from '@/lib/resp';

const LIMIT = 12288;

async function POST({ request }: { request: Request }) {
  if (request.headers.get('origin') !== new URL(request.url).origin)
    return respErr('Same-origin request required', { status: 403 });
  if (Number(request.headers.get('content-length') || 0) > LIMIT)
    return respErr('Request too large', { status: 413 });
  const parsed = behaviorBatchSchema.safeParse(
    await readOperationsJson(request, LIMIT)
  );
  if (!parsed.success) return respErr('Invalid event', { status: 400 });
  const limited = enforceMinIntervalRateLimit(request, {
    keyPrefix: 'ops-track',
    intervalMs: 50,
  });
  if (limited) return limited;
  const visitorId = getCookieFromHeader(
    request.headers.get('cookie'),
    OPS_COOKIE
  );
  if (!visitorId || !/^[\da-f-]{36}$/i.test(visitorId)) return respOk();
  const visitorLimited = enforceMinIntervalRateLimit(request, {
    keyPrefix: 'ops-track-visitor',
    intervalMs: 150,
    extraKey: visitorId,
  });
  if (visitorLimited) return visitorLimited;
  try {
    await recordBehavior(visitorId, parsed.data.events);
  } catch {
    /* Analytics never blocks a product action. */
  }
  return respOk();
}
export const Route = createFileRoute('/api/operations/track')({
  server: { handlers: { POST } },
});
