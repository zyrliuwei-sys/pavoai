'use client';

import {
  useEffect,
  useRef,
  useState,
  type ComponentType,
  type SVGProps,
} from 'react';
import { useMutation } from '@tanstack/react-query';
import { Check } from 'lucide-react';

import { apiPost } from '@/lib/api-client';
import { track } from '@/lib/track';
import { cn } from '@/lib/utils';
import { m } from '@/paraglide/messages.js';
import { getLocale } from '@/paraglide/runtime.js';
import { PaymentMarks, type PaymentMark } from '@/components/payment-marks';
import { Button } from '@/components/ui/button';

type IconComponent = ComponentType<SVGProps<SVGSVGElement>>;

export type PricingFeature =
  string | { icon?: IconComponent; label: string; tooltip?: string };

export interface PricingPlan {
  id: string;
  name: string;
  description?: string;
  price: string;
  /** Actual amount due, before converting an annual price to a monthly display. */
  checkoutPrice?: string;
  billingNote?: string;
  originalPrice?: string;
  currency?: string;
  interval?: string;
  featured?: boolean;
  badge?: string;
  features: PricingFeature[];
  buttonText?: string;
  productId?: string;
  productName?: string;
  paymentProvider?: string;
  priceInCents?: number;
  /** The amount behind `price` when it isn't `priceInCents`, e.g. in CNY. */
  shown?: { cents: number; currency: string };
  credits?: number;
  creditsValidDays?: number;
  plan?: {
    name: string;
    interval: string;
    intervalCount: number;
  };
}

export interface PricingGroup {
  key: string;
  label: string;
  plans: PricingPlan[];
}

