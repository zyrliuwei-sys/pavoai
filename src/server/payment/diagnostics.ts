import { and, eq, isNull } from 'drizzle-orm';

import { db } from '@/core/db';
import { PaymentEventType, type PaymentEvent } from '@/core/payment/types';
import { order } from '@/config/db/schema';
import { recordEvent } from '@/modules/events/service';

// Only predefined codes may enter logs, analytics, or browser responses.
// Provider exception messages and request bodies can contain personal data.
const reasons = new Set([
  'authentication_required',
  'card_declined',
  'do_not_honor',
  'expired_card',
  'generic_decline',
  'incorrect_cvc',
  'incorrect_number',
  'insufficient_funds',
  'invalid_expiry_month',
  'invalid_expiry_year',
  'payment_method_unactivated',
  'payment_method_not_available',
  'payment_intent_authentication_failure',
  'processing_error',
  'rate_limit',
  'resource_missing',
  'provider_auth_failed',
  'instrument_declined',
  'payer_action_required',
  'payer_cannot_pay',
  'payer_account_restricted',
  'payee_account_restricted',
  'payer_account_locked',
  'payment_denied',
  'payment_source_declined_by_processor',
  'transaction_refused',
  'order_not_approved',
  'invalid_resource_id',
  'invalid_request',
  'currency_not_supported',
  'currency_not_supported_for_receiver',
  'not_authorized',
  'permission_denied',
  'denied',
  'declined',
  'risk_decline',
  'unilateral',
  'rejected',
  'blocked',
]);

export function paymentReason(error: unknown, fallback = 'provider_error') {
  const e = error as {
    code?: unknown;
    decline_code?: unknown;
    statusCode?: number;
  };
  for (const value of [e?.decline_code, e?.code]) {
    if (typeof value === 'string' && reasons.has(value.toLowerCase()))
      return value.toLowerCase();
  }
  if (e?.statusCode === 429) return 'rate_limit';
  if (e?.statusCode === 401 || e?.statusCode === 403)
    return 'provider_auth_failed';
  if (e?.statusCode && e.statusCode >= 500) return 'provider_unavailable';
  if (error instanceof Error) {
    if (/timeout|timed out/i.test(error.message)) return 'timeout';
    if (/signature/i.test(error.message)) return 'signature_error';
    if (/does not match the order|does not match order/i.test(error.message))
      return 'order_mismatch';
    if (/no payment provider|payment provider .*not found/i.test(error.message))
      return 'provider_unavailable';
  }
  return fallback;
}

export async function recordOrderDiagnostic(
  ref: { orderNo: string } | { provider: string; sessionId: string },
  stage: 'callback' | 'webhook',
  reason: string,
  eventId?: string
) {
  try {
    const [match] = await db()
      .select({
        id: order.id,
        userId: order.userId,
        provider: order.paymentProvider,
        plan: order.productId,
      })
      .from(order)
      .where(
        and(
          isNull(order.deletedAt),
          'orderNo' in ref
            ? eq(order.orderNo, ref.orderNo)
            : and(
                eq(order.paymentProvider, ref.provider),
                eq(order.paymentSessionId, ref.sessionId)
              )
        )
      )
      .limit(1);
    if (!match) return;
    await recordEvent({
      userId: match.userId,
      kind: reason === 'approved' ? 'payment_approved' : 'payment_issue',
      detail: {
        orderId: match.id,
        provider: match.provider,
        plan: match.plan,
        stage,
        reason,
      },
      dedupeKey: JSON.stringify([match.id, stage, reason, eventId]),
    });
  } catch {
    // Telemetry must never change the acknowledgement or the settlement.
    console.warn('[payment] unable to record diagnostic', stage);
  }
}

/** Called only after handleWebhook has authenticated the original body. */
export async function recordPaymentWebhook(
  provider: string,
  event: PaymentEvent
) {
  const raw = event.eventResult;
  const approved =
    provider === 'paypal' && raw?.event_type === 'CHECKOUT.ORDER.APPROVED';
  if (!approved && event.eventType !== PaymentEventType.PAYMENT_FAILED) return;
  const result = event.paymentSession?.paymentResult;
  let sessionId: unknown;
  let reason = 'payment_failed';
  if (provider === 'paypal') {
    sessionId = approved
      ? raw.resource?.id
      : result?.supplementary_data?.related_ids?.order_id;
    reason = approved
      ? 'approved'
      : paymentReason(
          { code: result?.status_details?.reason ?? result?.status },
          'capture_failed'
        );
  } else if (provider === 'stripe') {
    sessionId = event.paymentSession?.metadata?.checkoutSessionId;
    reason =
      raw?.type === 'checkout.session.expired'
        ? 'session_expired'
        : paymentReason(
            result?.last_payment_error,
            raw?.type === 'checkout.session.async_payment_failed'
              ? 'async_payment_failed'
              : 'payment_failed'
          );
  } else return;
  if (typeof sessionId !== 'string' || !sessionId) {
    console.warn('[payment] unmatched webhook', provider, reason);
    return;
  }
  await recordOrderDiagnostic(
    { provider, sessionId },
    'webhook',
    reason,
    raw?.id
  );
}
