import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { toast } from 'sonner';

import { authClient, useSession } from '@/core/auth/client';
import { useRouter } from '@/core/i18n/navigation';
import { envConfigs } from '@/config';
import { EVO_MODELS, evoCostCredits } from '@/config/ai-pricing';
import { FREE_IMAGE_WAIT_SECONDS } from '@/config/generation-queue';
import { landingVideos } from '@/config/landing-media';
import { apiGet } from '@/lib/api-client';
import { m } from '@/paraglide/messages.js';
import { useOperations } from '@/hooks/use-operations';
import { usePricingCheckout, usePricingGroups } from '@/blocks/pricing';
import {
  clearPendingGen,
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

/** Extra clips under the generator on the video landing page. */
const TILES = [
  'user-couture',
  'user-sky-train',
  'user-crystal-whale',
  'user-neon-drive',
] as const;

/**
 * Composer toolbar options per mode. Model ids are the EvoLink catalog keys
 * the /api/ai/generate route validates against — only wired models are
 * listed, so every dropdown entry really generates.
 */
const VIDEO_MODELS = [
  { id: 'seedance-2-0', label: 'Seedance 2.0' },
  { id: 'wan-2-7', label: 'Wan 2.7' },
];
const IMAGE_MODELS = [
  { id: 'nano-banana-2', label: 'Nano Banana 2' },
  { id: 'seedream-4', label: 'Seedream 4' },
];
const VIDEO_ASPECTS = [
  { id: '16:9', label: '16:9' },
  { id: '9:16', label: '9:16' },
  { id: '1:1', label: '1:1' },
];
const IMAGE_ASPECTS = [
  { id: '1:1', label: '1:1' },
  { id: '16:9', label: '16:9' },
  { id: '9:16', label: '9:16' },
];
const VIDEO_QUALITIES = [
  { id: '720p', label: '720p' },
  { id: '1080p', label: '1080p' },
];
const IMAGE_QUALITIES = [
  { id: '1K', label: '1K' },
  { id: '2K', label: '2K' },
  { id: '4K', label: '4K' },
];

/**
 * Hero — the Pavo AI opening section: headline and the interactive generator
 * (mode tabs, prompt bar, in-place render preview) over video tiles.
 */
export function Hero({ videoOnly = false }: { videoOnly?: boolean } = {}) {
  const operations = useOperations();
  const { data: session } = useSession();
  const registered = !!session?.user && !session.user.isAnonymous;
  const availability = useQuery({
    queryKey: ['generation-availability', session?.user?.id ?? 'visitor'],
    queryFn: () =>
      apiGet<{ storage: boolean; email: boolean; freePreview: boolean }>(
        '/api/ai/availability'
      ),
    staleTime: 30_000,
  });
  // Visitors get one free image; the server knows who has used theirs.
  const freePreview = availability.data?.freePreview ?? !registered;
  const onTrack: typeof operations.record = (kind, detail) => {
    operations.record(kind, detail);
    if (kind === 'generation_completed') void availability.refetch();
  };
  const router = useRouter();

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
  const [priorityIntent, setPriorityIntent] = useState(false);
  // The video run the paywall interrupted, offered as a free image instead.
  const [blockedPrompt, setBlockedPrompt] = useState<string | null>(null);
  const [imageRequest, setImageRequest] = useState<{
    id: number;
    prompt: string;
  }>();
  const [requiredCredits, setRequiredCredits] = useState(0);
  const [processingProvider, setProcessingProvider] =
    useState<PaymentProvider | null>(null);
  // Optional delivery address from the paywall (where results are mailed).
  const [paywallEmail, setPaywallEmail] = useState('');

  // First purchases use one-time packs from the same catalog as the pricing page.
  const groups = usePricingGroups();
  const creditPacks = (groups.find((g) => g.key === 'lifetime')?.plans ?? [])
    .filter((plan) => (plan.credits ?? 0) >= requiredCredits)
    .sort((a, b) => (a.priceInCents ?? 0) - (b.priceInCents ?? 0));
  // After paying, land back on the generator instead of the payments page.
  const { checkoutWith, providers } = usePricingCheckout({
    redirect: '/?checkout=returned#generator',
  });

  // Brand-new visitors can claim one image preview. Video generation still
  // goes straight to the paywall because it always consumes credits. An
  // anonymous session is opened silently so both paths remain attributable.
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
      if (tabId === 'image' || !fresh.data.user.isAnonymous) return 'run';
      openPaywall(prompt, tabId, selection);
      return 'blocked';
    }
    const { error } = await authClient.signIn.anonymous();
    if (error) return 'run'; // let the API path handle it (401 → paywall)
    if (tabId === 'image') return 'run';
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
    setPriorityIntent(!!selection.priorityTask);
    setBlockedPrompt(tabId === 'video' ? prompt : null);
    const model = EVO_MODELS[selection.modelId];
    setRequiredCredits(
      model
        ? evoCostCredits(
            model,
            selection.quality,
            selection.fast,
            selection.duration
          )
        : 0
    );
    parkPendingGen({ prompt, tabId, auto: true, selection });
    setPaywallOpen(true);
    operations.record('paywall_viewed', {
      mode: tabId,
      model: selection.modelId,
    });
  };

  // Leave the paywall with the same prompt in image mode. The server still
  // decides whether this visitor's one free preview is available.
  const tryFreeImage = () => {
    operations.record('free_image_chosen', { from: 'paywall' });
    const prompt = blockedPrompt ?? '';
    clearPendingGen();
    setPaywallOpen(false);
    if (videoOnly) {
      // Parked, not in the URL: prompts must not reach analytics or logs.
      parkPendingGen({ prompt, tabId: 'image', auto: false });
      router.push('/#generator');
      return;
    }
    setImageRequest((previous) => ({ id: (previous?.id ?? 0) + 1, prompt }));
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

  const headline = videoOnly
    ? m['video_generator.hero.title']({ appName: envConfigs.app_name })
    : m['lp.hero.headline']();
  const emphasized = videoOnly
    ? m['video_generator.hero.emphasized']()
    : m['lp.hero.emphasized']();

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
        watermark={{
          text: new URL(envConfigs.app_url).host.replace(/^www\./, ''),
          labels: {
            title: m['works.watermark.title'](),
            description: m['works.watermark.description'](),
            badge: m['works.watermark.badge'](),
            free: m['works.watermark.free'](),
            freeHint: m['works.watermark.free_hint'](),
            upgrade: m['works.watermark.upgrade'](),
            upgradeHint: m['works.watermark.upgrade_hint'](),
            failed: m['works.watermark.failed'](),
            close: m['works.watermark.close'](),
          },
        }}
        imageQueue={{
          freeHint: m['generation_queue.free_hint']({
            seconds: FREE_IMAGE_WAIT_SECONDS,
          }),
          title: m['generation_queue.title'](),
          countdown: (seconds) => m['generation_queue.countdown']({ seconds }),
          upgrade: (credits) =>
            m['generation_queue.upgrade']({
              credits: credits.toLocaleString(),
            }),
          upgradeHint: m['generation_queue.upgrade_hint'](),
          renderingHint: m['generation_queue.rendering_hint']({
            seconds: FREE_IMAGE_WAIT_SECONDS,
          }),
          buyCredits: m['generation_queue.buy_credits'](),
          alreadyStarted: m['generation_queue.already_started'](),
        }}
        breadcrumb={
          videoOnly
            ? {
                home: m['video_generator.home'](),
                current: m['video_generator.name'](),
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
          previewResult: m['works.preview_result'](),
          videoResult: m['works.video_result'](),
          previewDownloadLabel: m['works.preview_download'](),
          retryLabel: m['works.retrying'](),
          worksLabel: m['works.title'](),
        }}
        eyebrow={
          videoOnly
            ? m['video_generator.hero.eyebrow']()
            : m['lp.hero.eyebrow']()
        }
        words={words}
        subtitle={
          videoOnly
            ? m['video_generator.hero.description']()
            : m['lp.hero.subtitle']()
        }
        onTrack={onTrack}
        tabs={[
          {
            id: 'video',
            label: m['lp.hero.tab_video'](),
            placeholder: m['lp.hero.placeholder_video'](),
            models: VIDEO_MODELS,
            aspects: VIDEO_ASPECTS,
            qualities: VIDEO_QUALITIES,
          },
          {
            id: 'image',
            label: m['lp.hero.tab_image'](),
            placeholder: m['lp.hero.placeholder_image'](),
            models: IMAGE_MODELS,
            aspects: IMAGE_ASPECTS,
            qualities: IMAGE_QUALITIES,
          },
        ].filter((tab) => !videoOnly || tab.id === 'video')}
        onFirstGenerate={onFirstGenerate}
        onPaywall={openPaywall}
        ctaLabel={m['lp.hero.cta']()}
        creditLabel={m['works.credits']()}
        durationLabel={m['lp.gen.duration']()}
        durationHint={m['lp.gen.duration_hint']()}
        settingsLabels={{
          toggle: m['common.nav.settings'](),
          aspect: m['works.aspect_ratio'](),
          quality: m['works.quality'](),
        }}
        examplesLabel={m['lp.hero.scenes_title']()}
        exampleFilledHint={m['lp.hero.example_filled']()}
        freeImage={{
          available: freePreview && !videoOnly,
          priceLabel: m['lp.hero.free_price'](),
          hint: m['lp.hero.free_hint'](),
          action: m['lp.hero.free_action'](),
        }}
        imageRequest={imageRequest}
        usePromptLabel={m['lp.hero.use_prompt']()}
        selectedPromptLabel={m['lp.hero.prompt_selected']()}
        promptExamples={[
          {
            prompt: m['lp.hero.pe1'](),
            title: m['lp.hero.scene_drive'](),
            video: landingVideos['user-supercar'],
          },
          {
            prompt: m['lp.hero.pe2'](),
            title: m['lp.hero.scene_product'](),
            video: landingVideos['user-watch'],
          },
          {
            prompt: m['lp.hero.pe3'](),
            title: m['lp.hero.scene_anime'](),
            video: landingVideos['user-animated-pets'],
          },
          {
            prompt: m['lp.hero.pe4'](),
            title: m['lp.hero.scene_space'](),
            video: landingVideos['user-astronaut'],
          },
        ]}
        trust={
          videoOnly
            ? [
                m['video_generator.hero.trust_models'](),
                m['video_generator.hero.trust_resolution'](),
                m['video_generator.hero.trust_credits'](),
              ]
            : [
                m['lp.hero.trust_1'](),
                m['lp.hero.trust_2'](),
                m['lp.hero.trust_3'](),
                m['lp.hero.trust_4'](),
              ]
        }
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
        tiles={(videoOnly ? TILES : []).map((slug) => ({
          video: landingVideos[slug],
          alt: m['lp.hero.tile_alt'](),
        }))}
        marquee={
          videoOnly
            ? {
                title: m['video_generator.hero.models_title'](),
                models: VIDEO_MODELS.map((model) => model.label),
                pauseLabel: m['lp.hero.pause'](),
              }
            : undefined
        }
      />

      {/* Paywall — opened when generation is blocked by credits/auth. Guests
        pay against their anonymous session; no sign-up required. */}
      <PaywallDialog
        freeOption={
          blockedPrompt !== null && !priorityIntent && freePreview
            ? {
                label: m['lp.hero.paywall_free'](),
                hint: m['lp.hero.paywall_free_hint'](),
                onSelect: tryFreeImage,
              }
            : undefined
        }
        open={paywallOpen}
        onOpenChange={(open) => {
          setPaywallOpen(open);
          if (!open) operations.record('paywall_closed');
        }}
        providers={providers.map((id) => ({
          id,
          label:
            id === 'stripe'
              ? m['lp.hero.paywall_card']()
              : paymentProviderLabel(id),
        }))}
        payLabel={(price, provider) =>
          m['lp.hero.paywall_pay']({ price, provider })
        }
        payWithLabel={(provider) => m['lp.hero.paywall_pay_with']({ provider })}
        onPlanSelect={(plan) => operations.record('plan_selected', { plan })}
        title={
          priorityIntent
            ? m['generation_queue.paywall_title']()
            : m['landing.pricing.buy_lifetime']()
        }
        description={
          priorityIntent
            ? m['generation_queue.paywall_description']()
            : m['landing.pricing.one_time_payment']()
        }
        note={
          registered
            ? m['works.account_hint']()
            : availability.data?.email
              ? m['works.guest_hint']()
              : m['works.guest_no_email_hint']()
        }
        showEmail={!registered && availability.data?.email === true}
        plans={creditPacks.map((plan, index) => ({
          id: plan.id,
          name: plan.name,
          price: plan.price,
          interval: plan.interval,
          description: plan.billingNote,
          featured: index === 0,
          featureLabels: plan.features.map((f) =>
            typeof f === 'string' ? f : f.label
          ),
        }))}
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
