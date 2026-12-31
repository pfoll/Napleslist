import { createHmac } from "node:crypto";
import type { GrokEventType, GrokWebhookPayload } from "@/lib/types";

export type GrokDispatchResult = {
  ok: boolean;
  status: number | null;
  reason: string;
  heyDraftUrl?: string | null;
};

function webhookConfigured(): boolean {
  return Boolean(process.env.GROK_WEBHOOK_URL && process.env.GROK_WEBHOOK_SECRET);
}

export function signGrokPayload(rawBody: string, secret: string, timestamp = Math.floor(Date.now() / 1000)) {
  const v1 = createHmac("sha256", secret).update(`${timestamp}.${rawBody}`).digest("hex");
  return {
    timestamp,
    header: `t=${timestamp},v1=${v1}`,
  };
}

export async function sendGrokWebhook(
  payload: Partial<GrokWebhookPayload> & { eventType: GrokEventType; timestamp?: string },
): Promise<GrokDispatchResult> {
  const url = process.env.GROK_WEBHOOK_URL;
  const secret = process.env.GROK_WEBHOOK_SECRET;
  if (!url || !secret) {
    return {
      ok: false,
      status: null,
      reason: "GROK_WEBHOOK_URL or GROK_WEBHOOK_SECRET is unset",
    };
  }

  const body: GrokWebhookPayload | { eventType: "ping"; timestamp: string } =
    payload.eventType === "ping"
      ? {
          eventType: "ping",
          timestamp: payload.timestamp ?? new Date().toISOString(),
        }
      : {
          eventType: payload.eventType,
          exceptionId: payload.exceptionId ?? null,
          vendorId: payload.vendorId ?? null,
          vendorName: payload.vendorName ?? null,
          category: payload.category ?? null,
          reasonCode: payload.reasonCode ?? null,
          actionTaken: payload.actionTaken ?? null,
          note: payload.note ?? null,
          recommendedAction: payload.recommendedAction ?? null,
          ruleText: payload.ruleText ?? null,
          to: payload.to ?? null,
          from: payload.from ?? null,
          subject: payload.subject ?? null,
          body: payload.body ?? null,
          timestamp: payload.timestamp ?? new Date().toISOString(),
          kind: payload.kind ?? null,
          applicationId: payload.applicationId ?? null,
          clientSubmissionId: payload.clientSubmissionId ?? null,
          name: payload.name ?? null,
          email: payload.email ?? null,
          phone: payload.phone ?? null,
          message: payload.message ?? null,
          serviceCategory: payload.serviceCategory ?? null,
          vendorSlug: payload.vendorSlug ?? null,
          vendorPhone: payload.vendorPhone ?? null,
          vendorEmail: payload.vendorEmail ?? null,
          source: payload.source ?? null,
          totalSubscribers: payload.totalSubscribers ?? null,
          account: payload.account ?? null,
        };

  const rawBody = JSON.stringify(body);
  const signed = signGrokPayload(rawBody, secret);

  try {
    const response = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-NaplesList-Signature": signed.header,
      },
      body: rawBody,
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) {
      return {
        ok: false,
        status: response.status,
        reason: `HTTP ${response.status}`,
      };
    }
    let heyDraftUrl: string | null = null;
    try {
      const payload = (await response.json()) as { heyDraftUrl?: unknown };
      if (typeof payload?.heyDraftUrl === "string" && payload.heyDraftUrl.trim()) {
        heyDraftUrl = payload.heyDraftUrl.trim();
      }
    } catch {
      heyDraftUrl = null;
    }
    return {
      ok: true,
      status: response.status,
      reason: `Connected · HTTP ${response.status}`,
      heyDraftUrl,
    };
  } catch (error) {
    const reason =
      error instanceof Error
        ? error.name === "TimeoutError" || error.name === "AbortError"
          ? "Timed out after 8 seconds"
          : error.message
        : "Webhook request failed";
    return { ok: false, status: null, reason };
  }
}

export function grokWebhookReady(): boolean {
  return webhookConfigured();
}
