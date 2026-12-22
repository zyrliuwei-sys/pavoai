import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
} from 'react';
import { useLocation } from '@tanstack/react-router';
import {
  ArrowRight,
  Check,
  ChevronDown,
  FastForward,
  Loader2,
  Palette,
  Pause,
  Play,
  RefreshCw,
  SlidersHorizontal,
  Sparkles,
} from 'lucide-react';
import { toast } from 'sonner';

import { Link } from '@/core/i18n/navigation';
import {
  EVO_MODELS,
  evoAspect,
  evoDuration,
  evoDurationOptions,
  evoQuality,
  evoUsesFastModel,
} from '@/config/ai-pricing';
import { ApiError, apiGet, apiPost } from '@/lib/api-client';
import type { DeliveryMode } from '@/lib/generation-delivery';
import {
  parsePendingGeneration,
  shouldResumeGeneration,
  type GenerationSelection,
  type PendingGeneration,
} from '@/lib/generator-state';
import type { BehaviorDetail, BehaviorKind } from '@/lib/operations';
import { cn } from '@/lib/utils';
import {
  GeneratorGuide,
  type GeneratorPromptExample,
} from '@/components/landing/generator-guide';
import { ModelLogo } from '@/components/landing/model-logo';
import { useTypewriter } from '@/components/landing/reveal';
import { MobileSceneStrip, SceneWall } from '@/components/landing/scene-wall';
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet';
import { Switch } from '@/components/ui/switch';

export type {
  GenerationSelection,
  PendingGeneration,
} from '@/lib/generator-state';

export interface GeneratorOption {
  id: string;
  label: string;
}

export interface GeneratorTab {
  id: string;
  label: string;
  placeholder: string;
  /** Model dropdown entries shown in the toolbar. */
  models: (GeneratorOption & { preset?: string })[];
  /** Aspect chips; omit (audio) to hide the group. */
  aspects?: GeneratorOption[];
}

/** What a finished run produced, and from which settings. */
interface RunResult {
  prompt: string;
  tabId: string;
  mediaLabel: string;
  /** Generated media URL ("" while the task is still rendering). */
  url: string;
  meta: string;
  downloadUrl?: string;
  delivery?: DeliveryMode;
  selection?: GenerationSelection;
  aspectId?: string;
}

/** Task state returned by /api/ai/generate. */
interface GenStatus {
  status: 'pending' | 'processing' | 'completed' | 'failed';
  progress: number;
  url: string;
  error: string;
  downloadUrl: string;
  delivery: DeliveryMode;
  emailSent: boolean;
}

export interface LandingGeneratorProps {
  /** Headline copy, rendered above the curved wall of clips. */
  header?: ReactNode;
  delivery: {
    registered: boolean;
    email: string;
    onEmailChange: (email: string) => void;
    emailAvailable: boolean;
    emailLabel: string;
    emailPlaceholder: string;
    title: string;
    hint: string;
    downloadLabel: string;
    accountResult: string;
    emailResult: string;
    temporaryResult: string;
    retryLabel: string;
    /** Every model failed and the credits went back. */
    failedLabel: string;
    worksLabel: string;
  };
  tabs: GeneratorTab[];
  /** Example prompts cycled by the typewriter placeholder. */
  promptExamples: GeneratorPromptExample[];
  examplesLabel: string;
  /** Shown after an empty Generate click filled in an example prompt. */
  exampleFilledHint: string;
  usePromptLabel: string;
  generateLabel: string;
  /** Smallest pack that covers the current settings. */
  priceNote: (selection: GenerationSelection) => string;
  mobile: {
    prompt: string;
    scenes: string;
    settings: string;
    mode: string;
    done: string;
  };
  durationLabel: string;
  settingsLabels: { aspect: string; quality: string };
  /** Toggle chips. */
  styleLabel: string;
  fastLabel: string;
  /** Stage labels cycled while the render runs. */
  stages: string[];
  readyLabel: string;
  againLabel: string;
  /** Result CTA. */
  keepLabel: string;
  demoNote: string;
  playLabel: string;
  pauseLabel: string;
  /** Reports what the visitor did. Never receives the prompt itself. */
  onTrack?: (kind: BehaviorKind, detail?: BehaviorDetail) => void;
  /**
   * Gate before the first attempt: the block opens an anonymous session for
   * brand-new visitors and sends them
   * to the paywall — return 'blocked' to stop the run, 'run' to proceed.
   */
  onFirstGenerate?: (
    prompt: string,
    tabId: string,
    selection: GenerationSelection
  ) => Promise<'run' | 'blocked'>;
  /**
   * Called when generation is blocked by auth (401) or credits (402) — the
   * block opens the paywall panel instead of surfacing an error.
   */
  onPaywall?: (
    prompt: string,
    tabId: string,
    selection: GenerationSelection
  ) => void;
  /** Settings picked outside the toolbar, e.g. the paywall's cheaper model. */
  requestedSelection?: { tabId: string; selection: GenerationSelection } | null;
}

/** Poll cadence for the generation task. */
const POLL_MS = 2500;

/** Result-card sizing per aspect chip. */
const ASPECT_FRAME: Record<string, string> = {
  '16:9': 'aspect-video',
  '9:16': 'aspect-[9/16]',
  '1:1': 'aspect-square',
};
const ASPECT_WRAP: Record<string, string> = {
  '16:9': 'max-w-[640px]',
  '9:16': 'max-w-[350px]',
  '1:1': 'max-w-[460px]',
};

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Parks the run while the visitor pays, so it survives the checkout
 * redirect: the prompt is restored into the box and, when `auto` is set
 * (the run was interrupted by the paywall), generation resumes on its own.
 * `email` is the optional delivery address left in the paywall.
 */
