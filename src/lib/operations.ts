import { z } from 'zod';

export const pricingGroupSchema = z.enum(['monthly', 'yearly', 'lifetime']);
export type OperationsPricingGroup = z.infer<typeof pricingGroupSchema>;
export const operationsEventSchema = z.enum([
  'page_view',
  'generate_clicked',
  'pricing_viewed',
  'paywall_viewed',
  'plan_selected',
  'auth_redirect',
  'provider_selected',
  'checkout_attempted',
  'checkout_error',
]);
export type OperationsEvent = z.infer<typeof operationsEventSchema>;

/** Everything a visitor can do on the way from landing to paying. */
export const behaviorKinds = [
  ...operationsEventSchema.options,
  'page_leave',
  'section_viewed',
  'link_clicked',
  'prompt_started',
  'example_used',
  'mode_switched',
  'model_selected',
  'free_image_chosen',
  'generate_blocked',
  'generation_started',
  'generation_completed',
  'generation_failed',
  'result_downloaded',
  'paywall_closed',
  'paywall_sample_played',
  'paywall_sample_switched',
  'provider_closed',
  'checkout_redirected',
  'checkout_returned',
  'checkout_canceled',
  'auth_submitted',
  'auth_error',
  'support_opened',
] as const;
export type BehaviorKind = (typeof behaviorKinds)[number];

// Codes only: no spaces and no "@", so prompts and emails cannot fit.
const code = z.string().regex(/^[\w.:-]{1,60}$/);
export const behaviorDetailSchema = z
  .object({
    mode: code.optional(),
    model: code.optional(),
    sample: z
      .string()
      .regex(/^[1-3]$/)
      .optional(),
    quality: z
      .string()
      .regex(/^\d{3,4}p$/)
      .optional(),
    duration: z
      .string()
      .regex(/^\d{1,2}$/)
      .optional(),
    fast: z.enum(['yes', 'no']).optional(),
    // Displayed amount in minor units, never trusted to settle an order.
    amount: z
      .string()
      .regex(/^\d{1,9}$/)
      .optional(),
    currency: z
      .string()
      .regex(/^[a-z]{3}$/i)
      .optional(),
    plan: code.optional(),
    provider: code.optional(),
    section: code.optional(),
    method: code.optional(),
    reason: code.optional(),
    from: code.optional(),
    target: z
      .string()
      .regex(/^[\w./:-]{1,120}$/)
      .optional(),
  })
  .strict();
export type BehaviorDetail = z.infer<typeof behaviorDetailSchema>;

export const BEHAVIOR_BATCH = 20;
export const behaviorBatchSchema = z
  .object({
    events: z
      .array(
        z
          .object({
            id: z.string().regex(/^[\da-f-]{36}$/i),
            kind: z.enum(behaviorKinds),
            path: z.string().max(190).startsWith('/'),
            detail: behaviorDetailSchema.optional(),
            seconds: z.number().int().min(0).max(1800).optional(),
            scroll: z.number().int().min(0).max(100).optional(),
            /** How long ago it happened, in ms. The server owns the clock. */
            age: z.number().int().min(0).max(600000),
          })
          .strict()
      )
      .min(1)
      .max(BEHAVIOR_BATCH),
  })
  .strict();
export type BehaviorEvent = z.infer<
  typeof behaviorBatchSchema
>['events'][number];

/** How far a visitor got, in order. */
export const behaviorStages = [
  'browsed',
  'generate_clicked',
  'generated',
  'price_seen',
  'plan_selected',
  'provider_selected',
  'checkout',
  'paid',
] as const;
export type BehaviorStage = (typeof behaviorStages)[number];

export interface VisitorRow {
  id: string;
  userId: string | null;
  source: string;
  country: string;
  landingPath: string;
  lastPath: string;
  stage: BehaviorStage;
  actions: number;
  activeSeconds: number;
  createdAt: string;
  lastSeenAt: string;
}
export interface BehaviorSummary {
  installed: boolean;
  visitors: number;
  exits: {
    path: string;
    exits: number;
    visitors: number;
    seconds: number;
    scroll: number | null;
  }[];
  kinds: { kind: BehaviorKind; visitors: number; events: number }[];
  sections: { section: string; visitors: number }[];
}
export interface VisitorTimeline {
  visitor: VisitorRow;
  truncated: boolean;
  entries: {
    id: string;
    at: string;
    kind: string;
    path: string;
    detail: Record<string, string>;
    seconds: number | null;
    scroll: number | null;
  }[];
}

