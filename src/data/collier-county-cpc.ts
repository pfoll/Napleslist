/**
 * Collier County Google Ads CPC snapshot from the 32-category Demand Radar
 * DataForSEO pull dated 2026-12-26. Category names and CPC figures only.
 * Prospect lists stay out of GitHub.
 */
export const COLLIER_CPC_SNAPSHOT = "2026-12-26";

export type CollierCountyCpcRow = {
  category: string;
  cpc: number | null;
};

export const COLLIER_COUNTY_CPC_ROWS: CollierCountyCpcRow[] = [
  { category: "Lanai / pool cage rescreening", cpc: 22.84 },
  { category: "Hurricane shutter repair", cpc: 23.88 },
  { category: "Epoxy / polyaspartic garage floors", cpc: 12.3 },
  { category: "Mobile boat detailing", cpc: 25.57 },
  { category: "Snowbird home watch", cpc: 3.12 },
  { category: "Artificial turf & backyard putting greens", cpc: 26.35 },
  { category: "Permanent outdoor / architectural lighting", cpc: 24.33 },
  { category: "Paver sealing & restoration", cpc: 12.61 },
  { category: "Travertine & natural stone restoration", cpc: null },
  { category: "Pool heater & automation repair", cpc: 20.51 },
  { category: "Pool service & weekly maintenance", cpc: 17.37 },
  { category: "Pool resurfacing & remodeling", cpc: 39.85 },
  { category: "Impact windows & doors", cpc: 41.13 },
  { category: "Custom closets & garage organization", cpc: 14.95 },
  { category: "HVAC repair & replacement", cpc: 49.37 },
  { category: "Roof repair & tile roof cleaning", cpc: 19.38 },
  { category: "Soft wash & house pressure washing", cpc: 10.12 },
  { category: "Exterior house painting", cpc: 54.52 },
  { category: "Kitchen & bath remodeling", cpc: 5.48 },
  { category: "Landscape design & irrigation repair", cpc: 15.73 },
  { category: "Outdoor kitchen installation", cpc: 7.52 },
  { category: "Boat lift repair & dock maintenance", cpc: null },
  { category: "Mold inspection & remediation", cpc: 79.04 },
  { category: "Water damage restoration", cpc: 68.42 },
  { category: "Air duct & dryer vent cleaning", cpc: 36.59 },
  { category: "Estate cleanouts & junk removal", cpc: 17.68 },
  { category: "Senior aging-in-place modifications", cpc: 12.18 },
  { category: "Whole-home generator installation & service", cpc: 140.69 },
  { category: "Smart home & home theater installation", cpc: null },
  { category: "Luxury car mobile detailing / ceramic coating", cpc: 4.58 },
  { category: "Pest control & mosquito misting", cpc: 26.63 },
  { category: "Golf cart repair & customization", cpc: null },
];
