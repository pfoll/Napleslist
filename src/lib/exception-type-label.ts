import type { ExceptionType } from "@/lib/types";

const EXCEPTION_TYPE_LABELS: Record<ExceptionType, string> = {
  "data-license": "Data Verification",
  "founding-pitch": "Founding Pitch",
  reputation: "Reputation Gate",
  editorial: "Editorial Sign-Off",
  renewal: "Renewal & Churn",
  billing: "Billing Review",
  "lead-alert": "Lead Alert",
};

export const EXCEPTION_TYPES = Object.keys(
  EXCEPTION_TYPE_LABELS,
) as ExceptionType[];

/** Human-readable exception type label. Never returns a raw kebab-case slug. */
export function exceptionTypeLabel(type: ExceptionType | string): string {
  const key = String(type ?? "").trim() as ExceptionType;
  return EXCEPTION_TYPE_LABELS[key] ?? String(type ?? "");
}

/** True when operator-facing copy still contains a raw exception-type slug. */
export function containsRawExceptionTypeSlug(
  value: string | null | undefined,
): boolean {
  const source = String(value ?? "");
  if (!source) return false;
  for (const type of EXCEPTION_TYPES) {
    const escaped = type.replace(/-/g, "\\-");
    if (type.includes("-")) {
      if (new RegExp(`\\b${escaped}\\b`, "i").test(source)) return true;
    } else if (new RegExp(`\\b${escaped}\\b`).test(source)) {
      return true;
    }
  }
  return false;
}

/**
 * Replace raw exception-type slugs in operator-facing copy with readable labels.
 * Same matching rules as stage slug humanization.
 */
export function humanizeExceptionTypeSlugsInCopy(
  value: string | null | undefined,
): string {
  let next = String(value ?? "");
  if (!next) return next;
  for (const type of EXCEPTION_TYPES) {
    const escaped = type.replace(/-/g, "\\-");
    if (type.includes("-")) {
      next = next.replace(
        new RegExp(`\\b${escaped}\\b`, "gi"),
        exceptionTypeLabel(type),
      );
    } else {
      next = next.replace(
        new RegExp(`\\b${escaped}\\b`, "g"),
        exceptionTypeLabel(type),
      );
    }
  }
  return next;
}
