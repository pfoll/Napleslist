import { buildLlmsFullTxt, llmsTextResponse } from "@/lib/llms";
import { catalogLastUpdated } from "@/lib/seo";
import { getCachedPublicVendors } from "@/lib/public-vendors";

export const revalidate = 60;

export async function GET() {
  const vendors = await getCachedPublicVendors();
  return llmsTextResponse(buildLlmsFullTxt(vendors), catalogLastUpdated(vendors));
}
