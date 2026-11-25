// Existing seed-policy labels, unchanged. This is a minimum declared-label
// check, not dataset/record rights verification, an agreement or permission to
// query/export/train. Adapter/source entitlement remains a separate gate.
export const COMMERCIAL_LICENSE_IDS = [
  "CC0-1.0", "CC-BY-4.0", "CC-BY-3.0", "CC-BY-SA-4.0", "US-PUBLIC-DOMAIN", "HPO",
] as const;
const allowed: ReadonlySet<string> = new Set(COMMERCIAL_LICENSE_IDS);
export function isDeclaredCommercialLicense(value: unknown): value is (typeof COMMERCIAL_LICENSE_IDS)[number] {
  return typeof value === "string" && allowed.has(value);
}
