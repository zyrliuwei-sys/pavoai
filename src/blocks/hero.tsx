import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { toast } from 'sonner';

import { authClient, useSession } from '@/core/auth/client';
import { envConfigs } from '@/config';
import { budgetVideoOption, EVO_MODELS, evoAspect } from '@/config/ai-pricing';
import { getPaywallSamples, landingVideos } from '@/config/landing-media';
import { apiGet } from '@/lib/api-client';
import { formatPrice } from '@/lib/pricing-display';
import { videoPacks } from '@/lib/video-packs';
import { m } from '@/paraglide/messages.js';
import { useLimitedVideoModels } from '@/hooks/use-limited-video-models';
import { useOperations } from '@/hooks/use-operations';
import {
  usdPrice,
  useChinaStripeLabel,
  usePricingCheckout,
  usePricingGroups,
} from '@/blocks/pricing';
import {
  parkPendingGen,
  readPendingGen,
  type GenerationSelection,
  type PendingGeneration,
} from '@/components/landing/generator';
import { LandingHero } from '@/components/landing/hero';
import { PaywallDialog } from '@/components/landing/paywall-dialog';
import {
  paymentProviderLabel,
  type PaymentProvider,
} from '@/components/payment-provider-modal';

const CJK_SPLIT =
  /[\u3000-\u9fff\uff00-\uffef]|[^\u3000-\u9fff\uff00-\uffef]+/g;

