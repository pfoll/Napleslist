export type HoaPartnerStatus = "draft" | "approved";

export type HoaPartner = {
  slug: string;
  /** Short attribution code carried as ?ref= on partner links and QR codes. */
  code: string;
  name: string;
  status: HoaPartnerStatus;
};

/**
 * Typed HOA / community partner registry.
 * Sample partner stays draft until a real partner is marked approved.
 * Never use real neighborhood or community names in this config.
 */
export const HOA_PARTNERS: readonly HoaPartner[] = [
  {
    slug: "sample",
    code: "sample",
    name: "Sample Community Association",
    status: "draft",
  },
] as const;

export function listHoaPartners(): HoaPartner[] {
  return [...HOA_PARTNERS];
}

export function getHoaPartner(slug: string): HoaPartner | null {
  const key = slug.trim().toLowerCase();
  if (!key) return null;
  return HOA_PARTNERS.find((partner) => partner.slug === key) ?? null;
}

export function getHoaPartnerByCode(code: string): HoaPartner | null {
  const key = code.trim().toLowerCase();
  if (!key) return null;
  return HOA_PARTNERS.find((partner) => partner.code === key) ?? null;
}

export function hoaPartnerPath(slug: string): string {
  return `/hoa/${slug}`;
}

export function hoaPartnerPrintPath(slug: string): string {
  return `/hoa/${slug}/print`;
}

export function hoaPartnerRefUrl(partner: HoaPartner, origin = "https://napleslist.com"): string {
  return `${origin}${hoaPartnerPath(partner.slug)}?ref=${encodeURIComponent(partner.code)}`;
}

export function hoaPartnerIsIndexable(partner: HoaPartner): boolean {
  return partner.status === "approved";
}

export function listApprovedHoaPartners(): HoaPartner[] {
  return HOA_PARTNERS.filter((partner) => partner.status === "approved");
}

export function listDraftHoaPartnerPaths(): string[] {
  const paths = ["/hoa"];
  for (const partner of HOA_PARTNERS) {
    if (partner.status !== "approved") {
      paths.push(hoaPartnerPath(partner.slug));
      paths.push(hoaPartnerPrintPath(partner.slug));
    }
  }
  return paths;
}

export function hoaPartnerConfigContainsBannedName(text: string): boolean {
  return /\bbriarwood\b/i.test(text);
}
