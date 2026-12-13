import { createFileRoute } from '@tanstack/react-router';

import { getAuth, getEmailProvider } from '@/core/auth';
import { worksBucket } from '@/core/storage/works';
import { hasFreePreview } from '@/modules/ai-tasks/service';
import { getAllConfigs } from '@/modules/config/service';
import { respData } from '@/lib/resp';

export const Route = createFileRoute('/api/ai/availability')({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const [configs, session] = await Promise.all([
          getAllConfigs(),
          getAuth().api.getSession({ headers: request.headers }),
        ]);
        const storage = !!worksBucket();
        return respData({
          storage,
          // Display only: creating the task re-checks this atomically.
          freePreview: session?.user
            ? await hasFreePreview(session.user.id)
            : true,
          email: storage && !!getEmailProvider(configs),
        });
      },
    },
  },
});
