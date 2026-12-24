import { useRef, useState } from 'react';
import { Check, ChevronDown, Loader2, Sparkles, X } from 'lucide-react';

import { cn } from '@/lib/utils';
import {
  SampleCarousel,
  type SampleCarouselProps,
} from '@/components/landing/sample-carousel';
import { PaymentMarks, type PaymentMark } from '@/components/payment-marks';
import {
  Dialog,
  DialogClose,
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
  closeLabel: string;
  gallery: SampleCarouselProps;
  /** Payment methods shown under the pay button. */
  paymentMarks: PaymentMark[];
  paymentMarksLabel: string;
  paymentLabel: string;
  subscriptionNote: string;
  failureNote: string;
  moreLabel: string;
  backLabel: string;
  /** Guest-payment reassurance line under the plans. */
  note: string;
  /** The clip the plan counts are based on, e.g. "Wan 2.7 · 720p · 8s". */
  basis?: string;
  /** Offer to continue with a cheaper model. */
  suggestion?: { text: string; action: string; onSelect: () => void };
  plans: PaywallPlan[];
  /** Payment methods, the preferred one first. */
  providers: { id: Provider; label: string; card?: boolean }[];
  payLabel: (price: string, provider: string, card?: boolean) => string;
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
 * blocked by credits (or auth). Start with the lowest eligible pack.
 * Pure component; plans and copy arrive via props from the hero block.
 */
export function PaywallDialog<Provider extends string>({
  open,
  onOpenChange,
  title,
  closeLabel,
  gallery,
  paymentMarks,
  paymentMarksLabel,
  paymentLabel,
  subscriptionNote,
  failureNote,
  moreLabel,
  backLabel,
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
  const [showPacks, setShowPacks] = useState(false);
  const moreRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  // Cheapest pack that covers this generation unless the visitor picks another.
  const chosen = plans.find((plan) => plan.id === chosenId) ?? plans[0];

  function showSummary() {
    setShowPacks(false);
    dialogRef.current?.scrollTo(0, 0);
    moreRef.current?.focus({ preventScroll: true });
  }

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      onOpenChangeComplete={(visible) => {
        if (!visible) {
          setShowPacks(false);
          setChosenId('');
        }
      }}
    >
      <DialogContent
        ref={dialogRef}
        showCloseButton={false}
        data-paywall=""
        className="max-h-[calc(100dvh-1rem)] max-w-[calc(100%-1.5rem)] gap-0 overflow-y-auto overscroll-contain rounded-[26px] bg-[var(--sv-card)] px-4 pt-5 pb-3 text-[var(--sv-ink)] shadow-2xl ring-0 sm:max-w-[420px] sm:px-6 sm:pt-6 sm:pb-4"
      >
        <DialogHeader className="gap-1.5 pr-9 text-left">
          <DialogTitle className="text-[clamp(21px,6.5vw,27px)] leading-tight font-bold tracking-[-0.04em] text-[var(--sv-ink)]">
            {title}
          </DialogTitle>
          <DialogDescription
            aria-live="polite"
            className="text-[14px] font-medium text-[var(--sv-soft)]"
          >
            {basis}
          </DialogDescription>
        </DialogHeader>
        <DialogClose
          aria-label={closeLabel}
          className="absolute top-3 right-2 grid size-11 place-items-center rounded-full focus-visible:outline-2 focus-visible:outline-[var(--sv-iris)] sm:top-4 sm:right-4"
        >
          <span className="grid size-8 place-items-center rounded-full bg-[var(--sv-ink)]/[0.07] text-[var(--sv-soft)] hover:bg-[var(--sv-ink)]/15">
            <X size={19} aria-hidden />
          </span>
        </DialogClose>
        {showPacks ? (
          <div className="mt-4 flex min-w-0 flex-col gap-3">
            {plans.map((plan) => {
              const selected = plan.id === chosen?.id;
              return (
                <button
                  key={plan.id}
                  type="button"
                  autoFocus={selected}
                  aria-pressed={selected}
                  aria-label={`${plan.name}, ${plan.price}, ${plan.headline}, ${plan.detail}${plan.unit ? `, ${plan.unit}` : ''}`}
                  disabled={!!processingProvider}
                  onClick={() => {
                    setChosenId(plan.id);
                    onPlanSelect?.(plan.id);
                    showSummary();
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
                    {selected && <Check size={14} strokeWidth={2} />}
                  </span>
                  <span className="shrink-0">
                    <span
                      className={cn(
                        'sv-display block text-[20px] leading-tight tabular-nums [--sv-display-weight:350] sm:text-[26px]',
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
            {suggestion && (
              <button
                type="button"
                disabled={!!processingProvider}
                onClick={() => {
                  suggestion.onSelect();
                  setChosenId('');
                  showSummary();
                }}
                className="flex min-h-12 w-full items-center justify-between gap-3 rounded-[20px] bg-[var(--sv-tint)] px-4 py-2.5 text-left text-[14px] leading-snug font-medium text-[var(--sv-ink)] transition-opacity hover:opacity-85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--sv-iris)] disabled:opacity-60"
              >
                {suggestion.text}
                <span className="shrink-0 font-semibold text-[var(--sv-iris)] underline underline-offset-4">
                  {suggestion.action}
                </span>
              </button>
            )}
          </div>
        ) : (
          <>
            <SampleCarousel key={gallery.samples[0].src} {...gallery} />
            {chosen && (
              <div
                aria-live="polite"
                className="flex items-center justify-between gap-2 border-b border-[var(--sv-line)] py-3.5"
              >
                <div>
                  <p className="text-[21px] leading-tight font-bold tracking-tight">
                    {chosen.headline}
                  </p>
                  <p className="mt-0.5 text-sm text-[var(--sv-soft)]">
                    {paymentLabel}
                  </p>
                </div>
                <span className="text-[30px] leading-tight font-normal tracking-[-0.03em] tabular-nums">
                  {chosen.price}
                </span>
              </div>
            )}
            <ul className="mt-3 grid gap-1.5 text-sm">
              {[subscriptionNote, failureNote].map((item) => (
                <li className="flex items-start gap-2" key={item}>
                  <Check
                    className="mt-0.5 shrink-0 text-emerald-600 dark:text-emerald-400"
                    size={16}
                    strokeWidth={2}
                    aria-hidden
                  />
                  {item}
                </li>
              ))}
            </ul>

            {/* Optional delivery address: where the finished media is sent */}
            {showEmail && (
              <label
                data-clarity-mask="true"
                className="mt-4 block text-[13px] font-medium"
              >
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
              <div className="mt-4 flex flex-col gap-2.5">
                {providers.map((provider, index) => (
                  <button
                    key={provider.id}
                    type="button"
                    disabled={!!processingProvider}
                    onClick={() => onCheckout(chosen.id, provider.id)}
                    className={cn(
                      'inline-flex w-full items-center justify-center gap-2 rounded-2xl px-3 py-2 font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--sv-iris)] disabled:cursor-wait disabled:opacity-60',
                      index === 0
                        ? 'min-h-[50px] bg-[var(--sv-iris-strong)] text-[17px] text-[var(--sv-cta-fg)] hover:bg-[var(--sv-iris-deep)]'
                        : 'min-h-11 text-base ring-1 ring-[var(--sv-line)] hover:bg-[var(--sv-ink)]/[0.05]'
                    )}
                  >
                    {processingProvider === provider.id ? (
                      <Loader2
                        size={16}
                        className="shrink-0 animate-spin"
                        aria-hidden
                      />
                    ) : (
                      index === 0 && (
                        <Sparkles size={18} className="shrink-0" aria-hidden />
                      )
                    )}
                    {index === 0 && !chosen.providerPrices?.[provider.id]
                      ? payLabel(chosen.price, provider.label, provider.card)
                      : payWithLabel(
                          provider.label,
                          chosen.providerPrices?.[provider.id]
                        )}
                  </button>
                ))}
                <PaymentMarks marks={paymentMarks} label={paymentMarksLabel} />
              </div>
            )}
          </>
        )}
        {(plans.length > 1 || suggestion) && (
          <button
            ref={moreRef}
            type="button"
            disabled={!!processingProvider}
            aria-expanded={showPacks}
            onClick={() => {
              setShowPacks(!showPacks);
              dialogRef.current?.scrollTo(0, 0);
            }}
            className="mt-1 inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl text-sm font-medium text-[var(--sv-soft)] hover:text-[var(--sv-ink)] focus-visible:outline-2 focus-visible:outline-[var(--sv-iris)]"
          >
            {showPacks ? backLabel : moreLabel}
            <ChevronDown
              size={16}
              className={cn(showPacks && 'rotate-180')}
              aria-hidden
            />
          </button>
        )}
        <p className="text-center text-xs leading-relaxed text-balance text-[var(--sv-soft)]">
          {note}
        </p>
      </DialogContent>
    </Dialog>
  );
}
