import { landingVideos } from '@/config/landing-media';
import { m } from '@/paraglide/messages.js';
import { useLimitedVideoModels } from '@/hooks/use-limited-video-models';
import { LandingHowItWorks } from '@/components/landing/how-it-works';

/**
 * How it works — four steps, each beside a cinematic AI clip.
 */
export function HowItWorks() {
  const models = useLimitedVideoModels();
  return (
    <LandingHowItWorks
      title={m['lp.how.title']()}
      playLabel={m['lp.hero.play']()}
      pauseLabel={m['lp.hero.pause']()}
      steps={[
        {
          title: m['lp.how.s1'](),
          description: models ? m['lp.how.s1d_models']() : m['lp.how.s1d'](),
          video: landingVideos['user-lab-tornado'],
        },
        {
          title: m['lp.how.s2'](),
          description: m['lp.how.s2d'](),
          video: landingVideos['user-crystal-whale'],
        },
        {
          title: m['lp.how.s3'](),
          description: m['lp.how.s3d'](),
          video: landingVideos['user-dragon'],
        },
        {
          title: m['lp.how.s4'](),
          description: m['lp.how.s4d'](),
          video: landingVideos['user-neon-drive'],
        },
      ]}
    />
  );
}
