import { NextResponse } from "next/server";
import { z } from "zod";
import { requestHasAdminKey } from "@/lib/admin-auth";
import { promoteDemandRadarProspect } from "@/lib/demand-radar-ops";

const schema = z.object({
  category: z.string().min(1),
  prospect: z.object({
    name: z.string().min(1),
    rating: z.number(),
    reviews: z.number(),
    website: z.string().nullable().optional(),
    phone: z.string().nullable().optional(),
  }),
});

export async function POST(request: Request) {
  if (!requestHasAdminKey(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const body = await request.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid prospect promotion" }, { status: 400 });
  }
  const result = await promoteDemandRadarProspect({
    category: parsed.data.category,
    prospect: {
      name: parsed.data.prospect.name,
      rating: parsed.data.prospect.rating,
      reviews: parsed.data.prospect.reviews,
      website: parsed.data.prospect.website ?? null,
      phone: parsed.data.prospect.phone ?? null,
    },
  });
  return NextResponse.json(result);
}
