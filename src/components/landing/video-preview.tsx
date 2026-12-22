import { useEffect, useRef, useState } from 'react';
import { LoaderCircle, Pause, Play } from 'lucide-react';

import { cn } from '@/lib/utils';

export interface PreviewVideo {
  src: string;
  poster: string;
  duration: string;
}

interface VideoPreviewProps {
  video: PreviewVideo;
  alt: string;
  playLabel: string;
  pauseLabel: string;
  className?: string;
  /** Moves the play button when the frame has no usable top-right corner. */
  buttonClassName?: string;
  /** Show a poster until the visitor plays the clip once. */
  clickToPlay?: boolean;
  /** Once per explicit play, after frames actually start playing. */
  onManualPlay?: () => void;
}

/** Load nearby clips, play visible clips, and keep a real frame as the poster. */
export function VideoPreview({
  video,
  alt,
  playLabel,
  pauseLabel,
  className,
  buttonClassName,
  clickToPlay = false,
  onManualPlay,
}: VideoPreviewProps) {
  const pendingPlay = useRef(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const [loaded, setLoaded] = useState(false);
  const [inView, setInView] = useState(false);
  const [visible, setVisible] = useState(true);
  const [autoplayAllowed, setAutoplayAllowed] = useState(false);
  const [userPlayback, setUserPlayback] = useState<boolean | null>(null);
  const [playing, setPlaying] = useState(false);
  // Clicked, but no frame has played yet.
  const [starting, setStarting] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const connection = (
      navigator as Navigator & { connection?: { saveData?: boolean } }
    ).connection;
    const updatePreference = () =>
      setAutoplayAllowed(!motion.matches && !connection?.saveData);
    const updateVisibility = () => setVisible(!document.hidden);
    updatePreference();
    updateVisibility();
    motion.addEventListener('change', updatePreference);
    document.addEventListener('visibilitychange', updateVisibility);

    const loadObserver = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setLoaded(true);
          loadObserver.disconnect();
        }
      },
      { rootMargin: '200px' }
    );
    const playObserver = new IntersectionObserver(
      ([entry]) => setInView(entry.isIntersecting),
      { threshold: 0.1 }
    );
    loadObserver.observe(container);
    playObserver.observe(container);

    return () => {
      loadObserver.disconnect();
      playObserver.disconnect();
      motion.removeEventListener('change', updatePreference);
      document.removeEventListener('visibilitychange', updateVisibility);
    };
  }, []);

  useEffect(() => {
    const element = videoRef.current;
    if (!element || !loaded || failed) return;
    if (
      inView &&
      visible &&
      (userPlayback ?? (!clickToPlay && autoplayAllowed))
    ) {
      // Autoplay can be denied by browser policy; the play button remains usable.
      void element.play().catch(() => {});
    } else {
      element.pause();
    }
  }, [
    autoplayAllowed,
    clickToPlay,
    failed,
    inView,
    loaded,
    userPlayback,
    visible,
  ]);

  const togglePlayback = () => {
    const element = videoRef.current;
    // A second click while the clip loads must not cancel it.
    if (!element || starting) return;
    if (element.paused) {
      pendingPlay.current = true;
      setStarting(true);
      setUserPlayback(true);
      void element.play().catch(() => setStarting(false));
    } else {
      pendingPlay.current = false;
      setUserPlayback(false);
      element.pause();
    }
  };

  return (
    <div
      ref={containerRef}
      className={cn('absolute inset-0 overflow-hidden bg-black', className)}
    >
      {failed ? (
        <img
          src={video.poster}
          alt={alt}
          loading="lazy"
          className="sv-grade h-full w-full object-cover"
        />
      ) : (
        <>
          <video
            ref={videoRef}
            src={loaded ? video.src : undefined}
            poster={video.poster}
            aria-label={alt}
            muted
            loop={!clickToPlay}
            playsInline
            // A click should start at once, so fetch the one clip on show.
            preload={clickToPlay ? 'auto' : 'none'}
            onPlaying={() => {
              setStarting(false);
              setPlaying(true);
              if (pendingPlay.current) {
                pendingPlay.current = false;
                onManualPlay?.();
              }
            }}
            onPause={() => {
              setStarting(false);
              setPlaying(false);
            }}
            onEnded={() => setUserPlayback(false)}
            onError={() => setFailed(true)}
            className="sv-grade h-full w-full object-cover"
          />
          <button
            type="button"
            onClick={togglePlayback}
            aria-label={`${playing ? pauseLabel : playLabel}: ${alt}`}
            aria-busy={starting}
            title={playing ? pauseLabel : playLabel}
            className={cn(
              'absolute z-20 flex items-center justify-center text-[#211d18] transition focus-visible:outline-2 focus-visible:outline-white',
              clickToPlay
                ? 'group inset-0 size-full focus-visible:-outline-offset-4'
                : 'size-9 rounded-full bg-white/90 hover:bg-white focus-visible:outline-offset-2',
              buttonClassName ?? (!clickToPlay && 'top-3 right-3')
            )}
          >
            <span
              className={cn(
                'grid place-items-center',
                clickToPlay &&
                  'rounded-full bg-white/85 shadow-sm backdrop-blur-md transition group-hover:bg-white',
                clickToPlay &&
                  (playing
                    ? 'absolute right-3 bottom-3 size-8'
                    : 'size-12 sm:size-14')
              )}
            >
              {starting ? (
                <LoaderCircle
                  className="animate-spin"
                  size={clickToPlay ? 24 : 15}
                  aria-hidden
                />
              ) : playing ? (
                <Pause size={13} fill="currentColor" aria-hidden />
              ) : (
                <Play
                  className={clickToPlay ? 'ml-0.5' : undefined}
                  size={clickToPlay ? 22 : 13}
                  fill="currentColor"
                  aria-hidden
                />
              )}
            </span>
          </button>
        </>
      )}
    </div>
  );
}
