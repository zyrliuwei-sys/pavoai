import { useEffect, useRef, useState, type CSSProperties } from 'react';

import type { GeneratorPromptExample } from '@/components/landing/generator-guide';

/** How long one scene stays in front while the wall introduces its clips. */
const STEP_MS = 4500;

/** Signed distance of a panel from the front one, the short way round. */
function offsetFrom(front: number, index: number, count: number) {
  const steps = (((index - front) % count) + count) % count;
  return steps > count / 2 ? steps - count : steps;
}

/**
 * Clips on a curved wall, like a wraparound cinema. Every panel is a button
 * that turns the wall to it and fills its prompt. Only the front clip plays:
 * the wall makes one lap on its own, and stops for good once it is used.
 */
export function SceneWall({
  examples,
  label,
  usePromptLabel,
  currentPrompt,
  disabled,
  onSelect,
}: {
  examples: GeneratorPromptExample[];
  label: string;
  usePromptLabel: string;
  currentPrompt: string | null;
  disabled: boolean;
  onSelect: (prompt: string) => void;
}) {
  const rootRef = useRef<HTMLDivElement>(null);
  const count = examples.length;
  const [{ front, previous }, setTurn] = useState({ front: 0, previous: 0 });
  // Clips wait for the browser, so the server sends light stills only.
  const [playing, setPlaying] = useState(false);
  const [used, setUsed] = useState(false);
  const touring = !used && !disabled && currentPrompt === null;

  const turnTo = (index: number) =>
    setTurn((turn) =>
      turn.front === index ? turn : { front: index, previous: turn.front }
    );

  useEffect(() => {
    const root = rootRef.current;
    const connection = (
      navigator as Navigator & { connection?: { saveData?: boolean } }
    ).connection;
    if (
      !root ||
      !touring ||
      connection?.saveData ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    )
      return;

    setPlaying(true);
    let inView = true;
    let step = 0;
    const observer = new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
    });
    observer.observe(root);
    const timer = window.setInterval(() => {
      if (!inView || document.hidden || root.matches(':hover')) return;
      step += 1;
      setTurn((turn) => ({
        front: (turn.front + 1) % count,
        previous: turn.front,
      }));
      if (step >= count) {
        setPlaying(false);
        window.clearInterval(timer);
      }
    }, STEP_MS);
    return () => {
      window.clearInterval(timer);
      observer.disconnect();
    };
  }, [count, touring]);

  return (
    <div ref={rootRef} role="group" aria-label={label} className="sv-wall">
      {examples.map((example, index) => {
        const offset = offsetFrom(front, index, count);
        // Panels leaving one end re-enter at the other: jump, don't fly across.
        const wraps =
          Math.abs(offset - offsetFrom(previous, index, count)) > count / 2;
        return (
          <button
            key={example.prompt}
            type="button"
            className="sv-wall-panel"
            data-wraps={wraps}
            aria-pressed={currentPrompt === example.prompt}
            aria-label={`${usePromptLabel}: ${example.prompt}`}
            title={example.title}
            disabled={disabled}
            onFocus={() => {
              setUsed(true);
              turnTo(index);
            }}
            onClick={() => {
              setUsed(true);
              setPlaying(
                !window.matchMedia('(prefers-reduced-motion: reduce)').matches
              );
              turnTo(index);
              onSelect(example.prompt);
            }}
            style={{ '--k': offset, '--n': Math.abs(offset) } as CSSProperties}
          >
            <img src={example.video.poster} alt="" width={640} height={360} />
            {playing && offset === 0 ? (
              <video
                src={example.video.src}
                poster={example.video.poster}
                autoPlay
                muted
                loop
                playsInline
                aria-hidden
              />
            ) : null}
          </button>
        );
      })}
    </div>
  );
}