const PENDING_GEN_KEY = 'pavoai:pending-gen';

export function parkPendingGen(pending: PendingGeneration) {
  try {
    sessionStorage.setItem(PENDING_GEN_KEY, JSON.stringify(pending));
  } catch {}
}

export function clearPendingGen() {
  try {
    sessionStorage.removeItem(PENDING_GEN_KEY);
  } catch {}
}

export function readPendingGen(): PendingGeneration | null {
  try {
    const raw = sessionStorage.getItem(PENDING_GEN_KEY);
    if (!raw) return null;
    return parsePendingGeneration(raw);
  } catch {
    return null;
  }
}

/** Toolbar chip group — option list with one active id (aspect/quality). */
function ChipGroup({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: GeneratorOption[];
  value: string;
  onChange: (id: string) => void;
}) {
  return (
    <div
      role="group"
      aria-label={label}
      className={cn(
        'inline-flex items-center gap-0.5 rounded-full bg-[var(--sv-ink)]/[0.05] p-[3px] max-sm:w-full max-sm:p-1',
        options.length > 3 &&
          'max-sm:grid max-sm:grid-cols-3 max-sm:rounded-3xl'
      )}
    >
      {options.map((option) => {
        const active = option.id === value;
        return (
          <button
            key={option.id}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(option.id)}
            className={cn(
              'sv-meta h-[26px] rounded-full px-2.5 text-[12px] text-[var(--sv-soft)] transition-colors hover:text-[var(--sv-ink)] max-sm:min-h-11 max-sm:flex-1 max-sm:px-1 max-sm:text-[13px]',
              active &&
                'bg-[var(--sv-card)] text-[var(--sv-ink)] shadow-[0_1px_3px_rgba(18,15,11,0.16)] ring-1 ring-[var(--sv-ink)]/15 dark:bg-[var(--sv-ink)]/20'
            )}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

/** Keep the desktop controls inline and reuse them in the phone settings sheet. */
function VideoSettings({
  compact,
  mobile,
  models,
  activeModel,
  onModelChange,
  children,
}: {
  compact: boolean;
  mobile: LandingGeneratorProps['mobile'];
  models: GeneratorTab['models'];
  activeModel: GeneratorTab['models'][number];
  onModelChange: (id: string) => void;
  children: ReactNode;
}) {
  if (!compact) return <div className="hidden sm:contents">{children}</div>;
  return (
    <Sheet>
      <SheetTrigger
        type="button"
        aria-label={`${mobile.settings} · ${activeModel.label}`}
        className="inline-flex h-11 min-w-0 items-center gap-2 rounded-full bg-[var(--sv-ink)]/[0.055] px-3.5 text-[13px] font-medium text-[var(--sv-ink)] focus-visible:outline-2 focus-visible:outline-[var(--sv-iris)] max-[360px]:gap-1.5 max-[360px]:px-2.5"
      >
        <ModelLogo id={activeModel.id} size={18} />
        <span className="truncate">{activeModel.label}</span>
        <SlidersHorizontal
          size={15}
          className="shrink-0 text-[var(--sv-soft)]"
          aria-hidden
        />
      </SheetTrigger>
      <SheetContent
        side="bottom"
        showCloseButton={false}
        className="max-h-[88dvh] gap-4 overflow-y-auto overscroll-contain rounded-t-[28px] bg-[var(--sv-card)] px-5 pb-[max(24px,env(safe-area-inset-bottom))] text-[var(--sv-ink)]"
      >
        <div className="sticky top-0 z-10 flex items-center justify-between bg-[var(--sv-card)] pt-4">
          <SheetTitle className="text-lg font-semibold text-[var(--sv-ink)]">
            {mobile.settings}
          </SheetTitle>
          <SheetClose className="h-11 min-w-11 rounded-full text-sm font-semibold text-[var(--sv-iris)]">
            {mobile.done}
          </SheetClose>
        </div>
        <div className="grid gap-1.5">
          <span className="text-xs font-medium text-[var(--sv-soft)]">
            {mobile.mode}
          </span>
          <div role="group" aria-label={mobile.mode} className="grid gap-1">
            {models.map((model) => {
              const active = model.id === activeModel.id;
              return (
                <button
                  key={model.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => onModelChange(model.id)}
                  className="flex min-h-12 items-center justify-between gap-3 rounded-2xl px-3 py-1.5 text-left text-base font-semibold focus-visible:outline-2 focus-visible:outline-[var(--sv-iris)] aria-pressed:bg-[var(--sv-ink)]/[0.07]"
                >
                  <span className="flex min-w-0 items-center gap-3">
                    <ModelLogo id={model.id} size={24} />
                    {model.label}
                  </span>
                  {active && (
                    <Check
                      size={16}
                      className="shrink-0 text-[var(--sv-iris)]"
                      aria-hidden
                    />
                  )}
                </button>
              );
            })}
          </div>
        </div>
        {children}
      </SheetContent>
    </Sheet>
  );
}

/**
 * The hero's composer-style generator, mirroring the reference design: one
 * panel holding a multiline prompt and a toolbar (model dropdown,
 * aspect, quality, Style/Fast toggles) with a large Generate button — then
 * an in-place render preview that finishes with the real generated
 * video. Pure component — all copy arrives via props from the hero
 * block; only the generation API call lives here.
 */
export function LandingGenerator({
  header,
  delivery,
  tabs,
  promptExamples,
  examplesLabel,
  exampleFilledHint,
  usePromptLabel,
  generateLabel,
  priceNote,
  mobile,
  durationLabel,
  settingsLabels,
  styleLabel,
  fastLabel,
  stages,
  readyLabel,
  againLabel,
  keepLabel,
  demoNote,
  playLabel,
  pauseLabel,
  onTrack,
  onFirstGenerate,
  onPaywall,
  requestedSelection,
}: LandingGeneratorProps) {
  const [activeId, setActiveId] = useState(tabs[0]?.id ?? '');
  // null = visitor hasn't typed; the typewriter owns the placeholder.
  const [draft, setDraft] = useState<string | null>(null);
  const [phase, setPhase] = useState<'idle' | 'rendering' | 'done'>('idle');
  const [progress, setProgress] = useState(0);
  const [retrying, setRetrying] = useState(false);
  const [result, setResult] = useState<RunResult | null>(null);
  const [audioPlaying, setAudioPlaying] = useState(false);
  const [starting, setStarting] = useState(false);
  const promptStartedRef = useRef(false);
  const [exampleFilled, setExampleFilled] = useState(false);
  const inFlightRef = useRef(false);
  const searchStr = useLocation({ select: (location) => location.searchStr });

  // Toolbar selections, kept per tab id.
  const [modelByTab, setModelByTab] = useState<Record<string, string>>(() =>
    Object.fromEntries(tabs.map((tab) => [tab.id, tab.models[0]?.id ?? '']))
  );
  const [aspectByTab, setAspectByTab] = useState<Record<string, string>>(() =>
    Object.fromEntries(tabs.map((tab) => [tab.id, tab.aspects?.[0]?.id ?? '']))
  );
  // Models offer different resolutions, so each one keeps its own choice.
  const [qualityByModel, setQualityByModel] = useState<Record<string, string>>(
    {}
  );
  const [fastOn, setFastOn] = useState(false);
  const [durationByModel, setDurationByModel] = useState<
    Record<string, number>
  >({});

  // Model dropdown (open one at a time).
  const [modelsOpen, setModelsOpen] = useState(false);
  const modelMenuRef = useRef<HTMLDivElement>(null);
  const [compact, setCompact] = useState(false);
  useEffect(() => {
    // Match Tailwind's sm breakpoint, including when a phone rotates.
    const wide = window.matchMedia('(min-width: 40rem)');
    const sync = () => {
      setCompact(!wide.matches);
      setModelsOpen(false);
    };
    sync();
    wide.addEventListener('change', sync);
    return () => wide.removeEventListener('change', sync);
  }, []);

  // Freeze the typewriter once there is something real to show (typed draft
  // or an active run) — it re-rendered the whole bar every 55ms otherwise.
  const typed = useTypewriter(
    promptExamples.map((example) => example.prompt),
    {
      active: !compact && draft === null && phase === 'idle',
    }
  );
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const audioRef = useRef<HTMLAudioElement>(null);
  // Bumped per run: stale polls from an earlier (or unmounted) run give up.
  const runIdRef = useRef(0);
  const mountedRef = useRef(true);
  // Optional delivery address from the paywall; consumed when a run completes.
  const deliverEmailRef = useRef('');
  // One 402 retry for auto-resumed runs: credits land via webhook a beat
  // after the payment redirect.
  const autoRetriedRef = useRef(false);

  // The list can shrink once the visitor's region is known; a model that is no
  // longer offered gives way to the first one that is.
  const offeredModelId = (tab?: GeneratorTab) =>
    tab?.models.find((model) => model.id === modelByTab[tab.id])?.id ??
    tab?.models[0]?.id ??
    '';
  const activeTab = tabs.find((tab) => tab.id === activeId) ?? tabs[0];
  const activeModelId = offeredModelId(activeTab);
  const activeModel =
    activeTab?.models.find((m) => m.id === activeModelId) ??
    activeTab?.models[0];
  const activeCatalogModel = EVO_MODELS[activeModelId];
  // Show what will be sent: a ratio the model lacks falls back like the server.
  const aspectOptions = activeTab?.aspects?.filter(
    ({ id }) => evoAspect(activeCatalogModel, id) === id
  );
  function selectionFor(tab: GeneratorTab): GenerationSelection {
    const modelId = offeredModelId(tab);
    const model = EVO_MODELS[modelId];
    const quality = evoQuality(model, qualityByModel[modelId] ?? '');
    return {
      modelId,
      quality,
      aspect: evoAspect(model, aspectByTab[tab.id] ?? ''),
      fast: evoUsesFastModel(model, quality, fastOn),
      duration: evoDuration(model, durationByModel[modelId]),
    };
  }
  const current = selectionFor(activeTab);
  const {
    aspect: activeAspectId,
    quality: activeQualityId,
    duration: activeDuration,
  } = current;
  const fastAvailable =
    activeCatalogModel &&
    (activeCatalogModel.fastPromptPriority ||
      evoUsesFastModel(activeCatalogModel, activeQualityId, true));
  const durationOptions = activeCatalogModel
    ? evoDurationOptions(activeCatalogModel)
    : [];

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      runIdRef.current += 1; // kills any in-flight poll loop
    };
  }, []);

  const applySelection = (tabId: string, selection: GenerationSelection) => {
    const { modelId, quality, aspect, fast, duration } = selection;
    setModelByTab((value) => ({ ...value, [tabId]: modelId }));
    setQualityByModel((value) => ({ ...value, [modelId]: quality }));
    setAspectByTab((value) => ({ ...value, [tabId]: aspect }));
    setFastOn(fast);
    // A length no longer on offer still runs after checkout (below), but the
    // control falls back to the default.
    if (evoDurationOptions(EVO_MODELS[modelId]).includes(duration!))
      setDurationByModel((value) => ({ ...value, [modelId]: duration! }));
  };

  useEffect(() => {
    if (requestedSelection)
      applySelection(requestedSelection.tabId, requestedSelection.selection);
  }, [requestedSelection]);

  // Restore a run parked by the paywall: after paying, checkout redirects
  // back here — the prompt returns to the box, and when the run was
  // interrupted by the paywall (auto) generation resumes on its own.
  useEffect(() => {
    const pending = readPendingGen();
    if (!pending) return;
    if (!pending.prompt || !tabs.some((t) => t.id === pending.tabId)) return;
    setActiveId(pending.tabId);
    setDraft(pending.prompt);
    if (pending.selection) applySelection(pending.tabId, pending.selection);
    if (pending.email) {
      deliverEmailRef.current = pending.email;
      delivery.onEmailChange(pending.email);
    }
    if (shouldResumeGeneration(pending, window.location.search)) {
      const cleanUrl = new URL(window.location.href);
      cleanUrl.searchParams.delete('checkout');
      window.history.replaceState(window.history.state, '', cleanUrl);
      autoRetriedRef.current = false;
      // A tick for the restored draft to settle, then roll.
      const timer = window.setTimeout(() => {
        try {
          sessionStorage.removeItem(PENDING_GEN_KEY);
        } catch {}
        startRun(pending.prompt, pending.tabId, true, pending.selection);
      }, 700);
      return () => window.clearTimeout(timer);
    }
    try {
      sessionStorage.removeItem(PENDING_GEN_KEY);
    } catch {}
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Navigation links can open a mode/model without a full-page reload.
  useEffect(() => {
    if (inFlightRef.current) return;
    const params = new URLSearchParams(searchStr);
    const tab = tabs.find((item) => item.id === params.get('mode'));
    if (!tab) return;
    setActiveId(tab.id);
    // Use public presets in links while accepting previously shared model URLs.
    const preset = params.get('preset');
    const legacyModel = params.get('model');
    const model = tab.models.find((item) =>
      preset ? item.preset === preset : item.id === legacyModel
    );
    if (model) {
      setModelByTab((previous) => ({ ...previous, [tab.id]: model.id }));
    }
    const prompt = params.get('prompt');
    if (prompt) setDraft(prompt.slice(0, 2000));
    setModelsOpen(false);
    // The URL changes drive this effect; tabs carry translated labels.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchStr]);

  // Stop the demo audio when the generator unmounts.
  useEffect(
    () => () => {
      audioRef.current?.pause();
    },
    []
  );

  // Close the model dropdown on outside pointer / Escape.
  useEffect(() => {
    if (!modelsOpen) return;
    const onPointer = (e: PointerEvent) => {
      if (!modelMenuRef.current?.contains(e.target as Node))
        setModelsOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setModelsOpen(false);
    };
    window.addEventListener('pointerdown', onPointer);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('pointerdown', onPointer);
      window.removeEventListener('keydown', onKey);
    };
  }, [modelsOpen]);

  // Idle-time animation while the real task runs: creep toward ~90 so the
  // bar always moves; server-side progress (set by the poll loop) can push
  // past it, and completion snaps to 100.
  useEffect(() => {
    if (phase !== 'rendering') return;
    const timer = window.setInterval(() => {
      setProgress((p) => Math.min(90, p + 0.8));
    }, 400);
    return () => window.clearInterval(timer);
  }, [phase]);

  // Autoplay audio results once the run finishes (the Generate click is the
  // user gesture browsers need); fall back to the manual play button.
  useEffect(() => {
    if (phase !== 'done' || result?.tabId !== 'audio') return;
    audioRef.current?.play().then(
      () => setAudioPlaying(true),
      () => setAudioPlaying(false)
    );
  }, [phase, result]);

  // Reveal the finished card if it landed below the fold.
  useEffect(() => {
    if (phase === 'done') {
      stageRef.current?.scrollIntoView({
        behavior: 'smooth',
        block: 'nearest',
      });
    }
  }, [phase]);

  const runGeneration = async (
    prompt: string,
    tabId: string,
    auto = false,
    restoredSelection?: GenerationSelection
  ): Promise<void> => {
    const tab = tabs.find((t) => t.id === tabId);
    if (!tab || phase === 'rendering') return;
    const selection = restoredSelection ?? selectionFor(tab);

    // First-generate gate: the block signs in an anonymous guest and, for
    // brand-new visitors (0 credits by design), opens the paywall directly —
    // no wasted API round trip, no error surface.
    if (onFirstGenerate && !auto) {
      const gate = await onFirstGenerate(prompt, tabId, selection);
      if (gate === 'blocked' || !mountedRef.current) return;
    }

    const modelId = selection.modelId;
    const aspectId = selection.aspect;
    const meta = [
      selection.quality,
      aspectId,
      selection.duration ? `${selection.duration}s` : '',
      selection.fast ? fastLabel : '',
    ]
      .filter(Boolean)
      .join(' · ');

    runIdRef.current += 1;
    const runId = runIdRef.current;
    audioRef.current?.pause();
    setAudioPlaying(false);
    setResult({
      prompt,
      tabId,
      mediaLabel: tab.label,
      url: '',
      meta,
      aspectId,
      selection,
    });
    setProgress(0);
    setRetrying(false);
    setPhase('rendering');
    const tracked = { mode: tabId, model: modelId };
    onTrack?.('generation_started', tracked);

    const stale = () => runIdRef.current !== runId || !mountedRef.current;

    // Delivery continues on the server even when this browser goes away.
    const attempt = async (): Promise<void> => {
      const { taskId, access } = await apiPost<{
        taskId: string;
        access: string;
      }>('/api/ai/generate', {
        prompt,
        model: modelId,
        aspect: aspectId ?? '16:9',
        quality: selection.quality,
        fast: selection.fast,
        duration: selection.duration,
        email: delivery.registered
          ? undefined
          : (auto ? deliverEmailRef.current : delivery.email.trim()) ||
            undefined,
      });
      if (stale()) return;

      // Poll the task until it completes, fails, or a newer run takes over.
      let pollFailures = 0;
      for (;;) {
        await sleep(Math.min(30_000, POLL_MS * 2 ** Math.min(pollFailures, 4)));
        if (stale()) return;
        let st: GenStatus;
        try {
          st = await apiGet<GenStatus>(
            `/api/ai/generate?taskId=${encodeURIComponent(taskId)}&access=${encodeURIComponent(access || '')}`
          );
        } catch (error) {
          if (stale()) return;
          if (error instanceof ApiError && [401, 404].includes(error.code))
            throw error;
          // Keep the original task and its in-memory guest access. Retrying a
          // status request must never create another paid generation.
          pollFailures += 1;
          setRetrying(true);
          continue;
        }
        if (stale()) return;
        pollFailures = 0;
        setRetrying(false);

        setProgress((p) => Math.max(p, st.progress));
        if (st.status === 'completed') {
          if (!st.url) throw new Error('Generation returned no result');
          setResult((prev) =>
            prev
              ? {
                  ...prev,
                  url: st.url,
                  downloadUrl: st.downloadUrl,
                  delivery: st.delivery,
                }
              : prev
          );
          setProgress(100);
          setPhase('done');
          onTrack?.('generation_completed', tracked);

          // A guest without an email gets the download started once.
          if (st.delivery === 'temporary' && st.downloadUrl) {
            const link = document.createElement('a');
            link.href = st.downloadUrl;
            link.download = '';
            document.body.append(link);
            link.click();
            link.remove();
          }
          return;
        }
        if (st.status === 'failed') {
          throw new ApiError(503, st.error || 'Generation failed');
        }
      }
    };

    const blocked = (error: unknown): error is ApiError =>
      error instanceof ApiError && (error.code === 401 || error.code === 402);

    try {
      await attempt();
    } catch (error) {
      if (stale()) return;
      // Auto-resumed runs get one retry: the payment webhook can land a beat
      // after the checkout redirect, which surfaces as a transient 402. Wait
      // past the create-rate window (10s) or the retry just eats a 429.
      if (auto && !autoRetriedRef.current && blocked(error)) {
        autoRetriedRef.current = true;
        await sleep(11000);
        if (stale()) return;
        try {
          await attempt();
          return;
        } catch (retryError) {
          if (stale()) return;
          error = retryError;
        }
      }
      setPhase('idle');
      setResult(null);
      setProgress(0);
      // Paid generation: 401 (no session) and 402 (no credits) both open the
      // paywall panel — never an error toast, never a redirect away.
      if (blocked(error)) {
        onPaywall?.(prompt, tabId, selection);
        return;
      }
      onTrack?.('generation_failed', {
        ...tracked,
        reason: error instanceof ApiError ? String(error.code) : 'error',
      });
      // 503: every model failed and the credits were returned.
      if (error instanceof ApiError && error.code === 503)
        toast.error(delivery.failedLabel, { duration: 15_000 });
      else toast.error((error as any)?.message || 'Generation failed');
    }
  };

  // Claim before the asynchronous session gate so rapid clicks create one task.
  const startRun = async (
    prompt: string,
    tabId: string,
    auto = false,
    selection?: GenerationSelection
  ) => {
    if (inFlightRef.current) return;
    inFlightRef.current = true;
    setStarting(true);
    try {
      await runGeneration(prompt, tabId, auto, selection);
    } catch (error) {
      if (mountedRef.current)
        toast.error((error as Error)?.message || 'Generation failed');
    } finally {
      inFlightRef.current = false;
      if (mountedRef.current) setStarting(false);
    }
  };

  const submit = () => {
    const prompt = (draft ?? '').trim();
    if (!prompt) {
      // Never a dead click: offer an example, but let the visitor confirm it.
      setDraft(promptExamples[0]?.prompt ?? '');
      setExampleFilled(true);
      onTrack?.('example_used', { from: 'empty_prompt' });
      textareaRef.current?.focus();
      return;
    }
    setExampleFilled(false);
    startRun(prompt, activeTab?.id ?? tabs[0]?.id ?? '');
  };

  const onTextareaKeyDown = (e: ReactKeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      if (phase !== 'rendering') submit();
    }
  };

  const stageLabel =
    stages[
      Math.min(stages.length - 1, Math.floor((progress / 100) * stages.length))
    ] ?? stages[0];

  const isAudioResult = result?.tabId === 'audio';
  const resultAspect =
    ASPECT_FRAME[result?.aspectId ?? '16:9'] ?? 'aspect-video';
  const resultWrap = ASPECT_WRAP[result?.aspectId ?? '16:9'] ?? 'max-w-[640px]';
  const selectModel = (id: string) => {
    onTrack?.('model_selected', { model: id });
    setModelByTab((prev) => ({ ...prev, [activeTab.id]: id }));
    setModelsOpen(false);
  };
  const scenes = {
    examples: promptExamples,
    usePromptLabel,
    currentPrompt: draft,
    disabled: starting || phase === 'rendering',
    onSelect: (prompt: string) => {
      onTrack?.('example_used', { from: 'scene' });
      setDraft(prompt);
      setExampleFilled(false);
      if (!compact) textareaRef.current?.focus({ preventScroll: true });
    },
  };

  return (
    <div className="flex w-full flex-col items-center">
      {header}
      {!compact && <SceneWall {...scenes} label={examplesLabel} />}

      {/* Composer panel */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (phase !== 'rendering') submit();
        }}
        className="relative z-10 w-full max-w-[984px] rounded-[24px] bg-[var(--sv-card)] p-3 text-[var(--sv-ink)] shadow-[0_30px_60px_-30px_rgba(18,15,11,0.5)] max-sm:has-[textarea:focus]:ring-2 max-sm:has-[textarea:focus]:ring-[var(--sv-iris-bright)] sm:-mt-12 sm:rounded-[28px] sm:p-4"
      >
        <fieldset
          disabled={starting || phase === 'rendering'}
          className="min-w-0 sm:flex sm:flex-col"
        >
          {/* Prompt textarea — Enter generates, Shift+Enter breaks a line */}
          <textarea
            data-clarity-mask="true"
            ref={textareaRef}
            rows={2}
            maxLength={2000}
            value={draft ?? ''}
            onChange={(e) => {
              setDraft(e.target.value);
              if (!promptStartedRef.current) {
                promptStartedRef.current = true;
                onTrack?.('prompt_started', { mode: activeId });
              }
              setExampleFilled(false);
            }}
            onKeyDown={onTextareaKeyDown}
            placeholder={
              compact
                ? mobile.prompt
                : draft === null && typed
                  ? `${typed}▍`
                  : (activeTab?.placeholder ?? '')
            }
            aria-label={compact ? mobile.prompt : activeTab?.placeholder}
            disabled={starting || phase === 'rendering'}
            className="min-h-[64px] w-full resize-none rounded-2xl bg-transparent px-2 py-1.5 text-[16.5px] leading-relaxed text-[var(--sv-ink)] placeholder:text-[var(--sv-soft)] focus:outline-none disabled:opacity-60 max-sm:block max-sm:field-sizing-content max-sm:max-h-44 max-sm:min-h-24 max-sm:font-sans max-sm:text-base max-sm:leading-6 max-sm:tracking-normal"
          />

          {/* Toolbar: settings + Generate. Last row of the panel on desktop;
              on phones the price line stays under the button. */}
          <div className="mt-2 flex flex-wrap items-center gap-1.5 max-sm:flex-nowrap max-sm:justify-between max-sm:gap-2 sm:order-2 sm:mt-2.5 sm:gap-2 sm:border-t sm:border-[var(--sv-line)] sm:pt-3">
            {/* Model dropdown */}
            <div ref={modelMenuRef} className="relative max-sm:hidden">
              <button
                type="button"
                aria-haspopup="listbox"
                aria-expanded={modelsOpen}
                onClick={() => setModelsOpen((v) => !v)}
                className="sv-meta inline-flex h-8 items-center gap-1.5 rounded-full px-2.5 text-[12.5px] font-medium text-[var(--sv-ink)] ring-1 ring-[var(--sv-line)] transition-colors hover:bg-[var(--sv-ink)]/10"
              >
                <ModelLogo id={activeModelId} size={15} />
                <span>{activeModel?.label}</span>
                <ChevronDown
                  size={13}
                  className={cn(
                    'transition-transform',
                    modelsOpen && 'rotate-180'
                  )}
                  aria-hidden
                />
              </button>
              {modelsOpen && (
                <div
                  role="listbox"
                  className="absolute bottom-10 left-0 z-20 max-h-80 min-w-60 overflow-auto rounded-3xl bg-[var(--sv-card)] p-1.5 shadow-2xl ring-1 shadow-black/20 ring-[var(--sv-line)]"
                >
                  {activeTab?.models.map((model) => {
                    const active = model.id === activeModel?.id;
                    return (
                      <button
                        key={model.id}
                        type="button"
                        role="option"
                        aria-selected={active}
                        onClick={() => selectModel(model.id)}
                        className={cn(
                          'flex h-11 w-full items-center justify-between gap-3 rounded-2xl px-3 text-left text-[15px] font-semibold text-[var(--sv-ink)] transition-colors hover:bg-[var(--sv-ink)]/[0.07]',
                          active && 'bg-[var(--sv-ink)]/[0.07]'
                        )}
                      >
                        <span className="flex min-w-0 items-center gap-3">
                          <ModelLogo id={model.id} size={22} />
                          {model.label}
                        </span>
                        {active && (
                          <Check
                            size={16}
                            className="shrink-0 text-[var(--sv-iris)]"
                            aria-hidden
                          />
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <VideoSettings
              compact={compact}
              mobile={mobile}
              activeModel={activeModel}
              models={activeTab.models}
              onModelChange={selectModel}
            >
              {/* Aspect chips */}
              {aspectOptions && (
                <div className="max-sm:grid max-sm:gap-1.5 sm:contents">
                  <span className="text-left text-xs font-medium text-[var(--sv-soft)] sm:hidden">
                    {settingsLabels.aspect}
                  </span>
                  <ChipGroup
                    label={settingsLabels.aspect}
                    options={aspectOptions}
                    value={activeAspectId}
                    onChange={(id) =>
                      setAspectByTab((prev) => ({
                        ...prev,
                        [activeTab.id]: id,
                      }))
                    }
                  />
                </div>
              )}

              {/* Quality chips */}
              {activeCatalogModel && (
                <div className="max-sm:grid max-sm:gap-1.5 sm:contents">
                  <span className="text-left text-xs font-medium text-[var(--sv-soft)] sm:hidden">
                    {settingsLabels.quality}
                  </span>
                  <ChipGroup
                    label={settingsLabels.quality}
                    options={activeCatalogModel.qualities.map((id) => ({
                      id,
                      label: id,
                    }))}
                    value={activeQualityId}
                    onChange={(id) =>
                      setQualityByModel((prev) => ({
                        ...prev,
                        [activeModelId]: id,
                      }))
                    }
                  />
                </div>
              )}

              {durationOptions.length > 0 && (
                <div className="max-sm:grid max-sm:gap-1.5 sm:contents">
                  <span className="text-left text-xs font-medium text-[var(--sv-soft)] sm:hidden">
                    {durationLabel}
                  </span>
                  <ChipGroup
                    label={durationLabel}
                    options={durationOptions.map((seconds) => ({
                      id: String(seconds),
                      label: `${seconds}s`,
                    }))}
                    value={String(activeDuration)}
                    onChange={(id) =>
                      setDurationByModel((prev) => ({
                        ...prev,
                        [activeModelId]: Number(id),
                      }))
                    }
                  />
                </div>
              )}

              {/* Preserve the original copy for the style control. */}
              <button
                type="button"
                disabled
                className="sv-meta inline-flex h-8 cursor-not-allowed items-center gap-1.5 rounded-full px-2.5 text-[12px] text-[var(--sv-soft)]/60 ring-1 ring-[var(--sv-line)] max-sm:hidden"
              >
                <Palette size={13} aria-hidden />
                {styleLabel}
              </button>

              {/* Fast toggle — picks the provider's fast lane (model variant or
              prompt priority) on the server. */}
              {!fastAvailable ? null : compact ? (
                <label className="flex min-h-11 items-center gap-1.5 border-t border-[var(--sv-line)] pt-3 text-sm">
                  <FastForward size={16} aria-hidden />
                  {fastLabel}
                  <Switch
                    aria-label={fastLabel}
                    className="ml-auto data-checked:bg-[var(--sv-iris-strong)] data-unchecked:bg-[var(--sv-ink)]/20"
                    checked={fastOn}
                    onCheckedChange={setFastOn}
                  />
                </label>
              ) : (
                <button
                  type="button"
                  aria-pressed={fastOn}
                  onClick={() => setFastOn((v) => !v)}
                  className={cn(
                    'sv-meta inline-flex h-8 items-center gap-1.5 rounded-full px-2.5 text-[12px] ring-1 transition-colors max-sm:h-11 max-sm:justify-center max-sm:rounded-full max-sm:font-sans max-sm:tracking-normal max-sm:focus-visible:outline-2 max-sm:focus-visible:outline-[var(--sv-iris)]',
                    fastOn
                      ? 'bg-[var(--sv-iris-strong)]/15 text-[var(--sv-ink)] ring-[var(--sv-iris)]/50'
                      : 'text-[var(--sv-soft)] ring-[var(--sv-line)] hover:text-[var(--sv-ink)]'
                  )}
                >
                  <FastForward size={13} aria-hidden />
                  {fastLabel}
                </button>
              )}
            </VideoSettings>

            {/* Generate — the panel's primary action, bottom right */}
            <button
              type="submit"
              disabled={starting || phase === 'rendering'}
              className="sv-press ml-auto inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-full bg-[var(--sv-iris-strong)] px-5 text-[14.5px] font-semibold text-[var(--sv-cta-fg)] hover:bg-[var(--sv-iris-deep)] disabled:cursor-wait max-sm:min-w-[38%] max-sm:px-4 max-sm:focus-visible:outline-2 max-sm:focus-visible:outline-offset-2 max-sm:focus-visible:outline-[var(--sv-iris)] max-sm:disabled:opacity-70 sm:h-9 sm:gap-1.5 sm:px-4 sm:text-[13px]"
            >
              {starting || phase === 'rendering' ? (
                <>
                  <Loader2 size={16} className="animate-spin" aria-hidden />
                  <span className="tabular-nums">{Math.round(progress)}%</span>
                </>
              ) : (
                <>
                  <Sparkles
                    className="size-4 shrink-0 sm:size-3.5"
                    aria-hidden
                  />
                  {generateLabel}
                </>
              )}
            </button>
          </div>
          <p
            aria-live="polite"
            aria-atomic="true"
            className="px-2 text-[13px] leading-relaxed text-balance tabular-nums max-sm:mt-2 max-sm:border-t max-sm:border-[var(--sv-line)] max-sm:pt-2 max-sm:text-center max-sm:text-[var(--sv-ink)] sm:order-1 sm:mt-1 sm:text-right sm:text-[var(--sv-soft)]"
          >
            {priceNote(current)}
          </p>
        </fieldset>
      </form>

      {!draft?.trim() && phase === 'idle' && (
        <p className="mt-4 text-sm leading-relaxed text-white/90 max-sm:hidden">
          {examplesLabel}
        </p>
      )}

      {exampleFilled && phase === 'idle' && (
        <p
          role="status"
          className="mt-3 text-sm leading-relaxed text-[var(--sv-iris-bright)]"
        >
          {exampleFilledHint}
        </p>
      )}

      {phase === 'idle' && (
        <MobileSceneStrip {...scenes} label={mobile.scenes} />
      )}

      {/* Render monitor / result card */}
      {result && (
        <div
          ref={stageRef}
          data-private-media=""
          data-clarity-mask="true"
          className="sv-enter mt-4 w-full max-w-[640px]"
          style={{ '--i': 0 } as CSSProperties}
        >
          <div
            className={cn(
              'relative mx-auto w-full overflow-hidden rounded-[28px] bg-[#211d18] ring-1 ring-white/10',
              resultAspect,
              resultWrap
            )}
          >
            {phase === 'rendering' ? (
              <>
                <div className="sv-scan absolute inset-0" />
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 px-6 text-center">
                  <span className="sv-meta rounded-full border border-white/40 bg-black/40 px-2.5 py-1 text-[11px] text-white backdrop-blur">
                    {result.mediaLabel}
                  </span>
                  <p
                    className="text-[15px] font-medium text-white/90"
                    role="status"
                    aria-live="polite"
                  >
                    {retrying ? delivery.retryLabel : stageLabel}
                  </p>
                  <div className="text-[32px] leading-none font-semibold text-white tabular-nums">
                    {Math.round(progress)}%
                  </div>
                </div>
                <p className="sv-meta absolute inset-x-3 top-3 truncate rounded-full bg-black/50 px-2.5 py-1 text-[11px] text-white/90 backdrop-blur">
                  “{result.prompt}”
                </p>
                <div className="absolute inset-x-0 bottom-0 h-1 bg-white/10">
                  <div
                    className="h-full bg-[var(--sv-iris-bright)] transition-[width] duration-150"
                    style={{ width: `${progress}%` }}
                  />
                </div>
              </>
            ) : result.tabId === 'video' ? (
              <video
                src={result.url}
                controls
                playsInline
                preload="metadata"
                aria-label={result.mediaLabel}
                className="h-full w-full bg-black object-contain"
              />
            ) : (
              /* Audio result — custom player over an equalizer */
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-5 px-8">
                <audio
                  ref={audioRef}
                  src={result.url}
                  loop
                  onPlay={() => setAudioPlaying(true)}
                  onPause={() => setAudioPlaying(false)}
                />
                <button
                  type="button"
                  onClick={() => {
                    const el = audioRef.current;
                    if (!el) return;
                    if (el.paused)
                      el.play().catch(() => setAudioPlaying(false));
                    else el.pause();
                  }}
                  aria-label={audioPlaying ? pauseLabel : playLabel}
                  className="sv-press inline-flex h-14 w-14 items-center justify-center rounded-full bg-white text-[#211d18] hover:bg-[#eedfc0]"
                >
                  {audioPlaying ? (
                    <Pause size={20} fill="currentColor" aria-hidden />
                  ) : (
                    <Play
                      size={20}
                      fill="currentColor"
                      className="ml-0.5"
                      aria-hidden
                    />
                  )}
                </button>
                <div
                  className={cn(
                    'sv-eq w-full max-w-[300px]',
                    !audioPlaying && 'sv-eq-paused'
                  )}
                  aria-hidden
                >
                  {Array.from({ length: 24 }, (_, i) => (
                    <span
                      key={i}
                      style={
                        {
                          '--i': i,
                          '--sv-eq-h': 0.45 + ((i * 7) % 10) / 12,
                        } as CSSProperties
                      }
                    />
                  ))}
                </div>
              </div>
            )}

            {/* Result chrome — small chips off the bottom edge so native video
                controls stay clickable. */}
            {phase === 'done' && (
              <div className="pointer-events-none absolute inset-x-3 top-3 flex items-start justify-between gap-2">
                <span className="sv-meta inline-flex items-center gap-1 rounded-full bg-black/55 px-2.5 py-1 text-[11px] font-medium text-white backdrop-blur">
                  <Check
                    size={11}
                    className="text-[var(--sv-iris-bright)]"
                    aria-hidden
                  />
                  {readyLabel}
                </span>
                <span className="sv-meta ml-auto rounded-full bg-black/55 px-2.5 py-1 text-[11px] text-white/85 backdrop-blur">
                  {result.mediaLabel}
                  {result.meta ? ` · ${result.meta}` : ''}
                </span>
              </div>
            )}
          </div>

          {/* Caption row — actions + disclosure */}
          {phase === 'done' && (
            <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
              <p className="sv-meta max-w-md text-[12px] leading-relaxed text-white/85">
                {result.delivery === 'account'
                  ? delivery.accountResult
                  : result.delivery === 'email'
                    ? delivery.emailResult
                    : delivery.temporaryResult}
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => startRun(result.prompt, result.tabId)}
                  className="sv-press inline-flex items-center gap-1.5 rounded-full border border-white/40 px-3.5 py-1.5 text-[12.5px] font-medium text-white transition-colors hover:border-[var(--sv-iris)]/60 hover:text-white"
                >
                  <RefreshCw size={13} aria-hidden />
                  {againLabel}
                </button>
                {result.downloadUrl ? (
                  <a
                    href={result.downloadUrl}
                    download
                    onClick={() =>
                      onTrack?.('result_downloaded', { from: 'paid' })
                    }
                    className="sv-press inline-flex min-h-10 items-center gap-1.5 rounded-full bg-white px-4 py-2 text-[12.5px] font-semibold text-[#211d18] hover:bg-[#eedfc0]"
                  >
                    {delivery.downloadLabel}
                    <ArrowRight size={13} aria-hidden />
                  </a>
                ) : null}
                {result.delivery === 'account' && (
                  <Link
                    href="/settings/works"
                    className="inline-flex min-h-10 items-center rounded-full border border-white/40 px-4 text-[12.5px] text-white"
                  >
                    {delivery.worksLabel}
                  </Link>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Delivery advice only matters once there is something to generate. */}
      {phase === 'idle' && !!draft?.trim() ? (
        <GeneratorGuide delivery={delivery} />
      ) : null}
    </div>
  );
}