export function PricingTable({
  groups,
  onCheckout,
  initialGroup,
  onView,
  paymentMarks,
}: {
  groups: PricingGroup[];
  onCheckout?: (plan: PricingPlan) => void | Promise<unknown>;
  initialGroup?: string;
  onView?: () => void;
  /** Payment methods shown under each buy button. */
  paymentMarks?: PaymentMark[];
}) {
  const [activeGroup, setActiveGroup] = useState(groups[0]?.key || '');
  const [loadingId, setLoadingId] = useState<string | null>(null);
  const startingCheckout = useRef(false);
  const touched = useRef(false);
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (
      initialGroup &&
      !touched.current &&
      groups.some((g) => g.key === initialGroup)
    )
      setActiveGroup(initialGroup);
  }, [initialGroup, groups]);
  useEffect(() => {
    if (!root.current || !onView) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting && entry.intersectionRatio >= 0.2) {
          onView();
          observer.disconnect();
        }
      },
      { threshold: 0.2 }
    );
    observer.observe(root.current);
    return () => observer.disconnect();
  }, [onView]);

  const currentGroup = groups.find((g) => g.key === activeGroup) || groups[0];

  const checkoutMutation = useMutation({
    mutationFn: (plan: PricingPlan) =>
      apiPost<{ checkout_url?: string }>('/api/payment/checkout', {
        product_id: plan.productId,
        product_name: plan.productName || plan.name,
        plan_name: plan.plan?.name || plan.name,
        price: plan.priceInCents,
        currency: plan.currency || 'usd',
        type: plan.plan ? 'subscription' : 'one-time',
        description: plan.name,
        plan: plan.plan,
        credits: plan.credits,
        credits_valid_days: plan.creditsValidDays,
        payment_provider: plan.paymentProvider || 'stripe',
        // Land on the order list so the user sees the payment they just made,
        // in the language they paid in.
        redirect: '/settings/payments',
        locale: getLocale(),
      }),
    onSuccess: (data) => {
      if (data?.checkout_url) {
        window.location.href = data.checkout_url;
      }
    },
    onSettled: () => {
      setLoadingId(null);
    },
  });

  async function handleCheckout(plan: PricingPlan) {
    if (startingCheckout.current) return;
    // Shows in the admin user timeline; ignored for signed-out visitors.
    track('plan_selected', {
      plan: plan.id,
      product: plan.productId ?? null,
      interval: plan.plan?.interval ?? plan.interval ?? null,
    });
    if (onCheckout) {
      startingCheckout.current = true;
      setLoadingId(plan.id);
      try {
        await onCheckout(plan);
      } catch {
        // The checkout hook reports its provider error to the visitor.
      } finally {
        startingCheckout.current = false;
        setLoadingId(null);
      }
      return;
    }

    if (!plan.productId || !plan.priceInCents) return;

    setLoadingId(plan.id);
    checkoutMutation.mutate(plan);
  }

  return (
    <div ref={root} className="space-y-10">
      {/* Group tabs — pill toggle */}
      {groups.length > 1 && (
        <div className="flex">
          <div className="bg-card inline-flex items-center rounded-full p-1">
            {groups.map((group) => (
              <button
                key={group.key}
                type="button"
                aria-pressed={activeGroup === group.key}
                onClick={() => {
                  touched.current = true;
                  setActiveGroup(group.key);
                }}
                className={cn(
                  'focus-visible:ring-ring focus-visible:ring-offset-muted min-h-10 rounded-full px-5 text-sm font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-offset-2',
                  activeGroup === group.key
                    ? 'bg-foreground text-background'
                    : 'text-foreground/80 hover:text-foreground'
                )}
              >
                {group.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Plans grid */}
      <div
        className={cn(
          'grid items-start gap-4',
          currentGroup?.plans.length === 2
            ? 'max-w-4xl sm:grid-cols-2'
            : currentGroup?.plans.length === 3
              ? 'sm:grid-cols-2 lg:grid-cols-3'
              : 'sm:grid-cols-2 lg:grid-cols-4'
        )}
      >
        {currentGroup?.plans.map((plan) => (
          <div
            key={plan.id}
            className={cn(
              'relative flex h-full flex-col rounded-[28px] p-7',
              plan.featured
                ? 'sv-space sv-space-quiet text-white'
                : 'bg-card text-card-foreground'
            )}
          >
            {/* Plan name */}
            {plan.name && (
              <p className="mb-3 text-base font-semibold">{plan.name}</p>
            )}

            {/* Price */}
            <div className="mb-2 flex items-baseline gap-1">
              <span className="sv-display text-[clamp(2rem,1.6rem+1vw,2.75rem)] leading-none [--sv-display-weight:300]">
                {plan.price}
              </span>
              {plan.interval && (
                <span className="text-sm opacity-80">/{plan.interval}</span>
              )}
            </div>
            {plan.originalPrice && (
              <span className="mb-1 text-sm line-through opacity-80">
                {plan.originalPrice}
              </span>
            )}
            {plan.billingNote && (
              <p className="mb-4 text-sm opacity-80">{plan.billingNote}</p>
            )}

            {/* Description */}
            {plan.description && (
              <p className="mb-8 text-sm opacity-80">{plan.description}</p>
            )}

            {/* CTA — full-width pill */}
            <Button
              variant={plan.featured ? 'secondary' : 'default'}
              className={cn(
                'mt-auto h-12 w-full rounded-full text-[15px] font-semibold',
                plan.featured &&
                  'bg-[var(--sv-iris-strong)] text-[var(--sv-cta-fg)] hover:bg-[var(--sv-iris-bright)] hover:text-[var(--sv-cta-fg)]'
              )}
              onClick={() => handleCheckout(plan)}
              disabled={loadingId !== null}
            >
              {loadingId === plan.id
                ? m['common.pricing.processing']()
                : plan.buttonText || m['common.pricing.get_started']()}
            </Button>
            {paymentMarks && (
              <PaymentMarks
                className="mt-3"
                marks={paymentMarks}
                label={m['common.pricing.accepted_methods']()}
              />
            )}

            {/* Features */}
            <ul className="mt-8 space-y-3">
              {plan.features.map((feature, i) => {
                const isObj = typeof feature !== 'string';
                const Icon: IconComponent = (isObj && feature.icon) || Check;
                const label = isObj ? feature.label : feature;
                return (
                  <li key={i} className="flex items-center gap-2.5 text-sm">
                    <Icon className="size-4 shrink-0 opacity-80" />
                    <span className="opacity-95">{label}</span>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </div>
    </div>
  );
}