/** Whole-word match for Latin, per-character match for CJK. */
function isEmphasized(text: string, phrase: string): boolean {
  const word = text.replace(/[：:,，.。]$/, '');
  if (!phrase || !word) return false;
  if (/^[\u3000-\u9fff\uff00-\uffef]$/.test(word)) return phrase.includes(word);
  return text.includes(phrase) || phrase.split(' ').includes(word);
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Panels of the opening wall. The first one faces the visitor. */
const SCENES = [
  {
    slug: 'user-astronaut',
    prompt: m['lp.hero.pe4'],
    title: m['lp.hero.scene_space'],
  },
  {
    slug: 'user-dune-wreck',
    prompt: m['lp.hero.pe9'],
    title: m['lp.hero.scene_desert'],
  },
  {
    slug: 'user-crystal-whale',
    prompt: m['lp.hero.pe5'],
    title: m['lp.hero.scene_whale'],
  },
  {
    slug: 'user-sky-train',
    prompt: m['lp.hero.pe8'],
    title: m['lp.hero.scene_train'],
  },
  {
    slug: 'user-supercar',
    prompt: m['lp.hero.pe1'],
    title: m['lp.hero.scene_drive'],
  },
  {
    slug: 'user-couture',
    prompt: m['lp.hero.pe7'],
    title: m['lp.hero.scene_couture'],
  },
  {
    slug: 'user-golden-retriever',
    prompt: m['lp.hero.pe6'],
    title: m['lp.hero.scene_dog'],
  },
  {
    slug: 'user-dragon',
    prompt: m['lp.hero.pe2'],
    title: m['lp.hero.scene_dragon'],
  },
  {
    slug: 'user-animated-pets',
    prompt: m['lp.hero.pe3'],
    title: m['lp.hero.scene_anime'],
  },
] as const;

const VIDEO_ASPECTS = [
  { id: '16:9', label: '16:9' },
  { id: '9:16', label: '9:16' },
  { id: '1:1', label: '1:1' },
];

const VIDEO_MODELS = [
  { id: 'seedance-2-0', preset: 'standard' },
  { id: 'wan-2-7', preset: 'economy' },
  { id: 'grok-imagine-video-1-5-lite' },
  { id: 'minimax-h3-max-turbo' },
  { id: 'veo-3-1-lite' },
].map((option) => ({ ...option, label: EVO_MODELS[option.id].label }));

function videoCount(count: number) {
  return count === 1
    ? m['lp.hero.paywall_one_video']()
    : m['lp.hero.paywall_video_count']({ count });
}

/**
 * Hero — the Pavo AI opening section: headline and the interactive generator
 * (prompt bar, in-place render preview) in front of a curved wall of clips.
 */
export function Hero({
  videoOnly = false,
  page,
}: {
  videoOnly?: boolean;
  /** Copy for a page about one video model. */
  page?: {
    name: string;
    headline: string;
    emphasized: string;
    subtitle: string;
  };
} = {}) {
  const operations = useOperations();
  const { data: session } = useSession();
  const registered = !!session?.user && !session.user.isAnonymous;
  const availability = useQuery({
    queryKey: ['generation-availability', session?.user?.id ?? 'visitor'],
    queryFn: () =>
      apiGet<{ storage: boolean; email: boolean }>('/api/ai/availability'),
    staleTime: 30_000,
  });

  // Back from a payment page without paying: the prompt is restored by the
  // generator, so say so instead of leaving the visitor guessing.
  useEffect(() => {
    const url = new URL(window.location.href);
    if (url.searchParams.get('checkout') !== 'canceled') return;
    toast.info(m['lp.hero.checkout_canceled']());
    for (const key of ['checkout', 'token']) url.searchParams.delete(key);
    window.history.replaceState(window.history.state, '', url);
  }, []);
  const [paywallOpen, setPaywallOpen] = useState(false);
  // The run waiting for payment: pack counts follow its model and settings.
  const [paywallRun, setPaywallRun] = useState<{
    prompt: string;
    tabId: string;
    selection: GenerationSelection;
  } | null>(null);
  const [requestedSelection, setRequestedSelection] = useState<{
    tabId: string;
    selection: GenerationSelection;
  } | null>(null);
  const chosenClip = paywallRun?.selection;
  const chosenModel = chosenClip && EVO_MODELS[chosenClip.modelId];
  const [processingProvider, setProcessingProvider] =
    useState<PaymentProvider | null>(null);
  // Optional delivery address from the paywall (where results are mailed).
  const [paywallEmail, setPaywallEmail] = useState('');

  // First purchases use one-time packs from the same catalog as the pricing page.
  const groups = usePricingGroups();
  const allPacks = [
    ...(groups.find((g) => g.key === 'lifetime')?.plans ?? []),
  ].sort((a, b) => (a.priceInCents ?? 0) - (b.priceInCents ?? 0));
  const chinaStripeLabel = useChinaStripeLabel();
  const limitedModels = useLimitedVideoModels();
  const creditPacks = chosenClip ? videoPacks(allPacks, chosenClip) : [];
  const budget = chosenClip && budgetVideoOption(chosenClip);
  const budgetPack =
    budget && allPacks.find((plan) => (plan.credits ?? 0) >= budget.credits);
  // After paying, land back on the generator instead of the payments page.
  const { checkoutWith, providers, paymentMarks } = usePricingCheckout({
    redirect: '/?checkout=returned#generator',
  });

  // Brand-new visitors have no credits, so they go straight to the paywall.
  // An anonymous session is opened silently so the visit stays attributable.
  const onFirstGenerate = async (
    prompt: string,
    tabId: string,
    selection: GenerationSelection
  ): Promise<'run' | 'blocked'> => {
    const tracked = { mode: tabId, model: selection.modelId };
    operations.record('generate_clicked', tracked);
    const available = await apiGet<{ storage: boolean; email: boolean }>(
      '/api/ai/availability'
    );
    const fresh = await authClient.getSession();
    if (
      fresh.data?.user &&
      !fresh.data.user.isAnonymous &&
      !available.storage
    ) {
      operations.record('generate_blocked', { ...tracked, reason: 'storage' });
      toast.error(m['works.storage_unavailable']());
      return 'blocked';
    }
    if (
      paywallEmail.trim() &&
      (!EMAIL_RE.test(paywallEmail.trim()) || paywallEmail.trim().length > 200)
    ) {
      toast.error(m['works.invalid_email']());
      return 'blocked';
    }
    if (fresh.data?.user) {
      if (!fresh.data.user.isAnonymous) return 'run';
      openPaywall(prompt, tabId, selection);
      return 'blocked';
    }
    const { error } = await authClient.signIn.anonymous();
    if (error) return 'run'; // let the API path handle it (401 → paywall)
    openPaywall(prompt, tabId, selection);
    return 'blocked';
  };

  // 401/402 mid-run (e.g. credits ran out): park the run and re-show the
  // paywall — generation auto-resumes after payment.
  const openPaywall = (
    prompt: string,
    tabId: string,
    selection: GenerationSelection
  ) => {
    setPaywallRun({ prompt, tabId, selection });
    parkPendingGen({ prompt, tabId, auto: true, selection });
    setPaywallOpen(true);
    const [offer] = videoPacks(allPacks, selection);
    operations.record('paywall_viewed', {
      mode: tabId,
      model: selection.modelId,
      quality: selection.quality,
      duration: selection.duration?.toString(),
      fast: selection.fast ? 'yes' : 'no',
      plan: offer?.id,
      amount: offer?.shown?.cents.toString(),
      currency: offer?.shown?.currency,
    });
  };

  // Same prompt on the cheaper model, both in the parked run that resumes
  // after payment and in the toolbar behind the panel.
  const switchToBudget = () => {
    if (!paywallRun || !budget) return;
    const selection: GenerationSelection = {
      modelId: budget.modelId,
      quality: budget.quality,
      aspect: evoAspect(
        EVO_MODELS[budget.modelId],
        paywallRun.selection.aspect
      ),
      fast: false,
      duration: budget.duration,
    };
    const run = { ...paywallRun, selection };
    setPaywallRun(run);
    setRequestedSelection({ tabId: run.tabId, selection });
    parkPendingGen({ ...run, auto: true });
    operations.record('model_selected', {
      model: budget.modelId,
      from: 'paywall',
    });
  };

  const onPaywallCheckout = async (
    planId: string,
    provider: PaymentProvider
  ) => {
    if (
      !registered &&
      paywallEmail.trim() &&
      !EMAIL_RE.test(paywallEmail.trim())
    ) {
      toast.error(m['works.invalid_email']());
      return;
    }
    const plan = creditPacks.find((p) => p.id === planId);
    if (!plan) return;
    // Merge the optional delivery email into the parked run before paying.
    const pending = readPendingGen();
    if (pending) {
      const email = paywallEmail.trim();
      parkPendingGen({
        ...pending,
        email: EMAIL_RE.test(email) ? email : '',
      });
    }
    setProcessingProvider(provider);
    try {
      await checkoutWith(plan, provider);
    } finally {
      setProcessingProvider(null);
    }
  };

  const headline =
    page?.headline ??
    (videoOnly
      ? m['video_generator.hero.title']({ appName: envConfigs.app_name })
      : m['lp.hero.headline']());
  const emphasized =
    page?.emphasized ??
    (videoOnly
      ? m['video_generator.hero.emphasized']()
      : m['lp.hero.emphasized']());

  // CJK has no spaces, so split it per character to let the headline wrap
  // naturally; Latin words keep their own reveal unit.
  const words = headline
    .split(' ')
    .filter(Boolean)
    .flatMap((token) => {
      const parts = token.match(CJK_SPLIT) ?? [token];
      return parts.map((text, index) => ({
        text,
        emphasized: isEmphasized(text, emphasized),
        joined: index < parts.length - 1,
      }));
    });

  return (
    <>
      <LandingHero
        breadcrumb={
          videoOnly || page
            ? {
                home: m['video_generator.home'](),
                current: page?.name ?? m['video_generator.name'](),
              }
            : undefined
        }
        delivery={{
          registered,
          email: paywallEmail,
          onEmailChange: setPaywallEmail,
          emailAvailable: availability.data?.email === true,
          emailLabel: m['lp.hero.paywall_email_label'](),
          emailPlaceholder: m['lp.hero.paywall_email_placeholder'](),
          title: registered
            ? m['lp.hero.delivery_account']()
            : availability.data?.email
              ? m['lp.hero.delivery_email']()
              : m['lp.hero.delivery_download'](),
          hint: registered
            ? m['works.account_hint']()
            : availability.data?.email
              ? m['works.guest_hint']()
              : m['works.guest_no_email_hint'](),
          downloadLabel: m['works.download'](),
          accountResult: m['works.account_result'](),
          emailResult: m['works.email_result'](),
          temporaryResult: m['works.temporary_result'](),
          retryLabel: m['works.retrying'](),
          failedLabel: m['works.failed_refunded'](),
          worksLabel: m['works.title'](),
        }}
        words={words}
        subtitle={
          page?.subtitle ??
          (videoOnly
            ? m['video_generator.hero.description']()
            : m['lp.hero.subtitle']())
        }
        onTrack={operations.record}
        tabs={[
          {
            id: 'video',
            label: m['lp.hero.tab_video'](),
            placeholder: m['lp.hero.placeholder_video'](),
            models: limitedModels
              ? limitedModels.map((id) => ({ id, label: EVO_MODELS[id].label }))
              : VIDEO_MODELS,
            aspects: VIDEO_ASPECTS,
          },
        ]}
        onFirstGenerate={onFirstGenerate}
        onPaywall={openPaywall}
        requestedSelection={requestedSelection}
        generateLabel={m['lp.hero.cta']()}
        priceNote={(selection) => {
          const [offer] = videoPacks(allPacks, selection);
          return offer
            ? m['lp.hero.selected_pack']({
                pack: offer.price,
                videos: videoCount(offer.videos),
              })
            : '';
        }}
        mobile={{
          prompt: m['lp.hero.mobile_prompt'](),
          scenes: m['lp.hero.mobile_scenes'](),
          settings: m['lp.hero.mobile_settings'](),
          mode: m['video_generator.spec.models.label'](),
          done: m['lp.hero.mobile_done'](),
        }}
        durationLabel={m['lp.gen.duration']()}
        settingsLabels={{
          aspect: m['works.aspect_ratio'](),
          quality: m['works.quality'](),
        }}
        examplesLabel={m['lp.hero.scenes_title']()}
        exampleFilledHint={m['lp.hero.example_filled']()}
        usePromptLabel={m['lp.hero.use_prompt']()}
        promptExamples={SCENES.map(({ slug, prompt, title }) => ({
          prompt: prompt(),
          title: title(),
          video: landingVideos[slug],
        }))}
        styleLabel={m['lp.hero.style']()}
        fastLabel={m['lp.hero.fast']()}
        stages={[
          m['lp.hero.stage_1'](),
          m['lp.hero.stage_2'](),
          m['lp.hero.stage_3'](),
          m['lp.hero.stage_4'](),
        ]}
        readyLabel={m['lp.hero.ready']()}
        againLabel={m['lp.hero.again']()}
        keepLabel={m['lp.hero.keep']()}
        demoNote={m['lp.hero.demo_note']()}
        playLabel={m['lp.hero.play']()}
        pauseLabel={m['lp.hero.pause']()}
      />

      {/* Paywall — opened when generation is blocked by credits/auth. Guests
        pay against their anonymous session; no sign-up required. */}
      <PaywallDialog
        open={paywallOpen}
        onOpenChange={(open) => {
          setPaywallOpen(open);
          if (!open) operations.record('paywall_closed');
        }}
        providers={providers.map((id) => ({
          id,
          card: id === 'stripe' && !chinaStripeLabel,
          label:
            id === 'stripe'
              ? (chinaStripeLabel ?? m['lp.hero.paywall_card']())
              : paymentProviderLabel(id),
        }))}
        payLabel={(price, provider, card) =>
          card
            ? m['lp.hero.paywall_generate']({ price })
            : m['lp.hero.paywall_pay']({ price, provider })
        }
        payWithLabel={(provider, price) =>
          price
            ? m['lp.hero.paywall_pay_with_price']({ provider, price })
            : m['lp.hero.paywall_pay_with']({ provider })
        }
        onPlanSelect={(plan) => operations.record('plan_selected', { plan })}
        title={m['lp.hero.paywall_video_title']()}
        closeLabel={m['common.cookie_consent.close']()}
        gallery={{
          samples: getPaywallSamples(chosenClip?.modelId),
          label: m['lp.hero.paywall_sample'](),
          previousLabel: m['lp.hero.paywall_sample_previous'](),
          nextLabel: m['lp.hero.paywall_sample_next'](),
          onSampleAction: (kind, index, method) => {
            operations.record(kind, {
              model: chosenClip?.modelId,
              sample: String(index + 1),
              method,
            });
          },
          playLabel: m['lp.hero.play'](),
          pauseLabel: m['lp.hero.pause'](),
        }}
        paymentMarks={paymentMarks}
        paymentMarksLabel={m['common.pricing.accepted_methods']()}
        paymentLabel={m['lp.hero.paywall_once']()}
        subscriptionNote={m['lp.hero.paywall_no_subscription']()}
        failureNote={m['lp.hero.paywall_failed']()}
        moreLabel={m['lp.hero.paywall_more']()}
        backLabel={m['lp.hero.paywall_back']()}
        note={
          registered
            ? m['works.account_hint']()
            : availability.data?.email
              ? m['lp.hero.paywall_guest_email']()
              : m['lp.hero.paywall_guest']()
        }
        showEmail={!registered && availability.data?.email === true}
        basis={
          chosenModel &&
          [
            chosenModel.label,
            chosenClip.quality,
            chosenClip.duration &&
              m['lp.hero.paywall_seconds']({ count: chosenClip.duration }),
            chosenClip.fast && m['lp.hero.fast'](),
          ]
            .filter(Boolean)
            .join(' · ')
        }
        suggestion={
          budget && budgetPack
            ? {
                text: m['lp.hero.paywall_switch']({
                  model: budget.label,
                  price: budgetPack.price,
                  count: Math.floor((budgetPack.credits ?? 0) / budget.credits),
                }),
                action: m['lp.hero.paywall_switch_action'](),
                onSelect: switchToBudget,
              }
            : undefined
        }
        plans={creditPacks.map((plan) => {
          const count = plan.videos;
          return {
            id: plan.id,
            name: plan.name,
            price: plan.price,
            // Only Stripe charges the CNY shown to buyers in China.
            providerPrices: chinaStripeLabel
              ? Object.fromEntries(
                  providers
                    .filter((id) => id !== 'stripe')
                    .map((id) => [id, usdPrice(plan)])
                )
              : undefined,
            badge: plan.badge,
            headline: videoCount(count),
            detail: m['landing.pricing.feature_credits']({
              count: (plan.credits ?? 0).toLocaleString(),
            }),
            // One clip needs no average.
            unit:
              count > 1
                ? m['lp.hero.paywall_unit']({
                    price: formatPrice(
                      plan.shown!.cents / count,
                      plan.shown!.currency
                    ),
                  })
                : undefined,
          };
        })}
        onCheckout={onPaywallCheckout}
        processingProvider={processingProvider}
        emailLabel={m['lp.hero.paywall_email_label']()}
        emailPlaceholder={m['lp.hero.paywall_email_placeholder']()}
        email={paywallEmail}
        onEmailChange={setPaywallEmail}
      />
    </>
  );
}
