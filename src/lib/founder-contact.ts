/** Env key for the founder's personal inbox. Never commit the real address. */
export const FOUNDER_CONTACT_EMAIL_ENV = "FOUNDER_CONTACT_EMAIL";

/** Synthetic fallback for tests and local scripts. */
export const FOUNDER_CONTACT_EMAIL_FALLBACK = "founder@example.test";

/**
 * Personal inbox used by leak scanners and operator docs.
 * Production and CI set FOUNDER_CONTACT_EMAIL when they need the real value.
 * Runtime product email stays on hello@ / patrick@ napleslist addresses.
 */
export function founderContactEmail(
  env: NodeJS.ProcessEnv = process.env,
): string {
  const value = env[FOUNDER_CONTACT_EMAIL_ENV]?.trim();
  return value || FOUNDER_CONTACT_EMAIL_FALLBACK;
}
