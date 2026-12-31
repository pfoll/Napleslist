import { sendGrokWebhook, type GrokDispatchResult } from "@/lib/grok-webhook";
import { notifyLeadSubmission } from "@/lib/lead-alerts";
import { syncNewsletterSignupToResend } from "@/lib/resend-newsletter";
import {
  addApplication,
  addSubscriber,
  getVendorBySlug,
  listApplications,
  listSubscribers,
  markApplicationWebhookSent,
  pendingWebhookRetryEnabledForSubmit,
} from "@/lib/store";
import {
  claimSubmissionDelivery,
  releaseSubmissionDelivery,
} from "@/lib/submission-delivery-claim";
import type { Application, ApplicationKind, GrokEventType, Subscriber } from "@/lib/types";

const KIND_EVENT: Record<ApplicationKind, GrokEventType> = {
  "quote-request": "quote_request",
  "vendor-application": "vendor_application",
  "claim-listing": "claim_listing",
};

export async function dispatchLeadWebhook(
  payload: Parameters<typeof sendGrokWebhook>[0],
): Promise<GrokDispatchResult> {
  try {
    const result = await sendGrokWebhook(payload);
    if (!result.ok) {
      console.error("[napleslist] Grok webhook dispatch failed", {
        eventType: payload.eventType,
        reason: result.reason,
        status: result.status,
      });
    }
    return result;
  } catch (error) {
    const reason = error instanceof Error ? error.message : "Webhook request failed";
    console.error("[napleslist] Grok webhook dispatch threw", {
      eventType: payload.eventType,
      reason,
    });
    return { ok: false, status: null, reason };
  }
}

export async function submitApplication(
  input: Omit<Application, "id" | "createdAt">,
): Promise<{
  application: Application;
  created: boolean;
  webhook: GrokDispatchResult | null;
}> {
  const vendor = input.vendorSlug ? await getVendorBySlug(input.vendorSlug) : undefined;
  const { application, created, resendWebhook } = await addApplication({
    id: `app-${crypto.randomUUID()}`,
    createdAt: new Date().toISOString(),
    ...input,
    category: input.category ?? vendor?.category,
  });

  const clientSubmissionId = application.clientSubmissionId?.trim() || "";
  const pendingRetry =
    pendingWebhookRetryEnabledForSubmit() &&
    !created &&
    Boolean(clientSubmissionId) &&
    application.webhookState !== "sent";

  if (!created && !resendWebhook && !pendingRetry) {
    return { application, created: false, webhook: null };
  }

  let claimToken: string | null = null;
  if (clientSubmissionId) {
    claimToken = await claimSubmissionDelivery(clientSubmissionId);
    if (!claimToken) {
      return { application, created, webhook: null };
    }
    // Re-read after the claim: a concurrent winner may have marked sent
    // between our pending check and SET NX.
    if (!created && application.webhookState !== "sent") {
      const latest = (await listApplications()).find(
        (item) => item.id === application.id,
      );
      if (latest?.webhookState === "sent") {
        await releaseSubmissionDelivery(clientSubmissionId, claimToken);
        return { application: latest, created, webhook: null };
      }
    }
  }

  try {
    const webhook = await dispatchLeadWebhook({
      eventType: KIND_EVENT[application.kind],
      kind: application.kind,
      applicationId: application.id,
      clientSubmissionId: application.clientSubmissionId ?? null,
      name: application.name,
      email: application.email,
      phone: application.phone ?? null,
      message: application.message,
      serviceCategory: application.category ?? vendor?.category ?? null,
      category: application.category ?? vendor?.category ?? null,
      vendorId: vendor?.id ?? null,
      vendorName: vendor?.displayName ?? application.businessName ?? null,
      vendorSlug: vendor?.slug ?? application.vendorSlug ?? null,
      vendorPhone: vendor?.phone ?? null,
      vendorEmail: vendor?.email ?? null,
      actionTaken: application.kind,
      note: application.message,
    });

    let delivered = application;
    if (webhook.ok) {
      try {
        const marked = await markApplicationWebhookSent(application.id);
        if (marked) delivered = marked;
      } catch (error) {
        const reason = error instanceof Error ? error.message : "Webhook state persist failed";
        console.error("[napleslist] Failed to mark application webhook sent", {
          applicationId: application.id,
          reason,
        });
      }
      if (claimToken && clientSubmissionId && delivered.webhookState === "sent") {
        await releaseSubmissionDelivery(clientSubmissionId, claimToken);
        claimToken = null;
      }
    } else if (claimToken && clientSubmissionId) {
      await releaseSubmissionDelivery(clientSubmissionId, claimToken);
      claimToken = null;
    }

    if (created) {
      try {
        await notifyLeadSubmission(delivered);
      } catch (error) {
        const reason = error instanceof Error ? error.message : "Lead alert failed";
        console.error("[napleslist] Lead notification threw", {
          applicationId: delivered.id,
          reason,
        });
      }
    }

    return { application: delivered, created, webhook };
  } catch (error) {
    if (claimToken && clientSubmissionId) {
      await releaseSubmissionDelivery(clientSubmissionId, claimToken);
    }
    throw error;
  }
}

export async function submitNewsletterSignup(input: {
  email: string;
  name?: string;
  source?: string;
}): Promise<{
  subscriber: Subscriber;
  created: boolean;
  totalSubscribers: number;
  webhook: GrokDispatchResult | null;
}> {
  const email = input.email.toLowerCase();
  const before = await listSubscribers();
  const existing = before.find((item) => item.email === email);
  const subscriber = await addSubscriber({
    id: `sub-${Date.now()}`,
    email,
    name: input.name,
    source: input.source,
    createdAt: new Date().toISOString(),
  });
  const subscribers = await listSubscribers();
  const created = !existing;

  if (!created) {
    return {
      subscriber,
      created: false,
      totalSubscribers: subscribers.length,
      webhook: null,
    };
  }

  const webhook = await dispatchLeadWebhook({
    eventType: "newsletter_signup",
    email: subscriber.email,
    name: subscriber.name ?? input.name ?? null,
    source: subscriber.source ?? input.source ?? "website",
    totalSubscribers: subscribers.length,
    actionTaken: "newsletter_signup",
  });

  try {
    await syncNewsletterSignupToResend({
      email: subscriber.email,
      name: subscriber.name ?? input.name ?? null,
      source: subscriber.source ?? input.source ?? "website",
      created: true,
    });
  } catch (error) {
    const reason = error instanceof Error ? error.message : "Resend sync failed";
    console.error("[napleslist] Resend newsletter sync threw", { reason });
  }

  return {
    subscriber,
    created: true,
    totalSubscribers: subscribers.length,
    webhook,
  };
}
