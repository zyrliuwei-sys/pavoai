import { createFileRoute } from '@tanstack/react-router';
import { chinaStripeMethods, isChinaBuyer } from '@/server/payment/charge';

import { getAuth } from '@/core/auth';
import { filterPublicConfigs, getAllConfigs } from '@/modules/config/service';
import { getStoredFooterBadges } from '@/modules/footer-badges/service';
import { respData } from '@/lib/resp';

const noStore = {
  headers: {
    'Cache-Control': 'no-store, no-cache, must-revalidate',
  },
};

const publicKeys = [
  'app_name',
  'app_description',
  'app_logo',
  'email_auth_enabled',
  'google_auth_enabled',
  'google_one_tap_enabled',
  'google_client_id',
  'github_auth_enabled',
  'invite_code_required',
  'credits_enabled',
  'billing_enabled',
  'payments_enabled',
  'apikeys_enabled',
  'tickets_enabled',
  // Custom URL schemes /auth-callback may hand a session token to.
  'desktop_auth_schemes',
  'select_payment_enabled',
  'default_payment_provider',
  'stripe_enabled',
  'creem_enabled',
  'paypal_enabled',
  'alipay_enabled',
  'wechat_enabled',
  'google_analytics_id',
  'plausible_domain',
  'plausible_src',
  'footer_badges',
];

function isEmailSendingConfigured(configs: Record<string, string>): boolean {
  const provider = configs.email_provider || 'resend';
  if (provider === 'cloudflare') {
    return (
      !!configs.cloudflare_email_api_token &&
      !!configs.cloudflare_email_account_id &&
      !!configs.cloudflare_email_sender_email
    );
  }
  return !!configs.resend_api_key && !!configs.resend_sender_email;
}

/** The account's country matters too: checkout charges by it (see charge.ts). */
async function accountCountry(request: Request): Promise<string> {
  if (!request.headers.get('cookie')) return '';
  try {
    const session = await getAuth().api.getSession({
      headers: request.headers,
    });
    return session?.user?.country || '';
  } catch {
    return '';
  }
}

async function GET({ request }: { request: Request }) {
  const [configs, storedFooterBadges] = await Promise.all([
    getAllConfigs(),
    getStoredFooterBadges(),
  ]);
  const result = filterPublicConfigs(configs, publicKeys);
  if (storedFooterBadges === undefined) delete result.footer_badges;
  else result.footer_badges = storedFooterBadges;
  const emailConfigured = isEmailSendingConfigured(configs);
  result.password_reset_enabled =
    configs.email_auth_enabled !== 'false' && emailConfigured
      ? 'true'
      : 'false';
  result.email_verification_enabled =
    configs.email_verification_enabled === 'true' && emailConfigured
      ? 'true'
      : 'false';
  // Lets the sign-in pages put email first where Google rarely opens.
  if (request.headers.get('cf-ipcountry') === 'CN') {
    result.google_likely_blocked = 'true';
  }
  // Buyers in China get the low-cost models and, once a wallet is on, the CNY
  // prices they will be charged.
  if (
    isChinaBuyer(request) ||
    isChinaBuyer(request, await accountCountry(request))
  ) {
    result.china_buyer = 'true';
    const methods = chinaStripeMethods(configs);
    if (methods.length) result.china_stripe_methods = methods.join(',');
  }
  return respData(result, noStore);
}

export const Route = createFileRoute('/api/config/public')({
  server: {
    handlers: { GET },
  },
});
