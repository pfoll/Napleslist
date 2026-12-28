export type ParsedPostalAddress = {
  streetAddress?: string;
  addressLocality?: string;
  addressRegion: "FL";
  postalCode?: string;
  addressCountry: "US";
};

const CITY_ALIASES: Record<string, string> = {
  "ft myers": "Fort Myers",
  "ft. myers": "Fort Myers",
  "fort myers": "Fort Myers",
  naples: "Naples",
  "san carlos": "San Carlos",
  "bonita springs": "Bonita Springs",
  "marco island": "Marco Island",
  estero: "Estero",
  "cape coral": "Cape Coral",
};

function normalizeCity(value: string): string {
  const trimmed = value.trim().replace(/\s+/g, " ");
  return CITY_ALIASES[trimmed.toLowerCase()] ?? trimmed;
}

function stripAddressNoise(value: string): string {
  return value
    .trim()
    .replace(/^(showroom|office)\s*:\s*/i, "")
    .replace(/,\s*(united states|usa)\s*$/i, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function parsePostalAddress(
  address: string | null | undefined,
): ParsedPostalAddress {
  const empty: ParsedPostalAddress = {
    addressRegion: "FL",
    addressCountry: "US",
  };
  if (!address?.trim()) return empty;

  const cleaned = stripAddressNoise(address);
  const match = cleaned.match(
    /^(?:(.*),\s*)?([^,]+),\s*(FL|Florida)\s+(\d{5})(?:-\d{4})?$/i,
  );
  if (!match) return empty;

  const street = match[1]?.trim();
  const city = normalizeCity(match[2] ?? "");
  const zip = match[4];
  return {
    ...(street ? { streetAddress: street } : {}),
    ...(city ? { addressLocality: city } : {}),
    addressRegion: "FL",
    ...(zip ? { postalCode: zip } : {}),
    addressCountry: "US",
  };
}

export function localityFromServiceArea(
  serviceArea: string | null | undefined,
): string | undefined {
  const trimmed = serviceArea?.trim();
  if (!trimmed) return undefined;
  const match = trimmed.match(/^([^,]+),\s*(FL|Florida)$/i);
  if (!match?.[1]) return undefined;
  return normalizeCity(match[1]);
}

export function postalAddressJsonLd(
  address: string | null | undefined,
  serviceArea?: string | null,
): ParsedPostalAddress {
  const parsed = parsePostalAddress(address);
  if (parsed.addressLocality) return parsed;
  const locality = localityFromServiceArea(serviceArea);
  return locality ? { ...parsed, addressLocality: locality } : parsed;
}
