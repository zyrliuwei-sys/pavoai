import { createFileRoute } from '@tanstack/react-router';
import { runAdminRoute } from '@/server/admin/execute';

export const Route = createFileRoute('/api/admin/operations/visitors/$id')({
  server: {
    handlers: { GET: (ctx) => runAdminRoute('operations_visitor', ctx) },
  },
});
