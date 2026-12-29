/** Format a Studio license-verified ISO date for public profiles. */
export function formatLicenseVerifiedLabel(
  isoDate: string | null | undefined,
): string | null {
  if (!isoDate || !/^\d{4}-\d{2}-\d{2}/.test(isoDate)) return null;
  const [year, month] = isoDate.slice(0, 10).split("-");
  const monthIndex = Number(month) - 1;
  const months = [
    "January",
    "February",
    "March",
    "April",
    "May",
    "June",
    "July",
    "August",
    "September",
    "October",
    "November",
    "December",
  ];
  const label = months[monthIndex];
  if (!label || !year) return null;
  return `License checked ${label} ${year}`;
}

export const FLORIDA_LICENSE_VERIFY_URL =
  "https://www.myfloridalicense.com/wl11.asp?mode=0&SID=";

export const LICENSE_VERIFY_NOTE =
  "Verify active Florida license status and insurance on myfloridalicense.com before hiring.";
