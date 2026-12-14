import { useRef, useState } from 'react';
import { Check, Loader2 } from 'lucide-react';

import { cn } from '@/lib/utils';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';

export interface PaywallPlan {
  id: string;
  /** Read out with the price; the row itself shows no plan name. */
  name: string;
  price: string;
  /** Prices by payment method, where they differ from `price`. */
  providerPrices?: Record<string, string | undefined>;
  /** Short tag on the recommended pack. */
  badge?: string;
  /** What the price buys, e.g. "3 × 5s video". */
  headline: string;
  /** Small line under the price, e.g. "24,000 credits". */
  detail: string;
  /** Small line under the headline, e.g. "$6.63 each". */
  unit?: string;
}

export interface PaywallDialogProps<Provider extends string> {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  /** Guest-payment reassurance line under the plans. */
  note: string;
  /** The clip the plan counts are based on, e.g. "Wan 2.7 · 720p · 8s". */
  basis?: string;
  /** Offer to continue with a cheaper model. */
  suggestion?: { text: string; action: string; onSelect: () => void };
  plans: PaywallPlan[];
  /** Payment methods, the preferred one first. */
  providers: { id: Provider; label: string }[];
  payLabel: (price: string, provider: string) => string;
  payWithLabel: (provider: string, price?: string) => string;
  onPlanSelect?: (planId: string) => void;
  onCheckout: (planId: string, provider: Provider) => void;
  /** Method whose checkout is starting (shows a spinner on its button). */
  processingProvider?: Provider | null;
  /** Optional delivery address: the finished media is mailed there. */
  showEmail?: boolean;
  emailLabel: string;
  emailPlaceholder: string;
  email: string;
  onEmailChange: (value: string) => void;
}

/**
 * The landing generator's paywall: opened when a visitor's generation is
 * blocked by credits (or auth) — no error surface, just pick a plan and pay.
 * Pure component; plans and copy arrive via props from the hero block.
 */
