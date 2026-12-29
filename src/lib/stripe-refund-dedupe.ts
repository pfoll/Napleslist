import type { StripeRefundRecord } from "@/lib/types";

export const SYNTHESIZED_CHARGE_REFUND_PREFIX = "charge-refunded:";

export function synthesizedChargeRefundId(chargeId: string): string {
  return `${SYNTHESIZED_CHARGE_REFUND_PREFIX}${chargeId}`;
}

export function isSynthesizedChargeRefundId(id: string): boolean {
  return id.startsWith(SYNTHESIZED_CHARGE_REFUND_PREFIX);
}

export function isActiveRefundStatus(status: string): boolean {
  return status !== "failed" && status !== "canceled";
}

/** True when a real Stripe refund row (re_…) exists for the charge/PI. */
export function hasRealRefundForCharge(
  refunds: StripeRefundRecord[],
  chargeId: string | null,
  paymentIntentId: string | null = null,
): boolean {
  return refunds.some((row) => {
    if (isSynthesizedChargeRefundId(row.id)) return false;
    if (!isActiveRefundStatus(row.status)) return false;
    if (chargeId && row.chargeId === chargeId) return true;
    if (paymentIntentId && row.paymentIntentId === paymentIntentId) return true;
    return false;
  });
}

export function synthesizedRefundIdsForCharge(
  refunds: StripeRefundRecord[],
  chargeId: string | null,
): string[] {
  if (!chargeId) return [];
  return refunds
    .filter(
      (row) =>
        isSynthesizedChargeRefundId(row.id) && row.chargeId === chargeId,
    )
    .map((row) => row.id);
}

/**
 * Studio-facing refund total: for each charge (or PI fallback), prefer the sum
 * of real re_ rows and ignore any synthesized charge-refunded companion.
 */
export function sumRefundCentsDedupeByCharge(
  refunds: StripeRefundRecord[],
): number {
  const groups = new Map<string, StripeRefundRecord[]>();
  for (const row of refunds) {
    if (!isActiveRefundStatus(row.status)) continue;
    const key = row.chargeId || row.paymentIntentId || row.id;
    const list = groups.get(key) ?? [];
    list.push(row);
    groups.set(key, list);
  }
  let total = 0;
  for (const rows of groups.values()) {
    const real = rows.filter((row) => !isSynthesizedChargeRefundId(row.id));
    const chosen = real.length > 0 ? real : rows;
    total += chosen.reduce((sum, row) => sum + row.amountCents, 0);
  }
  return total;
}
