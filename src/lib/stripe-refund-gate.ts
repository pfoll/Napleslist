import { Redis } from "@upstash/redis";
import { recordOpsCommand } from "@/lib/ops-usage";

const REFUND_TTL_SECONDS = 40 * 24 * 60 * 60;
const REFUND_ID_PREFIX = "ops:v1:billing:refund:";
const REFUND_CHARGE_PREFIX = "ops:v1:billing:refund-charge:";

/**
 * Cross-instance gate for real Stripe refunds.
 * SETNX on the re_ id records the refund. SETNX on the charge id lets
 * charge.refunded synthesis see that real refund without reading a stale ledger.
 */
export type StripeRefundGate = {
  claimRealRefund(refundId: string, chargeId: string | null): Promise<void>;
  chargeHasRealRefund(chargeId: string): Promise<boolean>;
};

type GateGlobals = typeof globalThis & {
  __naplesRefundGate?: StripeRefundGate;
  __naplesRefundGateMemory?: {
    refundIds: Set<string>;
    charges: Set<string>;
  };
};

function memoryState() {
  const g = globalThis as GateGlobals;
  if (!g.__naplesRefundGateMemory) {
    g.__naplesRefundGateMemory = { refundIds: new Set(), charges: new Set() };
  }
  return g.__naplesRefundGateMemory;
}

export function createMemoryStripeRefundGate(): StripeRefundGate {
  return {
    async claimRealRefund(refundId, chargeId) {
      const state = memoryState();
      state.refundIds.add(refundId);
      if (chargeId) state.charges.add(chargeId);
    },
    async chargeHasRealRefund(chargeId) {
      return memoryState().charges.has(chargeId);
    },
  };
}

function upstashConfigured(env: NodeJS.ProcessEnv = process.env): boolean {
  return Boolean(env.KV_REST_API_URL?.trim() && env.KV_REST_API_TOKEN?.trim());
}

export function createUpstashStripeRefundGate(
  env: NodeJS.ProcessEnv = process.env,
): StripeRefundGate {
  const redis = new Redis({
    url: env.KV_REST_API_URL!.trim(),
    token: env.KV_REST_API_TOKEN!.trim(),
  });
  return {
    async claimRealRefund(refundId, chargeId) {
      recordOpsCommand("setnx");
      await redis.set(`${REFUND_ID_PREFIX}${refundId}`, "1", {
        nx: true,
        ex: REFUND_TTL_SECONDS,
      });
      if (chargeId) {
        recordOpsCommand("setnx");
        await redis.set(`${REFUND_CHARGE_PREFIX}${chargeId}`, refundId, {
          nx: true,
          ex: REFUND_TTL_SECONDS,
        });
      }
    },
    async chargeHasRealRefund(chargeId) {
      recordOpsCommand("get");
      const value = await redis.get(`${REFUND_CHARGE_PREFIX}${chargeId}`);
      return value != null;
    },
  };
}

export function getStripeRefundGate(
  env: NodeJS.ProcessEnv = process.env,
): StripeRefundGate {
  const g = globalThis as GateGlobals;
  if (g.__naplesRefundGate) return g.__naplesRefundGate;
  if (upstashConfigured(env)) return createUpstashStripeRefundGate(env);
  return createMemoryStripeRefundGate();
}

export function setStripeRefundGateForTests(gate: StripeRefundGate | null): void {
  const g = globalThis as GateGlobals;
  g.__naplesRefundGateMemory = { refundIds: new Set(), charges: new Set() };
  if (!gate) {
    delete g.__naplesRefundGate;
    return;
  }
  g.__naplesRefundGate = gate;
}

export function resetStripeRefundGateMemoryForTests(): void {
  const g = globalThis as GateGlobals;
  g.__naplesRefundGateMemory = { refundIds: new Set(), charges: new Set() };
}