export const experimentInputSchema = z
  .object({
    name: z.string().trim().min(2).max(100),
    hypothesis: z.string().trim().min(5).max(1000),
    controlGroup: pricingGroupSchema,
    variantGroup: pricingGroupSchema,
    minVisitors: z.coerce.number().int().min(50).max(10000),
  })
  .strict()
  .refine((v) => v.controlGroup !== v.variantGroup, {
    message: 'Choose two different layouts',
    path: ['variantGroup'],
  });

export type ExperimentInput = z.infer<typeof experimentInputSchema>;
export interface OperationsBootstrap {
  enabled: boolean;
  defaultGroup: OperationsPricingGroup;
  assignment?: {
    id: string;
    variant: 'A' | 'B';
    group: OperationsPricingGroup;
  };
}

/** Asia/Shanghai has no DST. Both comparison windows end at the same clock time. */
export function operationsWindows(now = new Date()) {
  const day = 86400000;
  const start =
    Math.floor((now.getTime() + 8 * 3600000) / day) * day - 8 * 3600000;
  return {
    from: new Date(start),
    to: now,
    previousFrom: new Date(start - day),
    previousTo: new Date(now.getTime() - day),
  };
}

export interface OperationsVariantResult {
  variant: 'A' | 'B';
  group: string;
  visitors: number;
  buyers: number;
  revenue: number;
  revenuePerVisitor: number;
  conversionRate: number | null;
}

/** Observed revenue per exposed visitor. No statistical certainty is invented. */
export function leadingVariant(
  rows: OperationsVariantResult[],
  minimum: number
) {
  if (rows.length !== 2 || rows.some((r) => r.visitors < minimum)) return null;
  if (rows[0].revenuePerVisitor === rows[1].revenuePerVisitor) return null;
  return [...rows].sort((a, b) => b.revenuePerVisitor - a.revenuePerVisitor)[0];
}

export function formatOpsMoney(amount: number, currency: string) {
  const formatter = new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: currency.toUpperCase(),
  });
  const digits = formatter.resolvedOptions().maximumFractionDigits ?? 2;
  return formatter.format(amount / 10 ** digits);
}

export interface OperationsReport {
  installed: boolean;
  snapshots: { id: string; data: string; createdAt: string }[];
  generatedAt: string;
  timezone: string;
  cohort: { from: string; to: string; days: number; build: string | null };
  control: { enabled: boolean; hourly: boolean; defaultGroup: string };
  window: {
    from: string;
    to: string;
    previousFrom: string;
    previousTo: string;
  };
  current: { currency: string; amount: number; orders: number }[];
  previous: { currency: string; amount: number; orders: number }[];
  health: {
    completed: number;
    failed: number;
    pending: number;
    rate: number | null;
  };
  pendingUsers: number;
  openTickets: number;
  funnel: { kind: string; count: number }[];
  diagnostics: { kind: string; count: number }[];
  breakdowns: Record<
    'source' | 'country' | 'landingPath' | 'buildId',
    {
      value: string;
      visitors: number;
      signups: number;
      checkouts: number;
      buyers: number;
      usdRevenue: number;
    }[]
  >;
  builds: string[];
  experiments: {
    id: string;
    name: string;
    hypothesis: string;
    status: string;
    minVisitors: number;
    rows: OperationsVariantResult[];
    leader: OperationsVariantResult | null;
  }[];
  logs: {
    id: string;
    action: string;
    detail: string;
    createdAt: string;
    experimentId: string | null;
  }[];
  visitors: {
    id: string;
    source: string;
    country: string;
    landingPath: string;
    buildId: string;
    buildLabel: string;
    priceSnapshotId: string;
    excluded: boolean;
    createdAt: string;
  }[];
}
