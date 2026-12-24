import { NextResponse } from "next/server";
import { z } from "zod";
import { addApplication } from "@/lib/store";

const schema = z.object({
  kind: z.enum(["vendor-application", "quote-request", "claim-listing"]),
  name: z.string().min(1),
  email: z.string().email(),
  phone: z.string().optional(),
  businessName: z.string().optional(),
  vendorSlug: z.string().optional(),
  category: z.string().optional(),
  message: z.string().min(1),
});

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid application" }, { status: 400 });
  }
  const application = await addApplication({
    id: `app-${Date.now()}`,
    createdAt: new Date().toISOString(),
    ...parsed.data,
  });
  return NextResponse.json({ ok: true, application });
}
