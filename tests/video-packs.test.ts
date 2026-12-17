import assert from 'node:assert/strict';
import test from 'node:test';

import {
  EVO_MODELS,
  evoCostCredits,
  evoDurationOptions,
} from '../src/config/ai-pricing';
import { CREDIT_PACK_TIERS, pricingCatalog } from '../src/config/pricing';
import { checkoutCustomer } from '../src/lib/checkout-customer';
import { videoPacks } from '../src/lib/video-packs';

const plans = CREDIT_PACK_TIERS.map(
  (tier) => pricingCatalog[`${tier}_lifetime`]
);

test('the minimum pack updates with length, quality, speed and region', () => {
  const seed = {
    modelId: 'seedance-2-0',
    aspect: '16:9',
    quality: '720p',
    fast: false,
    duration: 8,
  };
  for (const [quality, duration, fast, amount] of [
    ['720p', 8, false, 990],
    ['720p', 10, false, 1990],
    ['1080p', 8, false, 1990],
    ['1080p', 10, false, 2990],
    ['720p', 10, true, 990],
  ] as const) {
    const [first] = videoPacks([...plans].reverse(), {
      ...seed,
      quality,
      duration,
      fast,
    });
    assert.equal(first.priceInCents, amount);
  }
  const local = plans.map((p) => ({
    ...p,
    shown: { cents: p.cnyPriceInCents!, currency: 'cny' },
  }));
  const [grok] = videoPacks(local, {
    ...seed,
    modelId: 'grok-imagine-video-1-5-lite',
  });
  assert.equal(grok.shown.cents, 6800);
  assert.equal(grok.videos, 9);
  assert.equal(
    videoPacks(local, { ...seed, duration: 10 })[0].shown.cents,
    13600
  );
});

test('every selectable video configuration quotes the smallest eligible pack', () => {
  for (const [modelId, model] of Object.entries(EVO_MODELS)) {
    if (model.kind !== 'video') continue;
    for (const duration of evoDurationOptions(model))
      for (const quality of model.qualities)
        for (const fast of [false, true]) {
          const cost = evoCostCredits(model, quality, fast, duration);
          const result = videoPacks(plans, {
            modelId,
            quality,
            fast,
            duration,
            aspect: '16:9',
          });
          assert.ok(result.length > 0);
          assert.deepEqual(
            result.map((p) => p.productId),
            plans.filter((p) => p.credits >= cost).map((p) => p.productId)
          );
          for (const p of result)
            assert.equal(p.videos, Math.floor(p.credits / cost));
        }
  }
});

test('only actual account details are sent to the payment provider', () => {
  const user = { name: 'Buyer', email: 'buyer@example.test' };
  assert.deepEqual(checkoutCustomer(user), user);
  assert.equal(checkoutCustomer({ ...user, isAnonymous: true }), undefined);
  assert.equal(
    checkoutCustomer({ ...user, email: 'anon@anonymous.placeholder.invalid' }),
    undefined
  );
  assert.equal(checkoutCustomer({ ...user, email: '  ' }), undefined);
});
