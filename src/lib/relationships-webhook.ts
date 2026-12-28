import type { RelationshipContact } from "@/lib/relationships";

export const DEFAULT_RELATIONSHIPS_WEBHOOK_URL =
  "https://api2.cursor.sh/automations/webhook/ad252352-fbc2-532d-b2b1-5a6df9be2db3";

export type RelationshipWebhookEvent =
  | "contact_added"
  | "touch_logged"
  | "followup_requested";

export type RelationshipWebhookPayload = {
  eventType: RelationshipWebhookEvent;
  timestamp: string;
  contact: RelationshipContact;
};

export type RelationshipWebhookResult = {
  ok: boolean;
  status: number | null;
  reason: string;
};

export function relationshipsWebhookUrl(
  env: Record<string, string | undefined> = process.env,
): string {
  const fromEnv = env.RELATIONSHIPS_WEBHOOK_URL?.trim();
  return fromEnv || DEFAULT_RELATIONSHIPS_WEBHOOK_URL;
}

export function relationshipsWebhookHeaders(
  secret = process.env.RELATIONSHIPS_WEBHOOK_SECRET,
): Record<string, string> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  const value = secret?.trim();
  if (value) {
    headers.Authorization = `Bearer ${value}`;
  }
  return headers;
}

export function buildRelationshipWebhookPayload(
  eventType: RelationshipWebhookEvent,
  contact: RelationshipContact,
  timestamp = new Date().toISOString(),
): RelationshipWebhookPayload {
  return {
    eventType,
    timestamp,
    contact: { ...contact },
  };
}

export async function sendRelationshipsWebhook(
  eventType: RelationshipWebhookEvent,
  contact: RelationshipContact,
  options?: {
    fetchImpl?: typeof fetch;
    env?: Record<string, string | undefined>;
  },
): Promise<RelationshipWebhookResult> {
  const env = options?.env ?? process.env;
  const url = relationshipsWebhookUrl(env);
  const payload = buildRelationshipWebhookPayload(eventType, contact);
  const headers = relationshipsWebhookHeaders(env.RELATIONSHIPS_WEBHOOK_SECRET);
  const fetchImpl = options?.fetchImpl ?? fetch;

  try {
    const response = await fetchImpl(url, {
      method: "POST",
      headers,
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) {
      return {
        ok: false,
        status: response.status,
        reason: `HTTP ${response.status}`,
      };
    }
    return {
      ok: true,
      status: response.status,
      reason: `Connected HTTP ${response.status}`,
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
