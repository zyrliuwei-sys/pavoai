import { createFileRoute } from '@tanstack/react-router';
import { runAdminRoute } from '@/server/admin/execute';

export const Route = createFileRoute('/api/admin/operations/behavior')({
  server: {
    handlers: { GET: (ctx) => runAdminRoute('operations_behavior', ctx) },
  },
});
