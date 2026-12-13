import { Link } from '@/core/i18n/navigation';
import { cn } from '@/lib/utils';
import { m } from '@/paraglide/messages.js';
import { buttonVariants } from '@/components/ui/button';

/** Next step for readers who arrive on an article or info page. */
export function GeneratorCta({ className }: { className?: string }) {
  return (
    <aside
      className={cn(
        'border-border bg-card flex flex-col items-start justify-between gap-4 rounded-2xl border p-5 sm:flex-row sm:items-center sm:p-6',
        className
      )}
    >
      <div>
        <p className="text-foreground text-lg font-semibold">
          {m['lp.cta.title']()}
        </p>
        <p className="text-muted-foreground mt-1 text-sm leading-relaxed">
          {m['lp.cta.body']()}
        </p>
      </div>
      <Link href="/" className={cn(buttonVariants({ size: 'lg' }), 'shrink-0')}>
        {m['lp.cta.button']()}
      </Link>
    </aside>
  );
}
