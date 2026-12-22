import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  CLARITY_ORIGIN,
  clarityEvent,
  clarityPage,
  startClarity,
  stopClarity,
} from '../src/lib/clarity';
import {
  readCookieConsent,
  saveCookieConsent,
} from '../src/lib/cookie-consent';

test('only public Pavo URLs are eligible for session replay', () => {
  for (const path of [
    '/',
    '/zh',
    '/zh/pricing',
    '/blog/news',
    '/zh/blog/',
    '/?mode=video&model=seedance-2-0#generator',
    '/pavo-ai-video-generator?utm_source=google',
    '/zh/seedance-2-0',
  ]) {
    assert.equal(clarityPage(new URL(path, CLARITY_ORIGIN)), true, path);
  }
  for (const path of [
    '/settings',
    '/admin',
    '/zh/admin/users',
    '/sign-in',
    '/zh/sign-up',
    '/verify-email',
    '/auth-callback',
    '/api/payment/checkout',
    '/?prompt=secret',
    '/?mode=video&prompt=private',
    '/zh?token=abc',
    '/?checkout=returned',
    '/?utm_source=a%40example.com',
    '/#token=secret',
    '/blog/secret?preview=1',
    'https://pavoai.net.bad.example/',
    'http://localhost:3000/',
  ]) {
    assert.equal(clarityPage(new URL(path, CLARITY_ORIGIN)), false, path);
  }
});

test('session replay choices do not grant consent to other products', () => {
  const win = new EventTarget();
  const doc = { cookie: '' };
  Object.assign(globalThis, { window: win, document: doc });
  let changes = 0;
  win.addEventListener('cookie-consent-change', () => changes++);
  for (const choice of ['accepted', 'rejected'] as const) {
    saveCookieConsent(choice, true);
    assert.equal(readCookieConsent(true), choice);
    assert.equal(readCookieConsent(), null);
  }
  assert.equal(changes, 2);
});

test('one tag, no advertising consent or free-form values, stop on generation and withdrawal', () => {
  const calls: unknown[][] = [];
  const scripts: { src: string; async: boolean }[] = [];
  let result = false;
  const win: { clarity?: { q: unknown[][] } | ((...args: unknown[]) => void) } =
    {};
  Object.assign(globalThis, {
    window: win,
    location: new URL(CLARITY_ORIGIN),
    document: {
      createElement: () => ({}),
      querySelector: () => result,
      head: { appendChild: (s: (typeof scripts)[number]) => scripts.push(s) },
    },
  });
  clarityEvent('paywall_viewed');
  assert.equal(scripts.length, 0);
  startClarity();
  startClarity();
  assert.equal(scripts.length, 1);
  assert.equal(scripts[0].async, true);
  assert.equal(scripts[0].src, 'https://www.clarity.ms/tag/zuvd5wr56j');
  const pending = win.clarity as { q: unknown[][] };
  assert.deepEqual(pending.q, [
    ['consentv2', { ad_Storage: 'denied', analytics_Storage: 'granted' }],
  ]);
  win.clarity = (...args: unknown[]) => {
    calls.push(args);
  };
  clarityEvent('prompt_started');
  clarityEvent('paywall_viewed');
  clarityEvent('paywall_sample_played');
  clarityEvent('checkout_attempted');
  clarityEvent('generation_started');
  clarityEvent('paywall_closed');
  result = true;
  startClarity();
  assert.deepEqual(calls, [
    ['event', 'paywall_viewed'],
    ['event', 'paywall_sample_played'],
    ['event', 'checkout_attempted'],
    ['stop'],
  ]);
  result = false;
  startClarity();
  stopClarity(true);
  clarityEvent('checkout_redirected');
  assert.deepEqual(calls.slice(-4), [
    ['start'],
    ['consentv2', { ad_Storage: 'denied', analytics_Storage: 'granted' }],
    ['consentv2', { ad_Storage: 'denied', analytics_Storage: 'denied' }],
    ['stop'],
  ]);
  assert.equal(scripts.length, 1);
});
