import { buildLlmsTxt, llmsTextResponse } from "@/lib/llms";
import { catalogLastUpdated } from "@/lib/seo";
import { listPublicVendors } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function GET() {
  const vendors = await listPublicVendors();
  return llmsTextResponse(buildLlmsTxt(vendors), catalogLastUpdated(vendors));
}
