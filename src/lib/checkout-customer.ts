import type { PaymentCustomer } from '@/core/payment/types';

/** Guest account placeholders must never prefill a provider's billing form. */
export function checkoutCustomer(user: {
  email: string;
  name: string;
  isAnonymous?: boolean | null;
}): PaymentCustomer | undefined {
  if (
    user.isAnonymous ||
    !user.email.trim() ||
    /@(?:[\w-]+\.)*placeholder\.invalid$/i.test(user.email.trim())
  )
    return undefined;
  return { email: user.email, name: user.name };
}
