import { NextResponse } from "next/server";
import { z } from "zod";
import { requestHasAdminKey } from "@/lib/admin-auth";
import { addIdea, listIdeas, updateIdea } from "@/lib/store";

const createSchema = z.object({
  title: z.string().min(1),
  category: z.string().min(1),
  notes: z.string().optional(),
  status: z.enum(["captured", "exploring", "active", "parked"]).default("captured"),
});

const patchSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1).optional(),
  category: z.string().min(1).optional(),
  notes: z.string().optional(),
  status: z.enum(["captured", "exploring", "active", "parked"]).optional(),
});

export async function GET(request: Request) {
  if (!requestHasAdminKey(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  return NextResponse.json({ ideas: await listIdeas() });
}

export async function POST(request: Request) {
  if (!requestHasAdminKey(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const body = await request.json().catch(() => null);
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid idea" }, { status: 400 });
  }
  const idea = await addIdea({
    id: `idea-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    title: parsed.data.title,
    category: parsed.data.category,
    notes: parsed.data.notes ?? "",
    status: parsed.data.status,
    createdAt: new Date().toISOString(),
  });
  return NextResponse.json({ idea });
}

export async function PATCH(request: Request) {
  if (!requestHasAdminKey(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const body = await request.json().catch(() => null);
  const parsed = patchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid idea patch" }, { status: 400 });
  }
  const { id, ...patch } = parsed.data;
  const idea = await updateIdea(id, patch);
  if (!idea) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json({ idea });
}
