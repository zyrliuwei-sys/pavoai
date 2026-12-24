import { useEffect, useMemo, useRef, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { useHydrated } from '@tanstack/react-router';
import { Film, Sparkles } from 'lucide-react';
import { toast } from 'sonner';

import { authClient, useSession } from '@/core/auth/client';
import { useRouter } from '@/core/i18n/navigation';
import {
  advertisedVideos,
  CREDIT_PACK_TIERS,
  pricingCatalog,
} from '@/config/pricing';
import { ApiError, apiPost } from '@/lib/api-client';
import { paymentProviderSupportsCurrency } from '@/lib/payment-currency';
import { formatPrice, getPricingDisplayAmounts } from '@/lib/pricing-display';
import { currentPathWithQuery } from '@/lib/redirect';
import { cn } from '@/lib/utils';
import { m } from '@/paraglide/messages.js';
import { getLocale } from '@/paraglide/runtime.js';
import {
  useLimitedVideoModels,
  videoModelNames,
} from '@/hooks/use-limited-video-models';
import { useOperations } from '@/hooks/use-operations';
import { usePublicConfig } from '@/hooks/use-public-config';
import type { PaymentMark } from '@/components/payment-marks';
import {
  paymentProviderLabel,
  PaymentProviderModal,
  type PaymentProvider,
} from '@/components/payment-provider-modal';
import {
  PricingTable,
  type PricingGroup,
  type PricingPlan,
} from '@/components/pricing-table';

const ALL_PROVIDERS: PaymentProvider[] = [
  'stripe',
  'creem',
  'paypal',
  'alipay',
  'wechat',
];

const PENDING_CHECKOUT_KEY = 'pavo_pending_checkout_product';

function checkoutCallbackPath(productId: string) {
  const path = currentPathWithQuery('/pricing');
  if (typeof window === 'undefined') return path;
  const url = new URL(path, window.location.origin);
  url.searchParams.set('checkout_product', productId);
  return `${url.pathname}${url.search}${url.hash}`;
}

/**
 * How Stripe is offered to buyers in China, who pay in CNY with a local wallet
 * or a card. Undefined for everyone else.
 */
export function useChinaStripeLabel(): string | undefined {
  // As in useLimitedVideoModels: match the server HTML until hydrated.
  const hydrated = useHydrated();
  const methods = usePublicConfig().data?.china_stripe_methods?.split(',');
  if (!hydrated || !methods) return undefined;
  const wechat = methods.includes('wechat_pay');
  return wechat && methods.includes('alipay')
    ? m['common.pricing.pay_wechat_alipay_card']()
    : wechat
      ? m['common.pricing.pay_wechat_card']()
      : m['common.pricing.pay_alipay_card']();
}

/** Prices, credits and checkout metadata come from the authoritative catalog. */
export function usePricingGroups(): PricingGroup[] {
  const number = new Intl.NumberFormat(getLocale());
  const paysCny = !!useChinaStripeLabel();
  const models = useLimitedVideoModels();
  const tiers = [
    {
      key: 'starter',
      name: m['landing.pricing.starter'](),
      description: m['landing.pricing.starter_desc'](),
    },
    {
      key: 'plus',
      name: m['landing.pricing.plus'](),
      description: m['landing.pricing.plus_desc'](),
    },
    {
      key: 'pro',
      name: m['landing.pricing.pro'](),
      description: m['landing.pricing.pro_desc'](),
    },
    {
      key: 'enterprise',
      name: m['landing.pricing.enterprise'](),
      description: m['landing.pricing.enterprise_desc'](),
    },
  ];
  const groups = [
    {
      key: 'lifetime',
      label: m['landing.pricing.lifetime'](),
      interval: undefined,
    },
    {
      key: 'monthly',
      label: m['landing.pricing.monthly'](),
      interval: m['landing.pricing.month_unit'](),
    },
    {
      key: 'yearly',
      label: m['landing.pricing.yearly'](),
      interval: m['landing.pricing.month_unit'](),
    },
  ];

  return groups.map((group) => ({
    key: group.key,
    label: group.label,
    plans: tiers.flatMap((tier): PricingPlan[] => {
      const product = pricingCatalog[`${tier.key}_${group.key}`];
      // Only the one-time packs have a Plus tier.
      if (!product) return [];
      const shown =
        paysCny && product.cnyPriceInCents
          ? { cents: product.cnyPriceInCents, currency: 'cny' }
          : { cents: product.priceInCents, currency: product.currency };
      const amounts = getPricingDisplayAmounts({
        priceInCents: shown.cents,
        plan: product.plan,
      });
      const checkoutPrice = formatPrice(
        amounts.checkoutPriceInCents,
        shown.currency
      );
      const videos = advertisedVideos(product, models?.[0]);
      return [
        {
          id: `${tier.key}-${group.key}`,
          name: tier.name,
          description: tier.description,
          price: formatPrice(amounts.displayPriceInCents, shown.currency),
          checkoutPrice,
          billingNote: amounts.billedAnnually
            ? m['landing.pricing.billed_annually']({ amount: checkoutPrice })
            : group.key === 'lifetime'
              ? m['landing.pricing.one_time_payment']()
              : undefined,
          interval: group.interval,
          featured: tier.key === 'pro',
          badge:
            tier.key === 'pro' ? m['landing.pricing.popular']() : undefined,
          features: [
            {
              icon: Sparkles,
              label: m['landing.pricing.feature_credits']({
                count: number.format(product.credits),
              }),
            },
            ...(group.key === 'lifetime'
              ? [m['landing.pricing.credits_never_expire']()]
              : []),
            {
              icon: Film,
              label: m['landing.pricing.feature_videos']({
                count: number.format(videos),
              }),
            },
            models
              ? m['landing.pricing.feature_models']({
                  models: videoModelNames(models),
                })
              : m['landing.pricing.feature_all_models'](),
          ],
          productId: product.productId,
          productName: product.productName,
          priceInCents: product.priceInCents,
          shown,
          currency: product.currency,
          credits: product.credits,
          creditsValidDays: product.creditsValidDays,
          plan: product.plan,
          buttonText:
            group.key === 'lifetime'
              ? m['landing.pricing.buy_lifetime']()
              : undefined,
        },
      ];
    }),
  }));
}

/** The smallest one-time pack's price in the currency this visitor pays. */
export function useLowestPackPrice(): string {
  const pack = pricingCatalog[`${CREDIT_PACK_TIERS[0]}_lifetime`];
  return useChinaStripeLabel() && pack.cnyPriceInCents
    ? formatPrice(pack.cnyPriceInCents, 'cny')
    : formatPrice(pack.priceInCents, 'usd');
}

/** What a plan costs outside Stripe, whatever currency the list shows. */
export function usdPrice(plan: PricingPlan) {
  return formatPrice(plan.priceInCents ?? 0, plan.currency ?? 'usd');
}

/**
 * Shared checkout wiring for the pricing section and the landing paywall.
 * `redirect` is where the provider drops the user after payment.
 */
export function usePricingCheckout({
  redirect = '/settings/payments',
}: { redirect?: string } = {}) {
  const router = useRouter();
  const operations = useOperations();
  const { data: session } = useSession();
  const { data: configsData } = usePublicConfig();
  const configs = configsData ?? {};
  const chinaStripeLabel = useChinaStripeLabel();
  const hydrated = useHydrated();
  const [modalOpen, setModalOpen] = useState(false);
  const [pendingPlan, setPendingPlan] = useState<PricingPlan | null>(null);
  const [loadingProvider, setLoadingProvider] =
    useState<PaymentProvider | null>(null);

  const enabledProviders = useMemo<PaymentProvider[]>(
    () =>
      ALL_PROVIDERS.filter(
        (p) =>
          // Buyers in China pay through Stripe's local wallets only.
          (!chinaStripeLabel || p === 'stripe') &&
          configs[`${p}_enabled`] === 'true' &&
          paymentProviderSupportsCurrency(
            p,
            pricingCatalog.starter_monthly.currency
          )
      ),
    [configs, chinaStripeLabel]
  );

  const checkoutMutation = useMutation({
    mutationFn: ({
      plan,
      provider,
    }: {
      plan: PricingPlan;
      provider: PaymentProvider;
    }) =>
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
        payment_provider: provider,
        // Where the provider lands the user after paying.
        redirect,
        locale: getLocale(),
        ops_assignment_id: operations.data?.assignment?.id,
      }),
    onSuccess: (data, { plan, provider }) => {
      if (!data?.checkout_url) {
        operations.record('checkout_error', {
          plan: plan.id,
          provider,
          reason: 'no_url',
        });
        showCheckoutError();
        setLoadingProvider(null);
        return;
      }
      operations.record('checkout_redirected', { plan: plan.id, provider });
      operations.flush();
      window.location.href = data.checkout_url;
    },
    onError: (err, { plan, provider }) => {
      const data =
        err instanceof ApiError
          ? (err.data as { reason?: string } | undefined)
          : undefined;
      operations.record('checkout_error', {
        plan: plan.id,
        provider,
        reason:
          data?.reason ??
          (err instanceof ApiError ? String(err.code) : 'network_error'),
      });
      showCheckoutError();
      setLoadingProvider(null);
    },
  });

  function startCheckout(plan: PricingPlan, provider: PaymentProvider) {
    operations.record('checkout_attempted', { plan: plan.id, provider });
    setLoadingProvider(provider);
    return checkoutMutation.mutateAsync({ plan, provider });
  }

  async function ensureCheckoutSession(plan: PricingPlan) {
    const fresh = await authClient.getSession();
    if (fresh.data?.user || session?.user) return true;

    // The checkout API supports anonymous sessions. Create one here so a
    // visitor can buy from the public pricing page without a separate login
    // detour, matching the landing paywall experience.
    try {
      const result = await authClient.signIn.anonymous();
      if (!result.error) {
        const resumed = await authClient.getSession();
        if (resumed.data?.user) return true;
      }
    } catch {
      // Fall through to the normal sign-in path when anonymous auth is off or
      // unavailable. The selected product is preserved below.
    }

    if (plan.productId && typeof window !== 'undefined') {
      sessionStorage.setItem(PENDING_CHECKOUT_KEY, plan.productId);
    }
    operations.record('auth_redirect');
    const callbackUrl = checkoutCallbackPath(
      plan.productId || 'starter_lifetime'
    );
    router.push(`/sign-in?callbackUrl=${encodeURIComponent(callbackUrl)}`);
    return false;
  }

  // Ordered with the configured default first.
  const configuredDefault = configs.default_payment_provider as PaymentProvider;
  const orderedProviders = [...enabledProviders].sort(
    (a, b) => Number(b === configuredDefault) - Number(a === configuredDefault)
  );
  const providers: PaymentProvider[] = !orderedProviders.length
    ? ['stripe']
    : configs.select_payment_enabled === 'true'
      ? orderedProviders
      : orderedProviders.slice(0, 1);

  function showCheckoutError() {
    toast.error(
      providers.length > 1
        ? m['common.pricing.try_another_method']()
        : m['common.pricing.checkout_unavailable']()
    );
  }

  /** Checkout for surfaces that show plan and payment method together. */
  async function checkoutWith(plan: PricingPlan, provider: PaymentProvider) {
    operations.record('plan_selected', { plan: plan.id });
    operations.record('provider_selected', { plan: plan.id, provider });
    if (!(await ensureCheckoutSession(plan))) return;
    await startCheckout(plan, provider).catch(() => {});
  }

  async function handleCheckout(plan: PricingPlan) {
    operations.record('plan_selected', { plan: plan.id });
    if (!(await ensureCheckoutSession(plan))) return;

    if (providers.length > 1) {
      setPendingPlan(plan);
      setModalOpen(true);
      return;
    }

    await startCheckout(plan, providers[0]);
  }

  function handleProviderSelect(provider: PaymentProvider) {
    if (!pendingPlan) return;
    if (checkoutMutation.isPending) return;
    operations.record('provider_selected', {
      plan: pendingPlan.id,
      provider,
    });
    void startCheckout(pendingPlan, provider).catch(() => {});
  }

  // Stripe charges CNY here while PayPal and Creem stay in USD, so each method
  // names its own price.
  const providerLabel = (provider: PaymentProvider) => {
    if (!chinaStripeLabel || !pendingPlan) return undefined;
    return provider === 'stripe'
      ? `${chinaStripeLabel} ${pendingPlan.checkoutPrice}`
      : `${paymentProviderLabel(provider)} ${usdPrice(pendingPlan)}`;
  };

  const providerModal = (
    <PaymentProviderModal
      open={modalOpen}
      onOpenChange={(open: boolean) => {
        setModalOpen(open);
        if (!open) {
          operations.record('provider_closed', { plan: pendingPlan?.id });
          setPendingPlan(null);
          setLoadingProvider(null);
        }
      }}
      providers={providers}
      loadingProvider={loadingProvider}
      onSelect={handleProviderSelect}
      labelFor={providerLabel}
      planName={pendingPlan?.name}
      price={pendingPlan?.checkoutPrice ?? pendingPlan?.price}
    />
  );

  // What the payment page will really offer this visitor. Empty until known,
  // and until hydrated so the first render matches the server HTML.
  const paymentMarks: PaymentMark[] =
    !hydrated || !configsData
      ? []
      : providers.flatMap((provider): PaymentMark[] => {
          if (provider === 'paypal') return ['paypal'];
          if (provider === 'alipay') return ['alipay'];
          if (provider === 'wechat') return ['wechat_pay'];
          if (provider !== 'stripe') return ['card'];
          if (configs.china_buyer !== 'true')
            return ['google_pay', 'apple_pay', 'visa', 'mastercard'];
          const wallets = configs.china_stripe_methods?.split(',') ?? [];
          return [
            ...(['wechat_pay', 'alipay'] as const).filter((wallet) =>
              wallets.includes(wallet)
            ),
            'card',
          ];
        });

  return {
    handleCheckout,
    checkoutWith,
    providers,
    paymentMarks,
    providerModal,
    checkoutPending: checkoutMutation.isPending,
  };
}

