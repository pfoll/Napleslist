/** Normalize a US phone string to crisp `(NPA) NXX-XXXX` display form. */
export function formatPublicPhone(phone: string | null | undefined): string {
  if (!phone) return "";
  const digits = phone.replace(/\D/g, "");
  let national = digits;
  if (national.length === 11 && national.startsWith("1")) {
    national = national.slice(1);
  }
  if (national.length !== 10) {
    return phone.trim();
  }
  const npa = national.slice(0, 3);
  const nxx = national.slice(3, 6);
  const line = national.slice(6);
  return `(${npa}) ${nxx}-${line}`;
}

export function isFormattedPublicPhone(phone: string): boolean {
  return /^\(\d{3}\) \d{3}-\d{4}$/.test(phone.trim());
}
