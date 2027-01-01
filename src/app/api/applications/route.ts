import { NextResponse } from "next/server";
import { z } from "zod";
import { submitApplication } from "@/lib/leads";
import { normalizePartnerRef, readPartnerRefFromCookieHeader } from "@/lib/partner-ref";
import { guardPublicPost } from "@/lib/public-post-guard";
import { runStorageAware } from "@/lib/storage-http";

const schema = z.object({
  kind: z.enum(["vendor-application", "quote-request", "claim-listing"]),
  name: z.string().min(1),
  email: z.string().email(),
  phone: z.string().optional(),
  businessName: z.string().optional(),
  vendorSlug: z.string().optional(),
  category: z.string().optional(),
  message: z.string().min(1),
  smsConsent: z.boolean().optional(),
  smsConsentForm: z.string().optional(),
  partnerRef: z.string().max(40).optional(),
  clientSubmissionId: z.string().uuid().optional(),
});

export async function POST(request: Request) {
  const guard = await guardPublicPost(request, { bucket: "applications" });
  if (!guard.allowed) return guard.response;
  const parsed = schema.safeParse(guard.body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid application" }, { status: 400 });
  }
  return runStorageAware(async () => {
    const partnerRef =
      normalizePartnerRef(parsed.data.partnerRef) ??
      readPartnerRefFromCookieHeader(request.headers.get("cookie"));
    const { application, created } = await submitApplication({
      ...parsed.data,
      partnerRef,
      smsConsent: parsed.data.smsConsent === true,
      smsConsentForm: parsed.data.smsConsentForm ?? parsed.data.kind,
      smsConsentAt: new Date().toISOString(),
      clientSubmissionId: parsed.data.clientSubmissionId ?? null,
    });
    return NextResponse.json({
      ok: true,
      id: application.id,
      created,
    });
  });
}
