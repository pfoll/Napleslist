import { REFERRAL_COUNT_KEYS } from "@/lib/referral-snapshot";

export const REFERRAL_COUNT_LABELS: Record<(typeof REFERRAL_COUNT_KEYS)[number], string> = {
  profile_view: "Profile views",
  call_click: "Calls",
  website_click: "Website visits",
  quote_request: "Quote requests",
  sms_click: "Texts",
  newsletter_click: "Newsletter clicks",
};

export function referralCountLabel(
  key: (typeof REFERRAL_COUNT_KEYS)[number],
): string {
  return REFERRAL_COUNT_LABELS[key];
}
