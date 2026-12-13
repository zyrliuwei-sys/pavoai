import { useState } from 'react';
import { Check, Loader2, Mail, Sparkles } from 'lucide-react';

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
  name: string;
  price: string;
  interval?: string;
  description?: string;
  featured?: boolean;
  /** Up to three short feature lines shown under the plan name. */
  featureLabels: string[];
}

export interface PaywallDialogProps<Provider extends string> {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  /** Guest-payment reassurance line under the plans. */
  note: string;
  plans: PaywallPlan[];
  /** Payment methods, the preferred one first. */
  providers: { id: Provider; label: string }[];
  payLabel: (price: string, provider: string) => string;
  payWithLabel: (provider: string) => string;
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
  /** A free way forward for visitors who are not ready to pay. */
  freeOption?: { label: string; hint: string; onSelect: () => void };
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
  freeOption,
}: PaywallDialogProps<Provider>) {
  const [chosenId, setChosenId] = useState('');
  // Cheapest pack that covers this generation unless the visitor picks another.
  const chosen = plans.find((plan) => plan.id === chosenId) ?? plans[0];
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="border-white/10 bg-[#1b1a18] sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-white">
            <Sparkles
              size={16}
              className="text-[var(--sv-iris-bright)]"
              aria-hidden
            />
            {title}
          </DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>

        {/* Optional delivery address — where the finished media is sent */}
        {showEmail && (
          <label className="mt-3 block">
            <span className="flex items-center gap-1.5 text-[12.5px] font-medium text-white/80">
              <Mail
                size={13}
                className="text-[var(--sv-iris-bright)]"
                aria-hidden
              />
              {emailLabel}
            </span>
            <Input
              type="email"
              value={email}
              placeholder={emailPlaceholder}
              onChange={(e) => onEmailChange(e.target.value)}
              className="mt-1.5 h-10 rounded-xl border-white/15 bg-white/[0.05] text-[13.5px] text-white placeholder:text-white/35 focus-visible:ring-[var(--sv-iris)]"
            />
          </label>
        )}

        <div className="mt-2 flex flex-col gap-2.5">
          {plans.map((plan) => {
            const selected = plan.id === chosen?.id;
            return (
              <button
                key={plan.id}
                type="button"
                aria-pressed={selected}
                disabled={!!processingProvider}
                onClick={() => {
                  setChosenId(plan.id);
                  onPlanSelect?.(plan.id);
                }}
                className={cn(
                  'group relative rounded-2xl p-4 text-left ring-1 transition-all',
                  'bg-white/[0.04] ring-white/10 hover:bg-white/[0.07] hover:ring-[var(--sv-iris)]/50',
                  selected &&
                    'bg-[var(--sv-iris-strong)]/15 ring-2 ring-[var(--sv-iris-bright)] hover:ring-[var(--sv-iris-bright)]'
                )}
              >
                <div className="flex items-baseline justify-between gap-3">
                  <div className="min-w-0">
                    <p className="flex items-center gap-2 text-[14px] font-semibold text-white">
                      {plan.name}
                      {plan.featured && (
                        <span className="rounded-full bg-[var(--sv-iris-strong)] px-1.5 py-0.5 text-[10px] font-medium tracking-wide text-[var(--sv-cta-fg)] uppercase">
                          ★
                        </span>
                      )}
                    </p>
                    {plan.description && (
                      <p className="mt-0.5 truncate text-[12px] text-white/55">
                        {plan.description}
                      </p>
                    )}
                  </div>
                  <p className="shrink-0 text-[18px] font-semibold text-white">
                    {plan.price}
                    {plan.interval && (
                      <span className="ml-0.5 text-[11px] font-normal text-white/50">
                        /{plan.interval}
                      </span>
                    )}
                  </p>
                </div>
                <ul className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1">
                  {plan.featureLabels.slice(0, 3).map((label) => (
                    <li
                      key={label}
                      className="flex items-center gap-1 text-[11.5px] text-white/65"
                    >
                      <Check
                        size={11}
                        className="text-[var(--sv-iris-bright)]"
                        aria-hidden
                      />
                      {label}
                    </li>
                  ))}
                </ul>
              </button>
            );
          })}
        </div>

        {chosen && (
          <div className="mt-1 flex flex-col gap-2 sm:flex-row">
            {providers.map((provider, index) => (
              <button
                key={provider.id}
                type="button"
                disabled={!!processingProvider}
                onClick={() => onCheckout(chosen.id, provider.id)}
                className={cn(
                  'inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-full px-4 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--sv-iris-bright)] disabled:cursor-wait disabled:opacity-60',
                  index === 0
                    ? 'bg-[var(--sv-iris-strong)] text-[var(--sv-cta-fg)] hover:bg-[var(--sv-iris-deep)]'
                    : 'text-white ring-1 ring-white/25 hover:bg-white/[0.06]'
                )}
              >
                {processingProvider === provider.id && (
                  <Loader2 size={15} className="animate-spin" aria-hidden />
                )}
                {index === 0
                  ? payLabel(chosen.price, provider.label)
                  : payWithLabel(provider.label)}
              </button>
            ))}
          </div>
        )}

        {freeOption && (
          <button
            type="button"
            disabled={!!processingProvider}
            onClick={freeOption.onSelect}
            className="mt-1 w-full rounded-2xl px-4 py-3 text-center ring-1 ring-white/20 transition-colors hover:bg-white/[0.06] focus-visible:outline-2 focus-visible:outline-[var(--sv-iris-bright)] disabled:opacity-60"
          >
            <span className="block text-sm font-semibold text-[var(--sv-iris-bright)]">
              {freeOption.label}
            </span>
            <span className="mt-0.5 block text-xs leading-relaxed text-white/65">
              {freeOption.hint}
            </span>
          </button>
        )}

        <p className="mt-3 text-center text-[11.5px] leading-relaxed text-white/45">
          {note}
        </p>
      </DialogContent>
    </Dialog>
  );
}