export function PaywallDialog<Provider extends string>({
  open,
  onOpenChange,
  title,
  description,
  note,
  basis,
  suggestion,
  plans,
  providers,
  payLabel,
  payWithLabel,
  onPlanSelect,
  onCheckout,
  processingProvider,
  showEmail = true,
  emailLabel,
  emailPlaceholder,
  email,
  onEmailChange,
}: PaywallDialogProps<Provider>) {
  const [chosenId, setChosenId] = useState('');
  const plansRef = useRef<HTMLDivElement>(null);
  // Cheapest pack that covers this generation unless the visitor picks another.
  const chosen = plans.find((plan) => plan.id === chosenId) ?? plans[0];
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[calc(100dvh-1rem)] gap-0 overflow-y-auto rounded-[28px] bg-[var(--sv-card)] p-5 text-[var(--sv-ink)] sm:max-w-[420px] sm:p-7">
        <DialogHeader className="gap-1 pr-8 text-left">
          <DialogTitle className="sv-display text-[26px] leading-tight text-[var(--sv-ink)]">
            {title}
          </DialogTitle>
          <DialogDescription className="text-[15px] text-[var(--sv-soft)]">
            {description}
          </DialogDescription>
        </DialogHeader>

        {basis && (
          <p
            aria-live="polite"
            className="mt-4 text-[14px] font-semibold text-[var(--sv-ink)]"
          >
            {basis}
          </p>
        )}

        <div
          ref={plansRef}
          className={cn(
            'flex min-w-0 flex-col gap-3',
            basis ? 'mt-3.5' : 'mt-5'
          )}
        >
          {plans.map((plan) => {
            const selected = plan.id === chosen?.id;
            return (
              <button
                key={plan.id}
                type="button"
                aria-pressed={selected}
                aria-label={`${plan.name}, ${plan.price}, ${plan.headline}, ${plan.detail}${plan.unit ? `, ${plan.unit}` : ''}`}
                disabled={!!processingProvider}
                onClick={() => {
                  setChosenId(plan.id);
                  onPlanSelect?.(plan.id);
                }}
                className={cn(
                  'relative flex min-h-[68px] w-full items-center gap-2.5 rounded-[20px] px-3 py-2.5 text-left ring-1 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--sv-iris)] sm:px-3.5',
                  selected
                    ? 'bg-[var(--sv-iris)]/10 ring-2 ring-[var(--sv-iris)]'
                    : 'ring-[var(--sv-line)] hover:bg-[var(--sv-ink)]/[0.04]'
                )}
              >
                <span
                  className={cn(
                    'flex size-6 shrink-0 items-center justify-center rounded-full',
                    selected
                      ? 'bg-[var(--sv-iris-strong)] text-[var(--sv-cta-fg)]'
                      : 'ring-1 ring-[var(--sv-soft)]/60 ring-inset'
                  )}
                  aria-hidden
                >
                  {selected && <Check size={14} strokeWidth={3} />}
                </span>
                <span className="shrink-0">
                  <span
                    className={cn(
                      'sv-display block text-[20px] leading-tight tabular-nums sm:text-[26px]',
                      selected && 'text-[var(--sv-iris)]'
                    )}
                  >
                    {plan.price}
                  </span>
                  <span className="mt-0.5 block text-[13px] text-[var(--sv-soft)]">
                    {plan.detail}
                  </span>
                </span>
                {plan.badge && (
                  <span className="absolute -top-2.5 left-11 rounded-full bg-[var(--sv-iris-strong)] px-2.5 py-0.5 text-[11px] leading-4 font-semibold text-[var(--sv-cta-fg)]">
                    {plan.badge}
                  </span>
                )}
                <span className="ml-auto min-w-0 text-right">
                  <span className="block text-[14px] leading-snug font-semibold sm:text-[16px]">
                    {plan.headline}
                  </span>
                  {plan.unit && (
                    <span className="mt-0.5 block text-[13px] text-[var(--sv-soft)]">
                      {plan.unit}
                    </span>
                  )}
                </span>
              </button>
            );
          })}
        </div>

        {suggestion && (
          <button
            type="button"
            disabled={!!processingProvider}
            onClick={() => {
              suggestion.onSelect();
              // This button goes away, so keep focus inside the panel.
              plansRef.current?.querySelector('button')?.focus();
            }}
            className="mt-3 flex min-h-12 w-full items-center justify-between gap-3 rounded-[20px] bg-[var(--sv-tint)] px-4 py-2.5 text-left text-[14px] leading-snug font-medium text-[var(--sv-ink)] transition-opacity hover:opacity-85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--sv-iris)] disabled:opacity-60"
          >
            {suggestion.text}
            <span className="shrink-0 font-semibold text-[var(--sv-iris)] underline underline-offset-4">
              {suggestion.action}
            </span>
          </button>
        )}

        {/* Optional delivery address: where the finished media is sent */}
        {showEmail && (
          <label className="mt-4 block text-[13px] font-medium">
            {emailLabel}
            <Input
              type="email"
              value={email}
              placeholder={emailPlaceholder}
              onChange={(e) => onEmailChange(e.target.value)}
              className="mt-1.5 h-11 rounded-full border-[var(--sv-line)] bg-transparent px-4 text-base text-[var(--sv-ink)] placeholder:text-[var(--sv-soft)] focus-visible:ring-[var(--sv-iris)]"
            />
          </label>
        )}

        {chosen && (
          <div className="mt-5 flex flex-col gap-2">
            {providers.map((provider, index) => (
              <button
                key={provider.id}
                type="button"
                disabled={!!processingProvider}
                onClick={() => onCheckout(chosen.id, provider.id)}
                className={cn(
                  'inline-flex w-full items-center justify-center gap-2 rounded-full px-4 font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--sv-iris)] disabled:cursor-wait disabled:opacity-60',
                  index === 0
                    ? 'min-h-14 bg-[var(--sv-iris-strong)] text-[17px] text-[var(--sv-cta-fg)] hover:bg-[var(--sv-iris-deep)]'
                    : 'min-h-11 text-[15px] ring-1 ring-[var(--sv-line)] hover:bg-[var(--sv-ink)]/[0.05]'
                )}
              >
                {processingProvider === provider.id && (
                  <Loader2 size={16} className="animate-spin" aria-hidden />
                )}
                {index === 0 && !chosen.providerPrices?.[provider.id]
                  ? payLabel(chosen.price, provider.label)
                  : payWithLabel(
                      provider.label,
                      chosen.providerPrices?.[provider.id]
                    )}
              </button>
            ))}
          </div>
        )}

        <p className="mt-4 text-center text-[13px] leading-relaxed text-[var(--sv-soft)]">
          {note}
        </p>
      </DialogContent>
    </Dialog>
  );
}
