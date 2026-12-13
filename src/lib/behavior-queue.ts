import {
  BEHAVIOR_BATCH,
  type BehaviorDetail,
  type BehaviorEvent,
  type BehaviorKind,
} from '@/lib/operations';

export interface BehaviorInput {
  kind: BehaviorKind;
  path: string;
  detail?: BehaviorDetail;
  seconds?: number;
  scroll?: number;
}

type Queued = BehaviorInput & { id: string; at: number };

const MAX_QUEUED = 100;

/**
 * Orders and batches behavior events. Events queue until the server has issued
 * a visitor (`ready`), so actions in the first second are not lost.
 */
export function createBehaviorQueue(options: {
  send: (events: BehaviorEvent[]) => Promise<unknown>;
  now?: () => number;
  id?: () => string;
}) {
  const now = options.now ?? Date.now;
  const id = options.id ?? (() => crypto.randomUUID());
  let queue: Queued[] = [];
  let state: 'waiting' | 'ready' | 'off' = 'waiting';

  function flush() {
    if (state !== 'ready') return;
    while (queue.length) {
      const batch = queue.splice(0, BEHAVIOR_BATCH);
      const sentAt = now();
      // Analytics never retries forever and never surfaces an error.
      void options
        .send(
          batch.map(({ at, ...event }) => ({
            ...event,
            path: event.path.split(/[?#]/)[0].slice(0, 190) || '/',
            age: Math.min(600000, Math.max(0, Math.round(sentAt - at))),
          }))
        )
        .catch(() => {});
    }
  }

  return {
    push(event: BehaviorInput) {
      if (state === 'off' || queue.length >= MAX_QUEUED) return;
      queue.push({ ...event, id: id(), at: now() });
      if (queue.length >= BEHAVIOR_BATCH) flush();
    },
    flush,
    setState(next: typeof state) {
      state = next;
      if (next === 'off') queue = [];
      if (next === 'ready') flush();
    },
    size: () => queue.length,
  };
}
