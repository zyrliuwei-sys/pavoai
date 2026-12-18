import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import test from 'node:test';

import { EVO_MODELS } from '../src/config/ai-pricing';
import { getPaywallSamples } from '../src/config/landing-media';

const { videos } = JSON.parse(
  readFileSync(
    new URL('../docs/research/video-sources.json', import.meta.url),
    'utf8'
  )
) as {
  videos: { file: string; sourceType: string; displayDuration: string }[];
};

for (const [id, model] of Object.entries(EVO_MODELS)) {
  if (model.kind !== 'video') continue;
  test(`${id} offers three distinct local samples with matching durations`, () => {
    const samples = getPaywallSamples(id);
    assert.equal(samples.length, 3);
    assert.equal(new Set(samples.map((sample) => sample.src)).size, 3);
    for (const { src, poster, duration } of samples) {
      // Checkout serves a smaller copy so a click plays without a long wait.
      assert.match(src, /-paywall\.mp4$/);
      const bytes = statSync(new URL(`../public${src}`, import.meta.url)).size;
      assert.ok(bytes < 450_000, `${src} is ${bytes} bytes`);
      const source = videos.find(
        (video) => video.file === src.replace('-paywall', '')
      );
      assert.equal(source?.sourceType, 'user-provided');
      assert.equal(source?.displayDuration, duration);
      for (const path of [src, poster]) {
        assert.match(path, /^\/media\/landing\//);
        assert.ok(
          statSync(new URL(`../public${path}`, import.meta.url)).size > 0
        );
      }
    }
  });
}
