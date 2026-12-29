import { NextResponse } from "next/server";
import { verifyStripeSignature } from "@/lib/stripe-signature";
import { processStripeEvent } from "@/lib/stripe-sync";
import { setOpsUsageRoute } from "@/lib/ops-usage";

export const runtime = "nodejs";

export async function POST(req: Request) {
  setOpsUsageRoute("/api/stripe-webhook");
  try {
    const secret = process.env.STRIPE_WEBHOOK_SECRET;
    if (!secret) {
      return NextResponse.json(
        { error: "STRIPE_WEBHOOK_SECRET is not configured" },
        { status: 503 },
      );
    }

    const rawBody = await req.text();
    const signature = req.headers.get("stripe-signature");
    const verified = verifyStripeSignature(rawBody, signature, secret);
    if (!verified.ok) {
      return NextResponse.json(
        { error: "Invalid Stripe signature" },
        { status: 400 },
      );
    }

    let event: Record<string, unknown>;
    try {
      event = JSON.parse(rawBody) as Record<string, unknown>;
    } catch {
      return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
    }

    if (!event.id || !event.type) {
      return NextResponse.json(
        { error: "Missing event id or type" },
        { status: 400 },
      );
    }

    const livemode = event.livemode;
    const vercelEnv = process.env.VERCEL_ENV;
    if (vercelEnv === "production" && livemode === false) {
      return NextResponse.json(
        { error: "Test-mode events rejected in production" },
        { status: 400 },
      );
    }
    if (vercelEnv && vercelEnv !== "production" && livemode === true) {
      return NextResponse.json(
        { error: "Live-mode events rejected outside production" },
        { status: 400 },
      );
    }

    const result = await processStripeEvent(event);
    if (result.storageUnavailable) {
      return NextResponse.json(
        { error: "Billing storage unavailable", ...result },
        { status: 503 },
      );
    }
    return NextResponse.json({ received: true, ...result });
  } finally {
    setOpsUsageRoute(null);
  }
}
