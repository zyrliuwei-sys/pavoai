import { m } from '@/paraglide/messages.js';
import { LandingWhatsNew } from '@/components/landing/whats-new';

/**
 * Models: each tile opens the generator with that model selected.
 */
export function WhatsNew() {
  return (
    <LandingWhatsNew
      title={m['lp.new.title']()}
      cards={[
        {
          badge: m['lp.new.c1_badge'](),
          title: m['lp.new.c1_title'](),
          description: m['lp.new.c1_desc'](),
          href: '/?mode=video&preset=standard#generator',
        },
        {
          badge: m['lp.new.c2_badge'](),
          title: m['lp.new.c2_title'](),
          description: m['lp.new.c2_desc'](),
          href: '/?mode=video&preset=economy#generator',
        },
      ]}
    />
  );
}
