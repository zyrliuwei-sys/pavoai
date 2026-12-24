import assert from 'node:assert/strict';
import { test } from 'node:test';
import Stripe from 'stripe';

import { pricingCatalog } from '../src/config/pricing';
import { StripeProvider } from '../src/core/payment/stripe';
import {
  PaymentEventType,
  PaymentStatus,
  PaymentType,
} from '../src/core/payment/types';
import { checkoutCustomer } from '../src/lib/checkout-customer';
import { checkoutItemName } from '../src/server/payment/item-name';

const signingSecret = 'isolated-stripe-webhook-fixture';

function provider(managedPayments = true) {
  return new StripeProvider({
    secretKey: 'isolated-stripe-api-fixture',
    publishableKey: '',
    signingSecret,
    managedPayments,
    allowedPaymentMethods: ['card', 'alipay', 'wechat_pay'],
  });
}

function stubCheckout(instance: StripeProvider) {
  const requests: any[] = [];
  (instance as any).client = {
    checkout: {
      sessions: {
        create: async (params: any) => {
          if (params.managed_payments?.enabled) {
            assert.ok(params.line_items[0].price_data.product_data.tax_code);
            assert.equal(params.invoice_creation, undefined);
            assert.equal(params.payment_method_types, undefined);
            assert.equal(params.payment_method_options, undefined);
          }
          requests.push(params);
          return {
            id: 'cs_fixture',
            url: 'https://checkout.stripe.com/fixture',
          };
        },
      },
    },
  };
  return requests;
}

test('every AI pack and subscription creates Managed Payments checkout with its catalog classification and price', async () => {
  const instance = provider();
  const requests = stubCheckout(instance);
  const products = Object.values(pricingCatalog).filter((p) => !p.kind);
  assert.equal(products.length, 10);
  for (const product of products) {
    await instance.createPayment({
      order: {
        productId: product.productId,
        description: product.productName,
        taxCode: product.taxCode,
        type: product.type,
        price: { amount: product.priceInCents, currency: product.currency },
        plan: product.plan,
        successUrl: 'https://pavoai.net/api/payment/callback',
        cancelUrl: 'https://pavoai.net/pricing',
      },
    });
    const params = requests.at(-1);
    const price = params.line_items[0].price_data;
    assert.equal(price.unit_amount, product.priceInCents);
    assert.equal(price.currency, product.currency);
    assert.equal(
      price.product_data.tax_code,
      /^(starter|plus)_/.test(product.productId)
        ? 'txcd_10105001'
        : 'txcd_10105002'
    );
    assert.deepEqual(params.managed_payments, { enabled: true });
    assert.equal(params.mode, product.plan ? 'subscription' : 'payment');
    assert.equal(price.recurring?.interval, product.plan?.interval);
  }
});

test('Managed Payments leaves CNY payment methods to Stripe', async () => {
  const instance = provider();
  const requests = stubCheckout(instance);
  await instance.createPayment({
    order: {
      type: PaymentType.ONE_TIME,
      description: 'AI credits',
      taxCode: 'txcd_10105001',
      price: { amount: 990, currency: 'cny' },
    },
  });
  assert.equal(requests.length, 1);
});

test('ordinary Stripe checkout retains invoices and configured CNY payment methods', async () => {
  const instance = provider(false);
  const requests = stubCheckout(instance);
  await instance.createPayment({
    order: {
      type: PaymentType.ONE_TIME,
      description: 'Ordinary checkout',
      price: { amount: 990, currency: 'cny' },
    },
  });
  assert.equal(requests[0].managed_payments, undefined);
  assert.deepEqual(requests[0].invoice_creation, { enabled: true });
  assert.deepEqual(requests[0].payment_method_types, [
    'card',
    'wechat_pay',
    'alipay',
  ]);
});

test('an order that bypasses Managed Payments gets an ordinary checkout on the same account', async () => {
  const instance = provider();
  const requests = stubCheckout(instance);
  const order = {
    type: PaymentType.ONE_TIME,
    description: 'AI credits',
    taxCode: 'txcd_10105001',
    bypassManagedPayments: true,
  };
  await instance.createPayment({
    order: { ...order, price: { amount: 990, currency: 'usd' } },
  });
  await instance.createPayment({
    order: { ...order, price: { amount: 6800, currency: 'cny' } },
  });
  for (const params of requests) {
    assert.equal(params.managed_payments, undefined);
    assert.deepEqual(params.invoice_creation, { enabled: true });
  }
  // USD: Stripe picks from what the dashboard has approved.
  assert.equal(requests[0].payment_method_types, undefined);
  assert.deepEqual(requests[1].payment_method_types, [
    'card',
    'wechat_pay',
    'alipay',
  ]);
  assert.equal(requests[1].payment_method_options.wechat_pay.client, 'web');
  assert.equal(requests[1].line_items[0].price_data.unit_amount, 6800);
});

test('an unclassified product is rejected before Stripe calls, without assigning an AI classification to guest posts', async () => {
  const instance = provider();
  const requests = stubCheckout(instance);
  assert.equal(pricingCatalog.guest_post_standard.taxCode, undefined);
  await assert.rejects(
    instance.createPayment({
      order: {
        type: PaymentType.ONE_TIME,
        description: 'Guest post',
        customer: { email: 'buyer@example.test' },
        price: { amount: 9900, currency: 'usd' },
      },
    }),
    /product tax code is required/
  );
  assert.equal(requests.length, 0);
});

test('anonymous Stripe checkout skips customer lookup and billing prefill', async () => {
  const instance = provider(false);
  const requests = stubCheckout(instance);
  await instance.createPayment({
    order: {
      type: PaymentType.ONE_TIME,
      price: { amount: 990, currency: 'usd' },
      customer: checkoutCustomer({
        email: 'guest@anonymous.placeholder.invalid',
        name: 'Anonymous',
        isAnonymous: true,
      }),
    },
  });
  assert.equal(requests[0].customer, undefined);
  assert.equal(requests[0].customer_email, undefined);
});

