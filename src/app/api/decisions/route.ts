import { NextResponse } from "next/server";
import { runStorageAware } from "@/lib/storage-http";
import { z } from "zod";
import { requestHasAdminKey } from "@/lib/admin-auth";
import { sendGrokWebhook } from "@/lib/grok-webhook";
import { shouldDispatchAgentWork } from "@/lib/queue-review";
import {
  getVendorById,
  listDecisions,
  recordDecision,
  updateAgentStatus,
} from "@/lib/store";

const schema = z.object({
  exceptionId: z.string().min(1),
  patrickDecision: z.enum(["approve", "modify", "defer", "reject"]),
  reason: z.string().min(1),
  promotedToRule: z.boolean().default(false),
  ruleText: z.string().optional(),
});

export async function GET(request: Request) {
  if (!requestHasAdminKey(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  return runStorageAware(async () =>
    NextResponse.json({ decisions: await listDecisions() }),
  );
}

export async function POST(request: Request) {
  if (!requestHasAdminKey(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  return runStorageAware(async () => {
    const body = await request.json().catch(() => null);
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid decision" }, { status: 400 });
    }
    try {
      const result = await recordDecision(parsed.data);
      const vendor = await getVendorById(result.exception.entityId);

      if (result.rule) {
        await sendGrokWebhook({
          eventType: "rule_saved",
          exceptionId: result.exception.id,
          vendorId: vendor?.id ?? result.exception.entityId,
          vendorName: vendor?.displayName ?? result.exception.entityLabel,
          category: vendor?.category ?? result.exception.type,
          reasonCode: result.exception.reasonCode,
          actionTaken: "rule_saved",
          note: result.rule.rule,
          recommendedAction: result.exception.recommendation,
          ruleText: result.rule.rule,
        });
      }

      if (shouldDispatchAgentWork(parsed.data.patrickDecision)) {
        const dispatchedAt = new Date().toISOString();
        await updateAgentStatus({
          exceptionId: result.exception.id,
          decisionId: result.decision.id,
          agentStatus: "dispatched",
          agentDispatchedAt: dispatchedAt,
          agentSummary: "Sent to Grok Bot · Working",
        });
        const webhook = await sendGrokWebhook({
          eventType: "exception_approved",
          exceptionId: result.exception.id,
          vendorId: vendor?.id ?? result.exception.entityId,
          vendorName: vendor?.displayName ?? result.exception.entityLabel,
          category: vendor?.category ?? null,
          reasonCode: result.exception.reasonCode,
          actionTaken: parsed.data.patrickDecision,
          note: parsed.data.reason,
          recommendedAction: result.exception.recommendation,
          ruleText: parsed.data.ruleText ?? null,
          timestamp: dispatchedAt,
        });
        const agent = await updateAgentStatus({
          exceptionId: result.exception.id,
          decisionId: result.decision.id,
          agentStatus: webhook.ok ? "working" : "failed",
          agentSummary: webhook.ok
            ? "Sent to Grok Bot · Working"
            : webhook.reason,
        });
        return NextResponse.json({
          ...result,
          exception: agent.exception ?? result.exception,
          decision: agent.decision ?? result.decision,
          webhook,
        });
      }

      return NextResponse.json(result);
    } catch (error) {
      if (error && typeof error === "object" && "status" in error) throw error;
      return NextResponse.json({ error: "Exception not found" }, { status: 404 });
    }
  });
}
