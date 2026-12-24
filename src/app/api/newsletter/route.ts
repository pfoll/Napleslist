import { NextResponse } from "next/server";
import { z } from "zod";
import { addSubscriber } from "@/lib/store";

const schema = z.object({
  email: z.string().email(),
});

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Valid email required" }, { status: 400 });
  }
  const subscriber = await addSubscriber({
    id: `sub-${Date.now()}`,
    email: parsed.data.email.toLowerCase(),
    createdAt: new Date().toISOString(),
  });
  return NextResponse.json({ ok: true, subscriber });
}