test('checkout carries the site name and icon, and still opens if Stripe refuses them', async () => {
  const instance = provider();
  instance.configs.brand = {
    name: 'Pavo AI',
    iconUrl: 'https://pavoai.net/imgs/icons/checkout.png',
  };
  const order = {
    type: PaymentType.ONE_TIME,
    description: 'Pavo AI · 1 AI video',
    taxCode: 'txcd_10105001',
    price: { amount: 990, currency: 'usd' },
  };
  const requests = stubCheckout(instance);
  await instance.createPayment({ order });
  assert.deepEqual(requests[0].branding_settings, {
    display_name: 'Pavo AI',
    icon: { type: 'url', url: 'https://pavoai.net/imgs/icons/checkout.png' },
  });

  const attempts: boolean[] = [];
  let refusedParam = 'branding_settings[icon][url]';
  (instance as any).client.checkout.sessions.create = async (params: any) => {
    attempts.push(!!params.branding_settings);
    if (params.branding_settings) {
      throw Object.assign(new Error('refused'), { param: refusedParam });
    }
    assert.equal(params.line_items[0].price_data.unit_amount, 990);
    return { id: 'cs_fixture', url: 'https://checkout.stripe.com/fixture' };
  };
  await instance.createPayment({ order });
  assert.deepEqual(attempts, [true, false]);

  // Anything else is a real failure and is never sent twice.
  refusedParam = 'line_items';
  await assert.rejects(instance.createPayment({ order }), /refused/);
  assert.equal(attempts.length, 3);
});

test('the payment page names the videos each pack promises', () => {
  const name = (id: string, locale: string, chinaBuyer = false) =>
    checkoutItemName(pricingCatalog[id], { locale, chinaBuyer });
  assert.equal(name('starter_lifetime', 'en'), 'Pavo AI · 1 AI video');
  assert.equal(name('plus_lifetime', 'en'), 'Pavo AI · 3 AI videos');
  assert.equal(name('pro_lifetime', 'zh'), 'Pavo AI · 5 个 AI 视频');
  assert.equal(name('starter_lifetime', 'zh', true), 'Pavo AI · 9 个 AI 视频');
  assert.equal(name('enterprise_lifetime', 'xx'), 'Pavo AI · 15 AI videos');
  assert.equal(name('starter_monthly', 'en'), 'Pavo AI · Starter Monthly');
});

function webhook(
  type: string,
  paymentStatus: string,
  secret = signingSecret,
  fields: Record<string, unknown> = {}
) {
  const payload = JSON.stringify({
    id: 'evt_fixture',
    object: 'event',
    type,
    data: {
      object: {
        id: 'cs_fixture',
        object: 'checkout.session',
        status: 'complete',
        payment_status: paymentStatus,
        amount_total: 990,
        currency: 'usd',
        ...fields,
      },
    },
  });
  const signature = Stripe.webhooks.generateTestHeaderString({
    payload,
    secret,
  });
  return new Request('https://pavoai.net/api/payment/notify/stripe', {
    method: 'POST',
    body: payload,
    headers: { 'stripe-signature': signature },
  });
}

test('signed delayed-payment success fulfills checkout; completed but unpaid stays processing', async () => {
  const instance = provider();
  const pending = await instance.getPaymentEvent({
    req: webhook('checkout.session.completed', 'unpaid'),
  });
  assert.equal(pending.paymentSession?.paymentStatus, PaymentStatus.PROCESSING);
  const paid = await instance.getPaymentEvent({
    req: webhook('checkout.session.async_payment_succeeded', 'paid'),
  });
  assert.equal(paid.eventType, PaymentEventType.CHECKOUT_SUCCESS);
  assert.equal(paid.paymentSession?.paymentStatus, PaymentStatus.SUCCESS);
  assert.equal(paid.paymentSession?.paymentInfo?.paymentAmount, 990);
});

test('verified Stripe failures and expiration are diagnostic events, never successful payments', async () => {
  const instance = provider();
  for (const type of [
    'checkout.session.expired',
    'checkout.session.async_payment_failed',
  ]) {
    const e = await instance.getPaymentEvent({ req: webhook(type, 'unpaid') });
    assert.equal(e.eventType, PaymentEventType.PAYMENT_FAILED);
    assert.equal(e.paymentSession?.metadata.checkoutSessionId, 'cs_fixture');
    assert.equal(
      e.paymentSession?.paymentStatus,
      type.endsWith('expired') ? PaymentStatus.CANCELED : PaymentStatus.FAILED
    );
  }
  (instance as any).client.checkout.sessions.list = async (params: any) => {
    assert.equal(params.payment_intent, 'pi_fixture');
    return { data: [{ id: 'cs_fixture' }] };
  };
  const e = await instance.getPaymentEvent({
    req: webhook('payment_intent.payment_failed', 'unpaid', signingSecret, {
      id: 'pi_fixture',
      object: 'payment_intent',
      last_payment_error: { code: 'card_declined' },
    }),
  });
  assert.equal(e.paymentSession?.metadata.checkoutSessionId, 'cs_fixture');
  assert.equal(
    e.paymentSession?.paymentResult.last_payment_error.code,
    'card_declined'
  );
});

test('invalid webhook signatures cannot fulfill a checkout', async () => {
  await assert.rejects(
    provider().getPaymentEvent({
      req: webhook(
        'checkout.session.async_payment_succeeded',
        'paid',
        'wrong-signing-fixture'
      ),
    }),
    /signature/i
  );
});