export function Pricing({
  title,
  headingLevel = 2,
}: { title?: string; headingLevel?: 1 | 2 } = {}) {
  const groups = usePricingGroups();
  // Only one-time packs are on sale. Keep the full set for customers returning
  // to an already started checkout.
  const visibleGroups = groups.filter((group) => group.key === 'lifetime');
  const operations = useOperations();
  const { handleCheckout, providerModal, paymentMarks } = usePricingCheckout();
  const resumedCheckout = useRef(false);
  const Heading = headingLevel === 1 ? 'h1' : 'h2';

  useEffect(() => {
    if (resumedCheckout.current || typeof window === 'undefined') return;
    const url = new URL(window.location.href);
    const productId = url.searchParams.get('checkout_product');
    const pendingProduct = sessionStorage.getItem(PENDING_CHECKOUT_KEY);
    if (!productId || pendingProduct !== productId) return;

    const plan = groups
      .flatMap((group) => group.plans)
      .find((item) => item.productId === productId);
    if (!plan) return;

    resumedCheckout.current = true;
    sessionStorage.removeItem(PENDING_CHECKOUT_KEY);
    url.searchParams.delete('checkout_product');
    window.history.replaceState(
      window.history.state,
      '',
      `${url.pathname}${url.search}${url.hash}`
    );
    void handleCheckout(plan);
  }, [groups, handleCheckout]);

  return (
    <section
      id="pricing"
      className={cn(
        'sv-section px-5 sm:px-8',
        headingLevel === 1 ? 'pt-28! lg:pt-36!' : 'sv-section-cont'
      )}
    >
      <div className="mx-auto max-w-[1116px]">
        <div className="mb-8">
          <Heading className="sv-display text-[clamp(1.75rem,1.2rem+2.4vw,3.25rem)] leading-[1.12]">
            {title ?? m['landing.pricing.title']()}
          </Heading>
          <p className="text-muted-foreground mt-3 text-[15px]">
            {m['landing.pricing.description']()}
          </p>
        </div>
        <PricingTable
          groups={visibleGroups}
          onCheckout={handleCheckout}
          paymentMarks={paymentMarks}
          initialGroup={
            operations.data?.enabled ? operations.data.defaultGroup : 'lifetime'
          }
          onView={
            operations.data?.enabled
              ? () => operations.record('pricing_viewed')
              : undefined
          }
        />
        <p className="text-muted-foreground mt-6 text-sm">
          {m['landing.pricing.usage_note']()}
        </p>
      </div>

      {providerModal}
    </section>
  );
}
