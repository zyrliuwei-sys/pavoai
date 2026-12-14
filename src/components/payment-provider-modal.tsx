'use client';

import { CreditCard, Loader2 } from 'lucide-react';

import { m } from '@/paraglide/messages.js';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

export type PaymentProvider =
  'stripe' | 'creem' | 'paypal' | 'alipay' | 'wechat';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  providers: PaymentProvider[];
  loadingProvider?: PaymentProvider | null;
  onSelect: (provider: PaymentProvider) => void;
  planName?: string;
  price?: string;
  /** Replaces a method's default label when it returns one. */
  labelFor?: (provider: PaymentProvider) => string | undefined;
}

const providerNames: Record<PaymentProvider, string> = {
  stripe: 'Stripe',
  creem: 'Creem',
  paypal: 'PayPal',
  alipay: 'Alipay',
  wechat: 'WeChat Pay',
};

/** Most buyers know "card", not the processor's name. */
export function paymentProviderLabel(provider: PaymentProvider) {
  return provider === 'stripe'
    ? m['common.pricing.pay_by_card']()
    : providerNames[provider];
}

export function PaymentProviderModal({
  open,
  onOpenChange,
  providers,
  loadingProvider,
  onSelect,
  planName,
  price,
  labelFor,
}: Props) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{m['common.pricing.choose_payment']()}</DialogTitle>
          <DialogDescription>
            {planName
              ? price
                ? m['common.pricing.payment_for']({ plan: planName, price })
                : m['common.pricing.payment_for_plan']({ plan: planName })
              : m['common.pricing.choose_payment_desc']()}
          </DialogDescription>
        </DialogHeader>

        <div className="mt-2 space-y-2">
          {providers.map((p) => {
            const loading = loadingProvider === p;
            return (
              <Button
                key={p}
                variant="outline"
                className="h-12 w-full justify-start gap-3"
                disabled={!!loadingProvider}
                onClick={() => onSelect(p)}
              >
                {loading ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <CreditCard className="size-4" />
                )}
                <span>{labelFor?.(p) ?? paymentProviderLabel(p)}</span>
              </Button>
            );
          })}
        </div>
      </DialogContent>
    </Dialog>
  );
}
