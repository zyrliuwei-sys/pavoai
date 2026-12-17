import { useState } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';

import { tDynamic } from '@/core/i18n/dynamic';
import { apiGet, pageQuery, type PageResult } from '@/lib/api-client';
import {
  behaviorStages,
  type BehaviorSummary,
  type VisitorRow,
  type VisitorTimeline,
} from '@/lib/operations';
import { formatPrice } from '@/lib/pricing-display';
import { formatDateTime } from '@/lib/time';
import { cn } from '@/lib/utils';
import { m } from '@/paraglide/messages.js';
import { DataTable } from '@/components/data-table';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';

const PAGE_SIZE = 20;

const kindLabel = (kind: string) => tDynamic(`admin.behavior.kind_${kind}`);
const stageLabel = (stage: string) => tDynamic(`admin.behavior.stage_${stage}`);
function actionValues(detail: Record<string, string>) {
  const { amount, currency, duration, sample, fast, ...rest } = detail;
  return [
    ...Object.values(rest),
    duration && `${duration}s`,
    fast === 'yes' && m['lp.hero.fast'](),
    sample && `${m['lp.hero.paywall_sample']()} ${sample}/3`,
    amount &&
      /^(usd|cny)$/i.test(currency) &&
      formatPrice(Number(amount), currency),
  ];
}
const duration = (seconds: number) =>
  seconds < 60
    ? m['admin.behavior.seconds']({ count: seconds })
    : `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;

/** Where visitors leave, what they did, and the path of each one. */
export function VisitorBehavior({ days }: { days: number }) {
  const [page, setPage] = useState(1);
  const [stage, setStage] = useState('');
  const [draft, setDraft] = useState('');
  const [openId, setOpenId] = useState<string | null>(null);

  const summary = useQuery({
    queryKey: ['admin-operations', 'behavior', days],
    queryFn: () =>
      apiGet<BehaviorSummary>(`/api/admin/operations/behavior?days=${days}`),
  });
  const visitors = useQuery({
    queryKey: ['admin-operations', 'visitors', days, page, stage, draft],
    queryFn: () =>
      apiGet<PageResult<VisitorRow>>(
        `${pageQuery('/api/admin/operations/visitors', {
          page,
          pageSize: PAGE_SIZE,
          search: draft.trim(),
        })}&days=${days}${stage ? `&stage=${stage}` : ''}`
      ),
    placeholderData: keepPreviousData,
  });
  const data = summary.data;

  return (
    <section className="space-y-5">
      <div>
        <h2 className="text-lg font-semibold">{m['admin.behavior.title']()}</h2>
        <p className="text-muted-foreground mt-1 text-sm">
          {m['admin.behavior.description']()}
        </p>
      </div>

      {summary.isError || visitors.isError ? (
        <p className="text-destructive text-sm">
          {m['admin.behavior.failed']()}
        </p>
      ) : null}
      {data && !data.installed ? (
        <p className="text-muted-foreground rounded-lg border p-4 text-sm">
          {m['admin.behavior.pending']()}
        </p>
      ) : null}

      {data?.installed ? (
        <div className="grid gap-5 xl:grid-cols-[3fr_2fr]">
          <Card>
            <CardHeader>
              <CardTitle>{m['admin.behavior.exits']()}</CardTitle>
            </CardHeader>
            <CardContent>
              {data.exits.length ? (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>{m['admin.behavior.page']()}</TableHead>
                      <TableHead className="text-right">
                        {m['admin.behavior.last_seen']()}
                      </TableHead>
                      <TableHead className="text-right">
                        {m['admin.behavior.visitors']()}
                      </TableHead>
                      <TableHead className="text-right">
                        {m['admin.behavior.time']()}
                      </TableHead>
                      <TableHead className="text-right">
                        {m['admin.behavior.scroll']()}
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {data.exits.map((row) => (
                      <TableRow key={row.path}>
                        <TableCell className="max-w-56 truncate">
                          {row.path}
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                          {row.exits}
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                          {row.visitors}
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                          {duration(row.seconds)}
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                          {row.scroll === null ? '—' : `${row.scroll}%`}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              ) : (
                <Empty />
              )}
            </CardContent>
          </Card>
          <div className="space-y-5">
            <Counts
              title={m['admin.behavior.actions_title']()}
              total={data.visitors}
              rows={data.kinds
                .filter((row) => row.kind !== 'page_leave')
                .map((row) => ({
                  key: row.kind,
                  label: kindLabel(row.kind),
                  visitors: row.visitors,
                  note: m['admin.behavior.times']({ count: row.events }),
                }))}
            />
            <Counts
              title={m['admin.behavior.sections']()}
              total={data.visitors}
              rows={data.sections.map((row) => ({
                key: row.section,
                label: row.section,
                visitors: row.visitors,
              }))}
            />
          </div>
        </div>
      ) : null}

      <DataTable
        rowKey={(row) => row.id}
        data={visitors.data?.items ?? []}
        total={visitors.data?.total ?? 0}
        page={page}
        pageSize={PAGE_SIZE}
        onPageChange={setPage}
        loading={visitors.isFetching}
        onRefresh={() => visitors.refetch()}
        emptyText={m['admin.behavior.empty']()}
        search={draft}
        onSearchChange={(value) => {
          setDraft(value);
          setPage(1);
        }}
        searchPlaceholder={m['admin.behavior.search']()}
        toolbar={
          <select
            aria-label={m['admin.behavior.furthest']()}
            className="border-input bg-background h-9 rounded-md border px-3 text-sm"
            value={stage}
            onChange={(event) => {
              setStage(event.target.value);
              setPage(1);
            }}
          >
            <option value="">{m['admin.behavior.all_stages']()}</option>
            {behaviorStages
              .filter((value) => value !== 'browsed')
              .map((value) => (
                <option key={value} value={value}>
                  {stageLabel(value)}
                </option>
              ))}
          </select>
        }
        columns={[
          {
            header: m['admin.behavior.visitor'](),
            cell: (row) => (
              <div className="text-xs">
                <p className="font-medium">{row.id.slice(0, 8)}</p>
                <p className="text-muted-foreground mt-0.5 max-w-44 truncate">
                  {row.source} · {row.country || '—'}
                </p>
              </div>
            ),
          },
          {
            header: m['admin.behavior.furthest'](),
            cell: (row) => stageLabel(row.stage),
          },
          {
            header: m['admin.behavior.landing'](),
            cell: (row) => <Path value={row.landingPath} />,
          },
          {
            header: m['admin.behavior.last_page'](),
            cell: (row) => <Path value={row.lastPath} />,
          },
          {
            header: m['admin.behavior.actions'](),
            cell: (row) => `${row.actions} · ${duration(row.activeSeconds)}`,
          },
          {
            header: m['admin.behavior.last_active'](),
            cell: (row) => formatDateTime(row.lastSeenAt),
          },
          {
            header: '',
            cell: (row) => (
              <Button
                size="sm"
                variant="outline"
                onClick={() => setOpenId(row.id)}
              >
                {m['admin.behavior.view']()}
              </Button>
            ),
          },
        ]}
      />

      <TimelineDialog id={openId} onClose={() => setOpenId(null)} />
    </section>
  );
}

function Empty() {
  return (
    <p className="text-muted-foreground text-sm">
      {m['admin.behavior.empty']()}
    </p>
  );
}

function Path({ value }: { value: string }) {
  return (
    <span className="block max-w-40 truncate" title={value}>
      {value || '—'}
    </span>
  );
}

function Counts({
  title,
  total,
  rows,
}: {
  title: string;
  total: number;
  rows: { key: string; label: string; visitors: number; note?: string }[];
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
      </CardHeader>
      <CardContent>
        {rows.length ? (
          <ul className="max-h-72 space-y-2.5 overflow-auto pr-2 text-sm">
            {rows.map((row) => (
              <li key={row.key} className="flex items-baseline gap-3">
                <span className="min-w-0 flex-1 truncate">{row.label}</span>
                {row.note ? (
                  <span className="text-muted-foreground text-xs">
                    {row.note}
                  </span>
                ) : null}
                <span className="w-20 text-right tabular-nums">
                  {row.visitors}
                  <span className="text-muted-foreground ml-1.5 text-xs">
                    {total ? Math.round((row.visitors / total) * 100) : 0}%
                  </span>
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <Empty />
        )}
      </CardContent>
    </Card>
  );
}

function TimelineDialog({
  id,
  onClose,
}: {
  id: string | null;
  onClose: () => void;
}) {
  const query = useQuery({
    queryKey: ['admin-operations', 'visitor', id],
    enabled: !!id,
    queryFn: () =>
      apiGet<VisitorTimeline>(`/api/admin/operations/visitors/${id}`),
  });
  const visitor = query.data?.visitor;
  return (
    <Dialog open={!!id} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{m['admin.behavior.timeline']()}</DialogTitle>
          <DialogDescription>
            {visitor
              ? `${visitor.source} · ${visitor.country || '—'} · ${stageLabel(visitor.stage)} · ${duration(visitor.activeSeconds)}`
              : (id ?? '')}
          </DialogDescription>
        </DialogHeader>
        {query.isError ? (
          <p className="text-destructive text-sm">
            {m['admin.behavior.failed']()}
          </p>
        ) : null}
        {query.data?.truncated ? (
          <p className="text-muted-foreground text-xs">
            {m['admin.behavior.truncated']()}
          </p>
        ) : null}
        {query.data && !query.data.entries.length ? <Empty /> : null}
        <ol className="text-sm">
          {query.data?.entries.map((entry) => (
            <li
              key={entry.id}
              className="grid grid-cols-[9.5rem_1fr] gap-3 border-b py-2 last:border-0"
            >
              <time className="text-muted-foreground text-xs leading-5 tabular-nums">
                {formatDateTime(entry.at)}
              </time>
              <div className="min-w-0">
                <p
                  className={cn(
                    entry.kind === 'order_paid' &&
                      'font-semibold text-emerald-600 dark:text-emerald-400',
                    /error|failed|blocked/.test(entry.kind) &&
                      'text-destructive'
                  )}
                >
                  {kindLabel(entry.kind)}
                </p>
                <p className="text-muted-foreground mt-0.5 text-xs break-words">
                  {[
                    entry.path,
                    ...actionValues(entry.detail),
                    entry.seconds === null ? '' : duration(entry.seconds),
                    entry.scroll === null ? '' : `${entry.scroll}%`,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </p>
              </div>
            </li>
          ))}
        </ol>
      </DialogContent>
    </Dialog>
  );
}
